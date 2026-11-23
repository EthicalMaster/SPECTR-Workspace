import {Worker} from 'node:worker_threads';
let active=0;
export function extractDocument({name,base64}){
 if(typeof name!=='string'||name.length>200||! /\.(pdf|docx)$/i.test(name))throw Error('Choose a PDF or DOCX document.');
 if(typeof base64!=='string'||base64.length>28000000||! /^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('Invalid document; maximum upload is 20 MB.');
 const bytes=Buffer.from(base64,'base64');if(bytes.length>20*1024*1024)throw Error('Document exceeds 20 MB.');
 if(active>=2)throw Error('Document reader is busy. Try again when the current files finish.');
 active++;
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./document-worker.mjs',import.meta.url),{workerData:{name,bytes},resourceLimits:{maxOldGenerationSizeMb:128}});
  let settled=false;const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);active--;void worker.terminate();error?reject(error):resolve(value);};
  const timer=setTimeout(()=>finish(Error('Document reading timed out. Export a smaller document.')),20000);
  worker.once('message',r=>r.error?finish(Error(r.error)):finish(null,r));
  worker.once('error',()=>finish(Error('Document could not be read within available memory.')));
  worker.once('exit',()=>finish(Error('Document reader stopped before completion.')));
 });
}
