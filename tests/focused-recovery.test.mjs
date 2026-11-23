import test from 'node:test';
import assert from 'node:assert/strict';
import {focusedRequest} from '../src/focus-request.mjs';
import {coloredSource} from '../public/sandbox-colors.js';
import {runAgent} from '../src/agent.mjs';
test('resume section and named code file remain complete in a smaller model view',()=>{
 for(const [system,data,key,expected] of [
  ['You are the Career Studio editor. exactly the key "skills"',{resume:{skills:'C++',summary:'other'}},'resume',{skills:'C++'}],
  ['You are SPECTR Coding Studio.',{request:'edit main.cpp',files:[{path:'main.cpp',content:'A'},{path:'other.cpp',content:'B'}]},'files',[{path:'main.cpp',content:'A'}]]
 ]){
  const messages=[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}];
  assert.deepEqual(JSON.parse(focusedRequest(messages,[]).messages[1].content)[key],expected);
  assert.deepEqual(JSON.parse(messages[1].content),data);
 }
});
test('serialized oversized workspace task resumes through a focused model request',async()=>{
 const saved=JSON.parse(JSON.stringify({messages:[{role:'system',content:'Help. Saved knowledge reference: '+'x'.repeat(20000)},{role:'user',content:'Update my project'}],completed:[]}));
 const events=[];
 await runAgent({config:{provider:'openai-compatible',model:'test',base:'https://example.com',tools:true,requestBudget:5000},messages:saved.messages,resumeState:saved,workspaceAccess:true,manageWorkspace:()=>assert.fail(),emit:e=>events.push(e),signal:new AbortController().signal,fetcher:async(url,opts)=>{
  assert.ok(JSON.parse(opts.body).messages[0].content.length<5000);
  return new Response('data: {"choices":[{"delta":{"content":"Which project?"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
 }});
 assert.equal(events.at(-1).reply,'Which project?');
});
test('highlighting preserves escaped source across the five runtimes',()=>{
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 for(const lang of ['cpp','c','python','javascript','html']){
  const src=lang==='html'?'<script title="x">123</script>':'if (x < 42) print("hello")';
  const html=coloredSource(src,lang,esc);
  assert.match(html,/syn-keyword/);
  assert.equal(html.replace(/<\/?span[^>]*>/g,''),esc(src));
 }
});
