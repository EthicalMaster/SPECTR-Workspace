import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {initialState} from '../src/state.mjs';
import {checkpointStore} from '../src/task-checkpoints.mjs';

test('two local installations isolate sign-ins, state and saved research across restart',async()=>{
 const root=await mkdtemp(join(tmpdir(),'owner-isolation-')),children=new Set();
 const port=32000+Math.floor(Math.random()*5000);
 async function start(label,port){
  const env={...process.env,DATA_DIR:join(root,label),PORT:String(port),HOST:'127.0.0.1',NODE_ENV:'test',SPECTR_STORAGE:'local',SPECTR_PASSWORD:'workspace-owner-'+label+'-test',COOKIE_SECURE:'0'};
  delete env.SPECTR_PASSWORD_HASH;
  const proc=spawn(process.execPath,['server.mjs'],{env,stdio:['ignore','pipe','pipe']});children.add(proc);
  const url='http://127.0.0.1:'+port;
  for(let i=0;i<100;i++){
   try{if((await fetch(url+'/api/state')).status===401)break;}catch{}
   await new Promise(r=>setTimeout(r,50));
  }
  const res=await fetch(url+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:env.SPECTR_PASSWORD})});
  assert.equal(res.status,200);
  const cookie=res.headers.get('set-cookie').split(';')[0];
  return {proc,cookie,get:(path,token=cookie)=>fetch(url+path,{headers:{Cookie:token}})};
 }
 async function stop(proc){const ended=once(proc,'exit');proc.kill();await ended;children.delete(proc);}
 try{
  for(const label of ['A','B']){
   const dir=join(root,label);await mkdir(dir);const s=initialState();s.preferences.name=label;await writeFile(join(dir,'workspace.json'),JSON.stringify(s));
  }
  const store=await checkpointStore(join(root,'A','paused-tasks'));
  await store.save({title:'A research task',progress:{completed:[['search_web:{}',{records:[{url:'https://example.org/source',title:'Retained source'}]}]]}});
  const a=await start('A',port),b=await start('B',port+1);
  assert.equal((await b.get('/api/state',a.cookie)).status,401);
  assert.equal((await a.get('/api/tasks/paused',b.cookie)).status,401);
  assert.equal((await (await b.get('/api/state')).json()).state.preferences.name,'B');
  assert.deepEqual((await (await b.get('/api/tasks/paused')).json()).tasks,[]);
  await stop(a.proc);const reopened=await start('A',port);
  assert.equal((await (await reopened.get('/api/tasks/paused')).json()).tasks[0].sources[0].title,'Retained source');
 }finally{for(const p of children)if(p.exitCode===null)await stop(p);await rm(root,{recursive:true,force:true});}
});
