import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyResume,validCareer,resumeChecks} from '../public/resume-model.js';
import {careerMessages,careerResult} from '../src/career.mjs';
import {initialState,validState} from '../src/state.mjs';
import {resumeDocx} from '../src/resume-docx.mjs';
import {careerUI} from '../public/career.js';
const resume={...emptyResume(),name:'Test & <name>',projects:'Built a Node.js API',skills:'JavaScript'};
test('career validation preserves legacy backups and rejects oversized or malformed versions',()=>{
 assert.ok(validState(initialState()));const s=initialState();s.career={resume,job:'',versions:[]};assert.ok(validState(s));s.career.versions.push(null);assert.equal(validState(s),false);s.career.versions=[{at:'bad',resume,job:''}];assert.equal(validState(s),false);assert.equal(validCareer({resume:{...resume,skills:4},job:'',versions:[]}),false);
});
test('career context is separate and model edits are strictly validated before review',()=>{
 const b={resume,job:'Python engineer',request:'Improve',mode:'rewrite',field:'projects',chat:[{role:'user',content:'secret unrelated chat'}]};const m=careerMessages(b);assert.equal(m.length,2);assert.ok(!JSON.stringify(m).includes('secret unrelated'));assert.ok(m[0].content.includes('Never invent'));assert.deepEqual(careerResult('{"projects":"Built an API"}',b).suggestion,{projects:'Built an API'});assert.throws(()=>careerResult('{"projects":"OK","skills":"invented"}',b));assert.throws(()=>careerResult('```python\nhi\n```',b));assert.throws(()=>careerMessages({...b,field:'toString'}));assert.throws(()=>careerMessages({...b,request:'a'.repeat(2001)}));
});
test('readiness uses visible checks and literal overlaps without hiring scores',()=>{const r=resumeChecks(resume,'JavaScript Python');assert.deepEqual(r.matched,['javascript']);assert.deepEqual(r.missing,['python']);assert.equal(r.checks.find(c=>c[0]==='Evidence')[1],true);assert.equal(r.score,undefined);});
test('Word export produces an OPC ZIP with escaped facts and no external relationships',()=>{const doc=resumeDocx(resume);assert.equal(doc.readUInt32LE(0),0x04034b50);const text=doc.toString();assert.ok(text.includes('word/document.xml'));assert.ok(text.includes('Test &amp; &lt;name&gt;'));assert.ok(!text.includes('TargetMode="External"'));assert.equal(doc.readUInt32LE(doc.length-22),0x06054b50);});
test('career preview escapes facts and edits made during save remain unsaved',async()=>{
 const events={};globalThis.document={addEventListener:(k,f)=>events[k]=f,querySelector:()=>null};globalThis.window={addEventListener:()=>{}};
 let release;const pending=new Promise(r=>release=r);const ui=careerUI({state:()=>({career:{resume,job:'',versions:[]}}),esc:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'),toast:()=>{},commit:()=>pending});
 assert.ok(ui.screen().includes('Test &amp; &lt;name>'));events.input({target:{dataset:{resumeField:'summary'},value:'Before save'}});
 const b={dataset:{career:'save'}};const saving=events.click({target:{closest:()=>b}});events.input({target:{dataset:{resumeField:'summary'},value:'After save'}});release();await saving;assert.ok(ui.screen().includes('Unsaved draft'));assert.ok(ui.screen().includes('After save'));delete globalThis.document;delete globalThis.window;
});
test('applying a suggestion refuses to overwrite edits made while AI was working',async()=>{
 const events={};globalThis.document={addEventListener:(k,f)=>events[k]=f,querySelector:()=>null};globalThis.window={addEventListener:()=>{}};const originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>({ok:true,json:async()=>({suggestion:{summary:'Suggested'}})});
 try{const ui=careerUI({state:()=>({career:{resume,job:'',versions:[]}}),esc:String,toast:()=>{},commit:async()=>{}});ui.screen();events.input({target:{id:'career-request',dataset:{},value:'Rewrite summary'}});events.change({target:{id:'career-mode',value:'rewrite'}});
 await events.click({target:{closest:()=>({dataset:{career:'ask'}})}});events.input({target:{dataset:{resumeField:'summary'},value:'My newer edit'}});await events.click({target:{closest:()=>({dataset:{career:'apply'}})}});assert.ok(ui.screen().includes('Request a fresh suggestion'));assert.ok(ui.screen().includes('My newer edit'));
 }finally{globalThis.fetch=originalFetch;delete globalThis.document;delete globalThis.window;}
});
test('saved Knowledge is inserted only on explicit selection and remains a draft',async()=>{
 const events={};globalThis.document={addEventListener:(k,f)=>events[k]=f,querySelector:()=>null};globalThis.window={addEventListener:()=>{}};let saves=0;
 try{const ui=careerUI({state:()=>({resources:[{id:'profile',title:'Education',notes:'Studying data science.'}]}),esc:String,toast:()=>{},commit:async()=>saves++});assert.ok(ui.screen().includes('Suggestions from saved Knowledge'));await events.click({target:{closest:()=>({dataset:{career:'fact',fact:'profile'}})}});assert.ok(ui.screen().includes('Unsaved draft'));assert.ok(ui.screen().includes('Studying data science.'));assert.equal(saves,0);}finally{delete globalThis.document;delete globalThis.window;}
});
