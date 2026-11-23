import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createVoice,spokenText} from '../public/voice.js';
test('speech follows real events; stopping invalidates callbacks and queued chunks',()=>{
 const queued=[],states=[];class Utterance{constructor(text){this.text=text;}}
 const voice=createVoice({synth:{cancel(){},speak(u){queued.push(u);}},Utterance,onState:s=>states.push(s)});
 voice.speak('Hello '.repeat(100));assert.equal(states.at(-1),'starting');
 queued[0].onstart();assert.equal(states.at(-1),'speaking');
 voice.stop();queued[0].onend();assert.equal(queued.length,1);assert.equal(states.at(-1),'idle');
 voice.speak('Again');queued[1].onerror();assert.equal(states.at(-1),'error');
});
test('spoken text omits code and formatting',()=>{assert.equal(spokenText('**Hello**'),'Hello');assert.ok(!spokenText('```js\nalert(1)\n```').includes('alert'));});
