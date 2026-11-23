import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
test('all literal API routes require authentication; session rotation and logout invalidate cookies',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'spectr-access-')),port=46000+Math.floor(Math.random()*5000),base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,NODE_ENV:'test',DATA_DIR:dir,PORT:String(port),SPECTR_PASSWORD:'access-test-password',HOST:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
 try{await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>setTimeout(()=>reject(Error('startup timeout')),4000).unref())]);
 const source=await readFile(new URL('../server.mjs',import.meta.url),'utf8');const routes=new Set([...source.matchAll(/['"](\/api\/[a-zA-Z0-9_\/-]+)['"]/g)].map(m=>m[1]));
 for(const route of routes){if(route==='/api/login')continue;for(const method of ['GET','POST','PUT','DELETE'])assert.equal((await fetch(base+route,{method})).status,401,method+' '+route);}
 const login=async cookie=>fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify({password:'access-test-password'})});
 const first=await login();assert.equal(first.status,200);assert.match(first.headers.get('set-cookie'),/HttpOnly/);const a=first.headers.get('set-cookie').split(';')[0];const second=await login(a),b=second.headers.get('set-cookie').split(';')[0];assert.notEqual(a,b);
 assert.equal((await fetch(base+'/api/state',{headers:{Cookie:a}})).status,401);
 assert.equal((await fetch(base+'/api/logout',{headers:{Cookie:b}})).status,405);
 assert.equal((await fetch(base+'/api/logout',{method:'POST',headers:{Cookie:b}})).status,200);
 assert.equal((await fetch(base+'/api/state',{headers:{Cookie:b}})).status,401);
 for(const path of ['/.env','/data/workspace.json','/server.mjs','/.git/config'])assert.notEqual((await fetch(base+path)).status,200);
 }finally{child.kill();if(child.exitCode===null)await once(child,'exit');await rm(dir,{recursive:true,force:true});}
});
