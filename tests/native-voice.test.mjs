import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeVoice} from '../public/voice.js';
test('native speech sequences chunks and ignores cancelled callbacks',()=>{
 const sent=[],states=[];const bridge={postMessage:s=>sent.push(JSON.parse(s))};
 const voice=createNativeVoice({bridge,getVoice:()=> 'am_onyx',onState:s=>states.push(s)});
 voice.speak('Hello there. '.repeat(35));
 const first=sent.at(-1);assert.equal(first.voice,'am_onyx');assert.ok(first.text.length<=240);
 bridge.onmessage({data:JSON.stringify({id:first.id,state:'speaking'})});assert.equal(states.at(-1),'speaking');
 bridge.onmessage({data:JSON.stringify({id:first.id,state:'done'})});assert.notEqual(sent.at(-1).id,first.id);
 voice.stop();const length=sent.length;
 bridge.onmessage({data:JSON.stringify({id:first.id,state:'done'})});assert.equal(sent.length,length);assert.equal(states.at(-1),'idle');voice.dispose();assert.equal(bridge.onmessage,null);
});
test('native errors remain explicit, unknown events ignored, unsupported bridge safe',()=>{
 const messages=[],errors=[],states=[];const bridge={postMessage:s=>messages.push(JSON.parse(s))};
 const voice=createNativeVoice({bridge,onError:s=>errors.push(s),onState:s=>states.push(s)});
 voice.speak('Test');bridge.onmessage({data:'invalid'});bridge.onmessage({data:JSON.stringify({id:'wrong',state:'error'})});assert.equal(errors.length,0);
 bridge.onmessage({data:JSON.stringify({id:messages.at(-1).id,state:'error'})});assert.equal(errors.length,1);assert.equal(states.at(-1),'error');voice.dispose();
 const unavailable=createNativeVoice({bridge:null});assert.equal(unavailable.supported,false);unavailable.speak('Test');unavailable.dispose();
});
test('native preparation timeout stops pending speech instead of hanging',async()=>{
 const sent=[],states=[];const voice=createNativeVoice({bridge:{postMessage:s=>sent.push(JSON.parse(s))},timeoutMs:5,onState:s=>states.push(s)});
 voice.speak('Waiting for engine');await new Promise(resolve=>setTimeout(resolve,25));
 assert.equal(sent.at(-1).command,'stop');assert.equal(states.at(-1),'error');voice.dispose();
});
