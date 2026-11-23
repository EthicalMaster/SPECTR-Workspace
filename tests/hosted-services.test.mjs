import test from 'node:test';
import assert from 'node:assert/strict';
import {searchConfig,searchWeb} from '../src/research-tools.mjs';
import {speechConfig} from '../src/speech.mjs';
import {createSandbox} from '../src/sandbox.mjs';
const env={RENDER:'true',WEB_SEARCH:'1',WEB_SEARCH_PROVIDER:'tavily',TAVILY_API_KEY:'fixture-private-key'};
test('cloud search sends only bounded query to fixed service and preserves research result shape',async()=>{
 const result=await searchWeb('API tutorials',{env,request:async(url,opts)=>{assert.equal(url.href,'https://api.tavily.com/search');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer fixture-private-key');const b=JSON.parse(opts.body);assert.equal(b.query,'API tutorials');assert.equal(b.search_depth,'basic');assert.equal(b.auto_parameters,false);assert.equal(b.include_raw_content,false);assert.equal(b.max_results,6);assert.ok(opts.signal);return Response.json({results:[{title:'Tutorial',url:'https://example.com',content:'Learn APIs'},{url:'javascript:alert(1)'},{url:'https://user:password@example.com'}]});}});
 assert.equal(result.records.length,1);assert.equal(result.records[0].snippet,'Learn APIs');assert.ok(!JSON.stringify(result).includes(env.TAVILY_API_KEY));
});
test('hosted configuration does not advertise local search or remote Kokoro as available',()=>{
 assert.equal(searchConfig({RENDER:'true',WEB_SEARCH:'1'}).enabled,false);
 assert.equal(searchConfig({...env,TAVILY_API_KEY:''}).enabled,false);assert.equal(searchConfig(env).enabled,true);
 assert.deepEqual(speechConfig({RENDER:'true',TTS_PROVIDER:'kokoro'}),{provider:'browser',configured:false});
 assert.equal(speechConfig({}).provider,'kokoro');assert.equal(speechConfig({TTS_PROVIDER:'browser'}).provider,'browser');
});
test('cloud search fails honestly on quotas, bad JSON, missing keys and cancellation without leaking provider response',async()=>{
 for(const status of [401,429,432,433,500])await assert.rejects(searchWeb('x',{env,request:async()=>new Response('fixture-private-key',{status})}),e=>!e.message.includes('fixture-private-key')&&/Cloud search/.test(e.message));
 await assert.rejects(searchWeb('x',{env,request:async()=>new Response('not json')}),/invalid JSON/);
 await assert.rejects(searchWeb('x',{env,request:async()=>Response.json({})}),/invalid result/);
 await assert.rejects(searchWeb('x',{env:{...env,TAVILY_API_KEY:''},request:()=>assert.fail('must not call')}),/TAVILY_API_KEY/);
 const controller=new AbortController();controller.abort();await assert.rejects(searchWeb('x',{env,signal:controller.signal,request:async(_url,o)=>{o.signal.throwIfAborted();}}),e=>e.name==='AbortError');
});
test('hosted sandbox retains history and does not spawn Docker or execute code on host',async()=>{
 const sandbox=createSandbox({data:'.',hosted:true,historyStore:{load:async()=>[{id:'kept',stdout:'saved result'}]},command:()=>assert.fail('Docker should never run'),saveArtifact:()=>assert.fail('no execution')});
 assert.equal((await sandbox.status()).ready,false);assert.equal((await sandbox.history())[0].id,'kept');await assert.rejects(sandbox.run({runtime:'python',code:'print(1)'}),/not connected/);
});
