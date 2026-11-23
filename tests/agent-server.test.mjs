import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const event=x=>'data: '+JSON.stringify(x)+'\n\n';
test('authenticated agent proposals require owner review, revision match, persist once; cancellation closes upstream',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'spectr-agent-'));let child,upstreamClosed;
 const closed=new Promise(resolve=>{upstreamClosed=resolve;});
 const provider=http.createServer(async(req,res)=>{let body='';for await(const c of req)body+=c;const b=JSON.parse(body);res.writeHead(200,{'Content-Type':'text/event-stream'});
 if(b.messages.some(m=>m.content==='File fixture')){
  assert.equal(b.model,'builder-fixture');assert.ok(!b.messages[0].content.includes('FORGED_PROFILE'));
  assert.ok(b.messages[0].content.includes('APPROVED_PROFILE'));
  const delta=b.messages.some(m=>m.role==='tool')?{content:'File saved.'}:{tool_calls:[{index:0,id:'document',function:{name:'create_document',arguments:JSON.stringify({filename:'example.html',content:'<h1>Hello</h1>'})}}]};
  res.end(event({choices:[{delta,finish_reason:delta.tool_calls?'tool_calls':'stop'}]})+'data: [DONE]\n\n');return;
 }
 if(b.messages.some(m=>m.content==='Cancel fixture')){res.write(event({choices:[{delta:{content:'Partial'}}]}));res.on('close',upstreamClosed);return;}
 if(b.messages.some(m=>m.role==='tool'))res.end(event({choices:[{delta:{content:'Review this proposal before saving.'},finish_reason:'stop'}]})+'data: [DONE]\n\n');
 else res.end(event({choices:[{delta:{tool_calls:[{index:0,id:'fixture',function:{name:'propose_creation',arguments:JSON.stringify({title:'Fixture creation',description:'User-provided',url:'https://example.com',repository:'',tags:'Python'})}}]},finish_reason:'tool_calls'}]})+'data: [DONE]\n\n');});
 await new Promise(resolve=>provider.listen(0,'127.0.0.1',resolve));
 const port=40000+Math.floor(Math.random()*10000),base='http://127.0.0.1:'+port;
 try{child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,DATA_DIR:dir,SPECTR_PASSWORD:'test-only',PORT:String(port),HOST:'127.0.0.1',AI_PROVIDER:'openai-compatible',AI_MODEL:'fixture',AI_MODEL_BUILD:'builder-fixture',AI_BASE_URL:'http://127.0.0.1:'+provider.address().port,AI_API_KEY:'fixture-secret',AI_TOOLS:'1',AI_VISION:'0'},stdio:['ignore','pipe','pipe']});await Promise.race([once(child.stdout,'data'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Startup failed')),4000).unref())]);
 const login=async()=>{const r=await fetch(base+'/api/login',{method:'POST',body:JSON.stringify({password:'test-only'})});return {Cookie:r.headers.get('set-cookie').split(';')[0],'Content-Type':'application/json'};};
 const headers=await login(),other=await login();const status=await(await fetch(base+'/api/status',{headers})).text();assert.ok(!status.includes('fixture-secret'));
 assert.equal((await fetch(base+'/api/chat/stream',{method:'POST',body:'{}'})).status,401);
 const r=await fetch(base+'/api/chat/stream',{method:'POST',headers,body:JSON.stringify({message:'Add my creation',workspaceAccess:true})});assert.equal(r.status,200);const frames=(await r.text()).trim().split('\n').map(JSON.parse);assert.equal(frames.at(-1).type,'done');const proposal=frames.find(e=>e.type==='tool-result').result;
 const stateBefore=await(await fetch(base+'/api/state',{headers})).json();assert.equal(stateBefore.state.creations.length,0);
 const approve=(h,revision)=>fetch(base+'/api/agent/approve',{method:'POST',headers:h,body:JSON.stringify({proposalId:proposal.proposalId,revision})});
 assert.equal((await approve(other,0)).status,410);assert.equal((await approve(headers,999)).status,409);
 const saved=await approve(headers,stateBefore.revision);assert.equal(saved.status,200);assert.equal((await saved.json()).state.creations[0].title,'Fixture creation');assert.equal((await approve(headers,1)).status,410);
 assert.equal(JSON.parse(await readFile(join(dir,'workspace.json'),'utf8')).creations.length,1);
 const current=await(await fetch(base+'/api/state',{headers})).json();Object.assign(current.state.preferences,{personalMemory:'APPROVED_PROFILE',sharePersonalMemory:true});
 assert.equal((await fetch(base+'/api/state',{method:'PUT',headers,body:JSON.stringify(current)})).status,200);
 const fileRun=await fetch(base+'/api/chat/stream',{method:'POST',headers,body:JSON.stringify({message:'File fixture',skill:'build',workspaceAccess:true,preferences:{personalMemory:'FORGED_PROFILE',sharePersonalMemory:true}})});
 const fileFrames=(await fileRun.text()).trim().split('\n').map(JSON.parse);assert.equal(fileFrames.at(-1).type,'done');
 const artifact=fileFrames.find(e=>e.type==='tool-result').result.artifact;
 assert.equal((await fetch(base+artifact.url)).status,401);
 const download=await fetch(base+artifact.url,{headers});assert.equal(download.status,200);assert.match(download.headers.get('content-disposition'),/attachment/);assert.equal(await download.text(),'<h1>Hello</h1>');
 assert.equal(JSON.parse(await readFile(join(dir,'artifacts',artifact.id+'.json'),'utf8')).filename,'example.html');
 assert.equal((await fetch(base+'/api/artifacts/invalid',{headers})).status,400);
 const controller=new AbortController();const stream=await fetch(base+'/api/chat/stream',{method:'POST',headers,signal:controller.signal,body:JSON.stringify({message:'Cancel fixture'})});const reader=stream.body.getReader();await reader.read();controller.abort();await Promise.race([closed,new Promise((_,reject)=>setTimeout(()=>reject(Error('Upstream was not cancelled')),3000).unref())]);
 }finally{if(child&&child.exitCode===null){child.kill();await once(child,'exit');}provider.closeAllConnections();await new Promise(resolve=>provider.close(resolve));await rm(dir,{recursive:true,force:true});}
});
