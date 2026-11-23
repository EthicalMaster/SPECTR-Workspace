import {setTimeout as delay} from 'node:timers/promises';
// Queue within this SPECTR process only. Other apps can consume the same quota.
const queues=new Map(),lastStarted=new Map();
export async function paceRequest(config,{signal,onStatus=()=>{},now=Date.now,wait=delay}={}){
 const interval=config.minRequestIntervalMs||0;if(!interval)return;
 const key=JSON.stringify([config.base,config.model,config.key]);
 const previous=queues.get(key)||Promise.resolve();let release;
 const gate=new Promise(resolve=>release=resolve);queues.set(key,gate);
 try{
  await previous;signal?.throwIfAborted();
  const remaining=Math.max(0,(lastStarted.get(key)??-Infinity)+interval-now());
  if(remaining){onStatus({type:'status',message:`Pacing model requests: waiting ${Math.ceil(remaining/1000)} seconds. Completed tools are kept; Stop cancels this request.`});await wait(remaining,undefined,{signal});}
  signal?.throwIfAborted();lastStarted.set(key,now());
 }finally{release();if(queues.get(key)===gate)queues.delete(key);}
}
