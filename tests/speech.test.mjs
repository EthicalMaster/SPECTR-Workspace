import {test} from 'node:test';
import assert from 'node:assert/strict';
import {speechConfig,generateSpeech} from '../src/speech.mjs';
import {createRemoteVoice} from '../public/voice.js';
test('speech validates requests and sends secret only to fixed upstream',async()=>{
 const config=speechConfig({TTS_PROVIDER:'elevenlabs',ELEVENLABS_API_KEY:'secret',ELEVENLABS_VOICE_ID:'voice123'});
 let calls=0;const request=async(url,o)=>{calls++;assert.ok(url.startsWith('https://api.elevenlabs.io/'));assert.equal(o.headers['xi-api-key'],'secret');return new Response('audio',{headers:{'content-type':'audio/mpeg'}});};
 await assert.rejects(generateSpeech('x'.repeat(2501),config,{request}));assert.equal(calls,0);
 assert.equal((await generateSpeech('Hello',config,{request})).toString(),'audio');
 await assert.rejects(generateSpeech('Hello',config,{request:async()=>new Response('secret',{status:403})}),/denied access/);
});
test('remote voice caches replay and stops active audio',async()=>{
 let calls=0,paused=0;const states=[];
 class Audio{async play(){this.onplaying();}pause(){paused++;}}
 const voice=createRemoteVoice({AudioClass:Audio,onState:s=>states.push(s),urls:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},request:async()=>{calls++;return new Response('audio');}});
 await voice.speak('Hello');assert.equal(states.at(-1),'speaking');
 await voice.speak('Hello');assert.equal(calls,1);voice.stop();assert.ok(paused>=2);assert.equal(states.at(-1),'idle');voice.dispose();
});

test('Kokoro defaults to Bella and sends no remote API key',async()=>{
 const config=speechConfig({ELEVENLABS_API_KEY:'unused-secret'});assert.equal(config.provider,'kokoro');
 let payload;const request=async(url,o)=>{assert.equal(url,'http://127.0.0.1:8880/v1/audio/speech');assert.equal(o.headers['xi-api-key'],undefined);payload=JSON.parse(o.body);return new Response('audio',{headers:{'content-type':'audio/mpeg'}});};
 await generateSpeech('Hi',config,{request});assert.equal(payload.voice,'af_bella');
 await generateSpeech('Hi',config,{request,voice:'am_onyx'});assert.equal(payload.voice,'am_onyx');
 await assert.rejects(generateSpeech('Hi',config,{request,voice:'unknown'}),/Choose Bella/);
});
