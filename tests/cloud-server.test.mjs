import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import http from 'node:http';
import {initialState} from '../src/state.mjs';
test('cloud server restart retains data, rejects stale writes and never falls back to local state',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'spectr-cloud-')),rows=new Map([['workspace',{id:'workspace',version:0,body:initialState()}]]);let failure=false,child;
 const remote=http.createServer(async(req,res)=>{let text='';for await(const c of req)text+=c;const u=new URL(req.url,'http://localhost');res.setHeader('Content-Type','application/json');if(failure){res.writeHead(503);return res.end('{}');}if(u.pathname==='/auth/v1/token')return res.end(JSON.stringify({access_token:'test-token',expires_in:3600,user:{id:'11111111-1111-4111-8111-111111111111'}}));
 if(u.pathname==='/rest/v1/spectr_records'){const id=u.searchParams.get('id')?.slice(3),row=rows.get(id);if(req.method==='PATCH'){if(!row||row.version!==Number(u.searchParams.get('version')?.slice(3)))return res.end('[]');Object.assign(row,JSON.parse(text));}return res.end(JSON.stringify(row?[row]:[]));}res.writeHead(404);res.end('{}');});
 await new Promise(r=>remote.listen(0,'127.0.0.1',r));
 const preload=join(dir,'fetch.mjs');await writeFile(preload,`const original=globalThis.fetch;globalThis.fetch=(url,opts)=>original(String(url).replace('https://fixture.supabase.co','http://127.0.0.1:${remote.address().port}'),opts);`);
 const local=JSON.stringify(initialState());await writeFile(join(dir,'workspace.json'),local);
 let base;async function start(){child=spawn(process.execPath,['--import',pathToFileURL(preload).href,'server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,DATA_DIR:dir,SPECTR_STORAGE:'supabase',SPECTR_PASSWORD:'test-only-password',PORT:String(45000+Math.floor(Math.random()*10000)),HOST:'127.0.0.1',AI_PROVIDER:'ollama',SPECTR_SUPABASE_URL:'https://fixture.supabase.co',SPECTR_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',SPECTR_SUPABASE_EMAIL:'test@example.com',SPECTR_SUPABASE_PASSWORD:'test-only',SPECTR_SUPABASE_USER_ID:'11111111-1111-4111-8111-111111111111',SPECTR_SUPABASE_BUCKET:'spectr-private'},stdio:['ignore','pipe','pipe']});
 const output=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server failed to start');}),new Promise((_,reject)=>setTimeout(()=>reject(Error('Startup timeout')),5000).unref())]);base=String(output[0]).match(/http:\/\/[^\s]+/)[0];}
 async function stop(){if(child&&child.exitCode===null){child.kill();await once(child,'exit');}}
 async function login(){const r=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'test-only-password'})});assert.equal(r.status,200);return {Cookie:r.headers.get('set-cookie').split(';')[0],'Content-Type':'application/json'};}
 try{await start();let headers=await login();let saved=await(await fetch(base+'/api/state',{headers})).json();saved.state.preferences.name='Survives restart';assert.equal((await fetch(base+'/api/state',{method:'PUT',headers,body:JSON.stringify(saved)})).status,200);await stop();await start();headers=await login();saved=await(await fetch(base+'/api/state',{headers})).json();assert.equal(saved.state.preferences.name,'Survives restart');assert.equal(saved.revision,1);
 rows.get('workspace').version=2;assert.equal((await fetch(base+'/api/state',{method:'PUT',headers,body:JSON.stringify(saved)})).status,409);
 failure=true;assert.equal((await fetch(base+'/api/state',{headers})).status,500);assert.equal(await readFile(join(dir,'workspace.json'),'utf8'),local);
 }finally{await stop();await new Promise(r=>remote.close(r));await rm(dir,{recursive:true,force:true});}
});
