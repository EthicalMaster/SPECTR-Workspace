import {test} from 'node:test';
import assert from 'node:assert/strict';
import {personalContext,personality,routeModel} from '../src/personality.mjs';
import {initialState,validState} from '../src/state.mjs';
import {pageTarget,readWeb,searchWeb,publicIPv4} from '../src/research-tools.mjs';
import {validatePlan,validateDocument} from '../src/task-tools.mjs';
import {runAgent} from '../src/agent.mjs';
import {markdown} from '../public/markdown.js';

test('personal memory requires explicit sharing; legacy state and preference validation',()=>{
 const state=initialState();assert.ok(validState(state));
 state.preferences.personalMemory='My private interests';assert.equal(personalContext(state.preferences),'');
 state.preferences.sharePersonalMemory=true;assert.match(personalContext(state.preferences),/My private interests/);
 assert.match(personality({}),/1–3/);assert.match(personality({conversationTone:'professional'}),/professional language/);
 for(const [key,value] of [['sharePersonalMemory','true'],['responseLength','unlimited'],['conversationTone','bad'],['personalMemory','x'.repeat(8001)]]){
  assert.equal(validState({...state,preferences:{...state.preferences,[key]:value}}),false);
 }
});
test('model routing is explicit, optional, and retains provider settings',()=>{
 const config={model:'default',base:'http://localhost',key:'secret',tools:true};
 assert.equal(routeModel(config,{skill:'general'},{AI_MODEL_BUILD:'coder'}),config);
 assert.equal(routeModel(config,{skill:'build'},{}),config);
 assert.deepEqual(routeModel(config,{skill:'build'},{AI_MODEL_BUILD:'coder'}),{...config,model:'coder'});
});
test('public reader blocks private DNS, mixed DNS, credentials, schemes and redirects',async()=>{
 for(const ip of ['127.0.0.1','10.0.0.1','172.16.0.2','192.168.1.2','169.254.169.254','100.64.0.1','::1','224.0.0.1'])assert.equal(publicIPv4(ip),false);
 assert.equal(publicIPv4('93.184.216.34'),true);
 for(const ip of ['203.0.114.1','198.51.101.1','192.2.1.1'])assert.equal(publicIPv4(ip),true);
 for(const ip of ['203.0.113.1','198.51.100.1','192.0.2.1'])assert.equal(publicIPv4(ip),false);
 for(const raw of ['file:///etc/passwd','http://user:pass@example.org','https://example.org:9999'])await assert.rejects(pageTarget(raw,async()=>['93.184.216.34']));
 await assert.rejects(pageTarget('https://example.org',async()=>['93.184.216.34','127.0.0.1']),/Private/);
 let calls=0;await assert.rejects(readWeb('https://example.org',{lookup:async host=>host==='example.org'?['93.184.216.34']:['127.0.0.1'],transport:async()=>{calls++;return {status:302,headers:{location:'http://internal.local'}};}}),/Private/);assert.equal(calls,1);
});
test('reader pins resolved IPv4 and returns bounded plain text with provenance',async()=>{
 const result=await readWeb('https://example.org/info',{lookup:async()=>['93.184.216.34'],transport:async(url,address)=>{assert.equal(address,'93.184.216.34');assert.equal(url.hostname,'example.org');return {status:200,headers:{'content-type':'text/html'},text:'<title>Example</title><script>secret()</script><p>'+('word '.repeat(4000))+'</p>'};}});
 assert.equal(result.title,'Example');assert.ok(!result.text.includes('secret'));assert.equal(result.text.length,16000);assert.equal(result.truncated,true);assert.ok(result.checkedAt);
});
test('search requests JSON from fixed local service and filters unsafe URLs',async()=>{
 const result=await searchWeb('free voice',{request:async(url,options)=>{assert.equal(url.origin,'http://127.0.0.1:8870');assert.equal(url.searchParams.get('format'),'json');assert.equal(options.redirect,'error');return Response.json({results:[{url:'javascript:alert(1)'},{url:'https://user:pass@example.org'},{url:'https://example.org',title:'Example',content:'Source'}]});}});
 assert.equal(result.records.length,1);assert.equal(result.records[0].snippet,'Source');
 await assert.rejects(searchWeb('x',{request:async()=>{throw Error('offline');}}),/unavailable/);
 await assert.rejects(searchWeb('x',{request:async()=>new Response('x'.repeat(1000001))}),/too large/);
});
test('task validation blocks traversal, malformed JSON and fake plan statuses',()=>{
 assert.deepEqual(validatePlan({steps:[{title:'Read docs',status:'pending'}]}).steps,[{title:'Read docs',status:'pending'}]);
 for(const steps of [[],[null],[{title:'x',status:'cooking'}]])assert.throws(()=>validatePlan({steps}));
 for(const filename of ['../key.txt','C:\\key.txt','file.exe','a\r\nb.txt'])assert.throws(()=>validateDocument({filename,content:'x'}));
 assert.throws(()=>validateDocument({filename:'data.json',content:'{bad'}));
 assert.deepEqual(validateDocument({filename:'demo.py',content:'print(1)'}),{filename:'demo.py',content:'print(1)'});
});
test('agent executes a document tool, returns result to model, and refuses tools outside opt-in',async()=>{
 for(const workspaceAccess of [true,false]){
  let wrote=false,turns=0;const events=[];
  const wire=delta=>new Response('data: '+JSON.stringify({choices:[{delta,finish_reason:delta.tool_calls?'tool_calls':'stop'}]})+'\n\ndata: [DONE]\n\n');
  const run=runAgent({config:{provider:'openai-compatible',model:'test',base:'http://127.0.0.1',tools:true},messages:[{role:'system',content:'test'}],workspaceAccess,getState:initialState,signal:new AbortController().signal,emit:e=>events.push(e),createDocument:async doc=>{wrote=true;return {artifact:{...doc,url:'/api/artifacts/'+'a'.repeat(32)}};},fetcher:async(_u,o)=>{
   const b=JSON.parse(o.body);if(!turns++)return wire({tool_calls:[{index:0,id:'one',function:{name:'create_document',arguments:JSON.stringify({filename:'hello.txt',content:'hello'})}}]});
   assert.match(b.messages.at(-1).content,/hello.txt/);return wire({content:'File ready.'});
  }});
  if(workspaceAccess){await run;assert.equal(wrote,true);assert.equal(events.at(-1).reply,'File ready.');assert.ok(events.some(e=>e.type==='tool-result'&&e.result.ok));}
  else {await assert.rejects(run,/disabled/);assert.equal(wrote,false);}
 }
});
test('source and artifact Markdown links stay safe and code remains literal',()=>{
 assert.match(markdown('[Source](https://example.org?q=a&b=c)'),/href="https:\/\/example.org\?q=a&amp;b=c"/);
 assert.match(markdown('[File](/api/artifacts/'+'a'.repeat(32)+')'),/download/);
 for(const link of ['javascript:alert','data:text/html,test','//evil.example','/api/logout','https://user:pass@example.org'])assert.ok(!markdown('[Click]('+link+')').includes('<a '));
 assert.ok(!markdown('`[Source](https://example.org)`').includes('<a '));
});
