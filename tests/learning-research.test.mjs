import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runLearningResearch,selectLessons} from '../src/learning-research.mjs';
import {runAgent} from '../src/agent.mjs';
const url='https://www.youtube.com/watch?v=abcdefghijk';
const topic={id:'topic1',title:'API',goal:'Build APIs',level:'Intermediate',language:'English'};
const frame=text=>new Response('data: '+JSON.stringify({choices:[{delta:{content:text},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');
function fixture(overrides={}){
 const events=[],saves=[],documents=[],calls=[];
 const options={topic,config:{provider:'openai-compatible',base:'http://localhost/v1',model:'fixture'},signal:new AbortController().signal,emit:e=>events.push(e),search:async q=>{calls.push(q);return {records:[{title:'API Course',url,snippet:'API tutorial'}]};},createDocument:async d=>{documents.push(d);return {artifact:{url:'/api/artifacts/'+'a'.repeat(32),filename:d.filename}};},saveResearch:async a=>{saves.push(a);return {saved:true};},fetcher:async()=>frame(JSON.stringify({lessons:[{title:'API Course',url}]})),...overrides};
 return {options,events,saves,documents,calls};
}
test('Learning searches twice, archives before selection, saves once and confirms without another model turn',async()=>{
 const f=fixture();let models=0;f.options.fetcher=async()=>{models++;assert.equal(f.documents.length,1);return frame(JSON.stringify({lessons:[{title:'API Course',url}]}));};
 await runLearningResearch(f.options);assert.equal(f.calls.length,2);assert.equal(models,1);assert.equal(f.saves.length,1);assert.equal(JSON.parse(f.saves[0].record).topicId,topic.id);assert.equal(f.events.at(-1).type,'done');
});
test('invalid model selection leaves durable candidates and never saves invented links',async()=>{
 const f=fixture({fetcher:async()=>frame('{"lessons":[{"title":"invented","url":"https://youtu.be/invented"}]}')});
 await assert.rejects(runLearningResearch(f.options),/select lessons.*preserved/);assert.equal(f.saves.length,0);assert.equal(JSON.parse(f.documents[0].content).candidates[0].url,url);
});
test('save failure is explicit, retains sources, never emits done',async()=>{
 const f=fixture({saveResearch:async()=>{throw Error('Revision conflict');}});await assert.rejects(runLearningResearch(f.options),/save lessons.*Revision conflict.*preserved/);assert.equal(f.events.some(e=>e.type==='done'),false);
});
test('empty search results do not call model or save',async()=>{
 const f=fixture({search:async()=>({records:[]}),fetcher:async()=>assert.fail()});await assert.rejects(runLearningResearch(f.options),/No usable YouTube/);assert.equal(f.saves.length,0);
});
test('selection rejects duplicate links and non-video URLs',()=>{
 assert.throws(()=>selectLessons(JSON.stringify({lessons:[{title:'A',url},{title:'B',url}]}),[{url}]));
 assert.throws(()=>selectLessons(JSON.stringify({lessons:[{title:'A',url:'https://example.org'}]}),[{url:'https://example.org'}]));
});
test('explicit Learning intent checks permissions and topic before work',async()=>{
 const base={learningTopicId:'missing',workspaceAccess:true,webAccess:true,searchEnabled:true,getState:()=>({learningTopics:[]})};
 await assert.rejects(runAgent(base),/not found/);await assert.rejects(runAgent({...base,webAccess:false}),/requires/);
});
test('rate limit during selection retries only model, not searches or archive',async()=>{
 let calls=0;const f=fixture({retryWait:async()=>{},fetcher:async()=>++calls===1?new Response('',{status:429}):frame(JSON.stringify({lessons:[{title:'API Course',url}]}))});await runLearningResearch(f.options);assert.equal(calls,2);assert.equal(f.calls.length,2);assert.equal(f.documents.length,1);assert.equal(f.saves.length,1);
});
