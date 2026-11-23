import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseTranscript} from '../public/voice-transcript.js';
test('voice selects a familiar name only within an otherwise matching final alternative',()=>{
 const heard=(alternate,confidence=.86)=>Object.assign([{transcript:'Open Evan',confidence:.9},{transcript:alternate,confidence}],{isFinal:true});
 assert.equal(chooseTranscript(heard('Open Aven'),['Aven']),'Open Aven');
 assert.equal(chooseTranscript(heard('Delete Aven'),['Aven']),'Open Evan');
 assert.equal(chooseTranscript(heard('Open Aven'),['Aven','Evan']),'Open Evan');
 assert.equal(chooseTranscript(heard('Open Aven',.25),['Aven']),'Open Evan');
 assert.equal(chooseTranscript([{transcript:'hello'}],[]),'hello');
});
