import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyResearch} from '../src/explore-tools.mjs';
import {validExploreState} from '../src/explore.mjs';
import {filterTools,comparisonMarkup,lessonProgress} from '../public/explore.js';
const seed=()=>({learningTopics:[{id:'one',title:'Python',goal:'Build',language:'English',level:'Beginner',notes:'Keep my notes',lessons:[]}],aiDirectory:[]});
test('researched lessons append idempotently without changing notes or completion',()=>{
 const s=seed(),a={kind:'lessons',record:JSON.stringify({topicId:'one',lessons:[{title:'Basics',url:'https://youtube.com/watch?v=abc',teacher:'Tutor'}]})};
 const n=applyResearch(s,a);n.learningTopics[0].lessons[0].done=true;const again=applyResearch(n,a);assert.equal(again.learningTopics[0].lessons.length,1);assert.equal(again.learningTopics[0].notes,'Keep my notes');assert.equal(lessonProgress(again.learningTopics[0]).percent,100);assert.ok(validExploreState(again));assert.equal(s.learningTopics[0].lessons.length,0);
 assert.throws(()=>applyResearch(s,{kind:'lessons',record:JSON.stringify({topicId:'one',lessons:[{title:'bad',url:'javascript:alert(1)'}]})}));
});
test('AI tool saves require sources, reject duplicates and do not invent verification',()=>{
 const a={kind:'ai',record:JSON.stringify({title:'Tool',tasks:'code Python',url:'https://example.org',source:'https://example.org/docs',pricing:'free'})};const n=applyResearch(seed(),a);assert.ok(validExploreState(n));assert.equal(n.aiDirectory[0].verifiedAt,'');assert.throws(()=>applyResearch(n,a));assert.equal(filterTools(n.aiDirectory,'AI for Python').length,1);assert.equal(filterTools(n.aiDirectory,'Python','paid').length,0);assert.throws(()=>applyResearch(seed(),{kind:'ai',record:'{"title":"No source"}'}));
 const html=comparisonMarkup([{...n.aiDirectory[0],title:'<img onerror=x>'},n.aiDirectory[0]]);assert.ok(!html.includes('<img onerror'));assert.match(html,/Not verified/);
});
