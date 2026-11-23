import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerTurn} from '../src/providers.mjs';
const c={provider:'openai-compatible',base:'http://localhost/v1',model:'fixture'};
test('compatible requests explicitly choose auto only when tools are supplied',async()=>{
 for(const tools of [[],[{type:'function',function:{name:'read_web'}}]]){
  let sent;for await(const e of providerTurn(c,[{role:'user',content:'hello'}],tools,new AbortController().signal,async(_u,o)=>{sent=JSON.parse(o.body);return new Response('data: {"choices":[{"delta":{"content":"Hi"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');}))void e;
  assert.equal(sent.tool_choice,tools.length?'auto':'none');
 }
});
test('rate-limit and upstream failures have distinct actionable messages without exposing response secrets',async()=>{
 for(const status of [429,502,401])await assert.rejects(async()=>{for await(const e of providerTurn(c,[],[],new AbortController().signal,async()=>new Response('private-key',{status,headers:{'retry-after':'30'}}),{budget:{remaining:0}}))void e;},e=>e.message.includes(String(status))&&!e.message.includes('private-key')&&(status!==429||e.message.includes('Retry after 30')));
});
