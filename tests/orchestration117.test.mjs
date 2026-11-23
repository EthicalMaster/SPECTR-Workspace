import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runAgent} from '../src/agent.mjs';
import {checkpointStore} from '../src/task-checkpoints.mjs';
import {consultSpecialist} from '../src/specialists.mjs';
import {budgetRequest} from '../src/request-budget.mjs';
const config={provider:'openai-compatible',base:'https://example.com/v1',model:'main',tools:true,requestBudget:20000};
const signal=()=>new AbortController().signal;
const response=choice=>new Response('data: '+JSON.stringify({choices:[choice]})+'\n\ndata: [DONE]\n\n');
const done=text=>response({delta:{content:text},finish_reason:'stop'});
const call=()=>response({delta:{tool_calls:[{index:0,id:'write',function:{name:'manage_workspace',arguments:'{"action":"add","collection":"aiDirectory","recordJson":"{\\"title\\":\\"Example\\"}"}'}}]},finish_reason:'tool_calls'});
test('quota pause persists across store restart and resumes without replaying successful writes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'spectr-resume-'));try{
  const store=await checkpointStore(dir);let writes=0,requests=0;const events=[];
  const common={config,workspaceAccess:true,manageWorkspace:async()=>{writes++;return {saved:true,changeId:'one'};},getState:()=>({}),signal:signal(),emit:e=>events.push(e),retryWait:async()=>{}};
  await runAgent({...common,messages:[{role:'system',content:'Help'},{role:'user',content:'Add Example'}],checkpoint:progress=>store.save({progress,title:'Add Example',permissions:{workspaceAccess:true}}),fetcher:async()=>++requests===1?call():new Response('',{status:429,headers:{'retry-after':'120'}})});
  assert.equal(writes,1);const id=events.find(e=>e.type==='paused').checkpointId;assert.equal(events.at(-1).type,'done');
  const restarted=await checkpointStore(dir);assert.equal((await restarted.list())[0].id,id);
  await assert.rejects(restarted.take(id,()=>{throw Error('permission required');}),/permission/);assert.equal((await restarted.list()).length,1);
  const saved=await restarted.take(id);let turns=0;
  await runAgent({...common,messages:saved.progress.messages,resumeState:saved.progress,fetcher:async()=>++turns===1?call():done('Entry already saved; finished.')});
  assert.equal(writes,1);assert.equal((await restarted.list()).length,0);assert.match(events.at(-1).reply,/finished/);
  await assert.rejects(restarted.take(id),/unavailable/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('specialist receives bounded reference, no action tools and a suitable configured model',async()=>{
 let sent;const c={...config,alternatives:[{...config,model:'qwen/coder',base:'https://other.example/v1'}]};
 const result=await consultSpecialist({role:'coder',task:'Review loop',context:'for i in range(3): print(i)'},{config:c,signal:signal(),emit:()=>{},fetcher:async(_url,options)=>{sent=JSON.parse(options.body);return done('Loop prints 0, 1, 2.');}});
 assert.equal(sent.model,'qwen/coder');assert.equal(sent.tools,undefined);assert.equal(sent.tool_choice,'none');assert.match(result.advice,/0, 1, 2/);
 await assert.rejects(consultSpecialist({role:'admin',task:'x',context:''},{config:c}),/valid role/);
});
test('tool evidence compaction preserves complete tool-call chain and original evidence',()=>{
 const content=JSON.stringify({text:'source passage '.repeat(3000),url:'https://example.com/evidence'});
 const messages=[{role:'system',content:'Help'},{role:'user',content:'Explain source'},{role:'assistant',content:'',tool_calls:[{id:'r',type:'function',function:{name:'read_web',arguments:'{"url":"https://example.com/evidence"}'}}]},{role:'tool',tool_call_id:'r',content}];
 const r=budgetRequest({...config,requestBudget:4000,maxTokens:512},messages,[]);
 assert.equal(r.compacted,true);assert.equal(messages[3].content,content);assert.equal(r.messages[3].tool_call_id,'r');assert.match(r.messages[3].content,/https:\/\/example.com\/evidence/);assert.equal(r.messages[2].tool_calls[0].id,'r');
});
test('deadline during model step preserves prior write while user Stop cancels',async()=>{
 for(const reason of ['TimeoutError','AbortError']){
  const controller=new AbortController(),events=[];let requests=0,writes=0,saved;
  const run=runAgent({config,workspaceAccess:true,getState:()=>({}),manageWorkspace:async()=>{writes++;return {saved:true};},messages:[{role:'system',content:'Help'},{role:'user',content:'Add Example'}],signal:controller.signal,emit:e=>events.push(e),checkpoint:async p=>{saved=p;return 'saved';},fetcher:async()=>{
   if(++requests===1)return call();
   controller.abort(new DOMException('Interrupted',reason));throw controller.signal.reason;
  }});
  if(reason==='AbortError'){await assert.rejects(run,{name:reason});assert.equal(saved,undefined);}
  else{await run;assert.equal(events.at(-1).type,'done');assert.ok(saved.completed.length);assert.ok(events.some(e=>e.type==='paused'));}
  assert.equal(writes,1);
 }
});
test('news question and its saved continuation fit a small budget with workspace connectors enabled',async()=>{
 const messages=[{role:'system',content:'Help'},{role:'user',content:'hey !! can we disscuss any top 2 news trending on the AI of today'}];
 for(const resume of [false,true]){
  let payload;
  await runAgent({config:{...config,requestBudget:2200},messages:structuredClone(messages),resumeState:resume?{completed:[]}:undefined,workspaceAccess:true,webAccess:true,searchEnabled:true,manageWorkspace:async()=>{},getState:()=>({}),signal:signal(),emit:()=>{},fetcher:async(url,opts)=>{payload=JSON.parse(opts.body);return done('Example response');}});
  assert.deepEqual(payload.tools.map(t=>t.function.name).sort(),['read_web','search_web']);
 }
});
test('over-budget real chat prompt returns live search leads and reuses retained search evidence',async()=>{
 const {chatMessages}=await import('../src/chat-context.mjs');
 const evidence={records:[{title:'Test headline',snippet:'Test excerpt',url:'https://example.org/story'}]};
 for(const resume of [false,true]){
  const messages=chatMessages({message:'hey !! can we disscuss any top 2 news trending on the AI of today',useKnowledge:true,context:{notes:'x'.repeat(12000)}});
  const events=[];let searches=0;
  if(resume)messages.push({role:'assistant',content:'',tool_calls:[]},{role:'tool',name:'search_web',content:JSON.stringify(evidence)});
  await runAgent({config:{...config,requestBudget:2200},messages,workspaceAccess:true,webAccess:true,searchEnabled:true,signal:signal(),resumeState:resume?{completed:[['search_web:{}',evidence]]}:undefined,emit:e=>events.push(e),newsSearch:async q=>{searches++;assert.ok(!q.includes('xxx'));return evidence;},fetcher:()=>assert.fail('oversized model request')});
  assert.equal(searches,resume?0:1);assert.match(events.at(-1).reply,/example.org\/story/);assert.ok(!events.some(e=>e.type==='paused'));
 }
});

test('interrupted research can be reopened, inspected and completed without repeating the search',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'spectr-research-'));
 try{
  let searches=0,id,requests=0;
  const store=await checkpointStore(dir);
  const searchCall=()=>response({delta:{tool_calls:[{index:0,id:'lookup',function:{name:'search_web',arguments:'{"query":"research evidence"}'}}]},finish_reason:'tool_calls'});
  const opts={config,workspaceAccess:false,webAccess:true,searchEnabled:true,signal:signal(),emit:()=>{},
   newsSearch:async()=>{searches++;return {records:[{url:'https://example.com/report',title:'Report',snippet:'Retained excerpt'}]};}};
  await assert.rejects(runAgent({...opts,messages:[{role:'system',content:'Help'},{role:'user',content:'Compare research evidence'}],
   saveStep:async progress=>{id=await store.save({progress,title:'Compare evidence'});},
   fetcher:async()=>{if(++requests===1)return searchCall();throw Error('Interrupted before answer');}}));
  const restarted=await checkpointStore(dir);
  const [preview]=await restarted.list();assert.equal(preview.sources[0].excerpt,'Retained excerpt');
  const {progress}=await restarted.read(id);let answer,turns=0;
  await runAgent({...opts,messages:progress.messages,resumeState:progress,emit:e=>{if(e.type==='done')answer=e.reply;},
   saveStep:next=>restarted.replace(id,{progress:next,title:'Compare evidence'}),
   fetcher:async()=>++turns===1?searchCall():done('Comparison complete.')});
  assert.equal(searches,1);assert.equal(answer,'Comparison complete.');
  assert.equal((await restarted.list()).length,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
