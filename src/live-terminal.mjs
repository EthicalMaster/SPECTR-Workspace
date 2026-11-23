import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {containerArgs,docker,validateSandbox} from './sandbox.mjs';

export function liveTerminal({launch=spawn,remove=name=>docker(['rm','-f',name]),hosted=process.env.RENDER==='true'}={}){
 let current;
 function stop(s,reason){
  if(s.done)return;
  s.done=true;s.reason=reason;clearTimeout(s.timer);s.proc.kill();
  void Promise.resolve(remove(s.name)).catch(()=>{});
 }
 return async function handle(owner,action,b){
  if(action==='start'){
   if(hosted)throw Error('Live Python requires the laptop Docker runtime.');
   if(current&&!current.done)throw Error('A terminal is already open. Stop it before starting another.');
   validateSandbox({runtime:'python',code:b.code});
   const id=randomUUID(),name='spectr-live-'+id;
   const args=containerArgs(name,'python',b.code);
   args.splice(0,1,'run','--rm');args.splice(args.lastIndexOf('-c'),0,'-u');
   const proc=launch('docker',args,{stdio:['pipe','pipe','pipe'],windowsHide:true});
   const s=current={id,name,owner,proc,text:'',done:false,inputBytes:0,reason:''};
   s.timer=setTimeout(()=>stop(s,'Five-minute session ended.'),300000);
   for(const stream of [proc.stdout,proc.stderr]){
    stream.setEncoding('utf8');stream.on('data',chunk=>{
     if(s.done)return;
     const remaining=65536-s.text.length;s.text+=chunk.slice(0,remaining);
     if(chunk.length>remaining)stop(s,'Output limit reached.');
    });
   }
   proc.stdin.on('error',()=>{});
   proc.on('error',()=>stop(s,'Docker could not start. Open Docker Desktop and run Setup-Sandbox.cmd.'));
   proc.on('close',code=>{if(!s.done){clearTimeout(s.timer);s.done=true;s.reason=code===0?'Finished.':'Python exited ('+code+').';}});
   return {id};
  }
  const s=current;if(!s||owner!==s.owner||b.id!==s.id)throw Error('Terminal session unavailable.');
  if(action==='stop')stop(s,'Stopped.');
  else if(action==='input'){
   if(s.done||s.proc.stdin.destroyed||typeof b.line!=='string'||b.line.length>4096||s.inputBytes+Buffer.byteLength(b.line)+1>65536)throw Error('Input unavailable or too long.');
   s.inputBytes+=Buffer.byteLength(b.line)+1;s.proc.stdin.write(b.line+'\n');
  }else if(action!=='poll')throw Error('Unknown terminal action.');
  const offset=Number.isSafeInteger(b.offset)&&b.offset>=0?b.offset:0;
  return {text:s.text.slice(offset),offset:s.text.length,done:s.done,reason:s.reason};
 };
}
