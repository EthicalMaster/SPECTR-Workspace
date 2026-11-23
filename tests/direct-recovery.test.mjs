import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerConfig,publicProvider,providerTurn} from '../src/providers.mjs';
const config=()=>providerConfig({AI_PROVIDER:'openai-compatible',AI_BASE_URL:'http://localhost:3001/v1',AI_MODEL:'openai/gpt-oss-120b',AI_API_KEY:'router-secret',AI_DIRECT_PROVIDERS:'1',AI_DIRECT_GROQ_KEY:'groq-secret',AI_DIRECT_CF_TOKEN:'cloudflare-secret',AI_DIRECT_CF_ACCOUNT_ID:'a'.repeat(32),AI_TOOLS:'1'});
const ok=()=>new Response('data: {"choices":[{"delta":{"content":"Recovered"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
const collect=async(c,m,t,f)=>{const out=[];for await(const e of providerTurn(c,m,t,new AbortController().signal,f,{budget:{remaining:0}}))out.push(e);return out;};
test('direct Groq rejection recovers with identical tool history, separate credentials, and retains route for next step',async()=>{
 const c=config(),sent=[];
 const messages=[{role:'user',content:'Research APIs'},{role:'assistant',content:null,tool_calls:[{id:'a',type:'function',function:{name:'search_web',arguments:'{}'}}]},{role:'tool',tool_call_id:'a',content:'real results'}];
 const tools=[{type:'function',function:{name:'search_web',parameters:{type:'object'}}}];
 const fetcher=async(u,o)=>{sent.push({u,body:JSON.parse(o.body),auth:o.headers.Authorization});return sent.length===1?new Response('',{status:429}):ok();};
 await collect(c,messages,tools,fetcher);
 await collect(c,messages,tools,fetcher);
 assert.equal(sent.length,3);assert.equal(sent[0].auth,'Bearer groq-secret');assert.equal(sent[1].auth,'Bearer cloudflare-secret');
 assert.equal(sent[1].u,'https://api.cloudflare.com/client/v4/accounts/'+ 'a'.repeat(32) +'/ai/v1/chat/completions');assert.equal(sent[2].u,sent[1].u);
 assert.deepEqual(sent[0].body.messages,sent[1].body.messages);assert.deepEqual(sent[0].body.tools,sent[1].body.tools);
 assert.ok(!JSON.stringify(publicProvider(c)).includes('secret'));
});
test('no recovery for auth failures, image requests, or interrupted streams',async()=>{
 for(const mode of ['auth','image','partial']){
  let calls=0;const messages=[{role:'user',content:'hello',...(mode==='image'?{images:['abc']}: {})}];
  await assert.rejects(collect(config(),messages,[],async()=>{calls++;return mode==='partial'?new Response('data: {"choices":[{"delta":{"content":"Partial"}}]}\n\n'):new Response('',{status:mode==='auth'?401:429});}));
  assert.equal(calls,1);
 }
});
test('all configured models failing is bounded and does not loop between routes',async()=>{
 let calls=0;await assert.rejects(collect(config(),[],[],async()=>{calls++;return new Response('',{status:502});}));assert.equal(calls,4);
});

test('direct configuration validates account IDs and preserves legacy mode',()=>{
 assert.throws(()=>providerConfig({AI_DIRECT_PROVIDERS:'1',AI_DIRECT_CF_TOKEN:'secret',AI_DIRECT_CF_ACCOUNT_ID:'../bad'}),/account ID/);
 assert.throws(()=>providerConfig({AI_DIRECT_PROVIDERS:'1'}),/no Groq key/);
 const c=providerConfig({AI_PROVIDER:'openai-compatible',AI_BASE_URL:'http://localhost:3001/v1',AI_MODEL:'fixture',AI_DIRECT_GROQ_KEY:'unused'});
 assert.equal(c.base,'http://localhost:3001/v1');assert.equal(c.fallback,undefined);
});
