import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerTurn,providerConfig} from '../src/providers.mjs';
import {modelToolResult} from '../src/agent.mjs';
const config={provider:'openai-compatible',base:'http://localhost/v1',model:'test',maxTokens:1024};
const done=()=>new Response('data: {"choices":[{"delta":{"content":"Done"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
async function collect(fetcher,options={},signal=new AbortController().signal){const out=[];for await(const e of providerTurn(config,[{role:'tool',tool_call_id:'search1',content:'saved search results'}],[],signal,fetcher,options))out.push(e);return out;}
test('429 retries identical model step with retained results and configured ceiling',async()=>{
 const bodies=[],status=[],waits=[];const budget={remaining:1};
 await collect(async(u,o)=>{bodies.push(o.body);return bodies.length===1?new Response('',{status:429,headers:{'retry-after':'2'}}):done();},{budget,onRetry:e=>status.push(e),wait:async ms=>waits.push(ms)});
 assert.equal(bodies.length,2);assert.equal(bodies[0],bodies[1]);assert.equal(JSON.parse(bodies[0]).max_tokens,1024);assert.deepEqual(waits,[2000]);assert.equal(status.length,1);assert.equal(budget.remaining,0);
});
test('persistent 429 is bounded and long retry-after is not shortened',async()=>{
 let calls=0;await assert.rejects(collect(async()=>{calls++;return new Response('',{status:429});},{wait:async()=>{}}),/429/);assert.equal(calls,2);
 calls=0;await assert.rejects(collect(async()=>{calls++;return new Response('',{status:429,headers:{'retry-after':'3600'}});},{wait:async()=>assert.fail()}),/429/);assert.equal(calls,1);
});
test('Stop cancels pending retry before second request',async()=>{
 const c=new AbortController();let calls=0;
 await assert.rejects(collect(async()=>{calls++;return new Response('',{status:429});},{onRetry:()=>c.abort()},c.signal));assert.equal(calls,1);
});
test('authentication and partial stream failures never retry',async()=>{
 for(const response of [()=>new Response('',{status:401}),()=>new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n')]){
 let calls=0;await assert.rejects(collect(async()=>{calls++;return response();},{wait:async()=>assert.fail()}));assert.equal(calls,1);
 }
});
test('research compaction retains sources and does not mutate displayed results',()=>{
 const r={records:[{url:'https://example.org',title:'Source',snippet:'a'.repeat(1200)}]};const compact=modelToolResult('search_web',r);
 assert.equal(compact.records[0].snippet.length,450);assert.equal(r.records[0].snippet.length,1200);assert.equal(compact.records[0].url,r.records[0].url);
 assert.equal(modelToolResult('read_web',{text:'a'.repeat(7000)}).truncated,true);
 assert.equal(providerConfig({}).maxTokens,2048);assert.throws(()=>providerConfig({AI_MAX_OUTPUT_TOKENS:'NaN'}));
});

test('agent recovers from rate limits in successive rounds without repeating completed writes',async()=>{
 const {runAgent}=await import('../src/agent.mjs');
 const requests=[],events=[],waits=[];let writes=0;
 const tool=()=>new Response('data: '+JSON.stringify({choices:[{delta:{tool_calls:[{index:0,id:'doc1',type:'function',function:{name:'create_document',arguments:JSON.stringify({filename:'note.txt',content:'hello'})}}]},finish_reason:'tool_calls'}]})+'\n\ndata: [DONE]\n\n');
 await runAgent({config:{...config,tools:true},messages:[{role:'system',content:'Help.'},{role:'user',content:'Create a note.'}],workspaceAccess:true,signal:new AbortController().signal,emit:e=>events.push(e),retryWait:async ms=>waits.push(ms),createDocument:async()=>{writes++;return {artifact:{filename:'note.txt',url:'/api/artifacts/test'}};},fetcher:async(u,o)=>{
 requests.push(o.body);
 if(requests.length===1||requests.length===3)return new Response('',{status:429});
 return requests.length===2?tool():done();
 }});
 assert.equal(writes,1);assert.equal(requests.length,4);assert.equal(requests[0],requests[1]);assert.equal(requests[2],requests[3]);assert.deepEqual(waits,[65000,65000]);assert.equal(events.filter(e=>e.type==='tool-start').length,1);assert.equal(events.at(-1).type,'done');
});
