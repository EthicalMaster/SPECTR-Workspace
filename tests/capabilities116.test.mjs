import {test} from 'node:test';
import assert from 'node:assert/strict';
import {providerConfig,publicProvider} from '../src/providers.mjs';
import {readImages} from '../src/vision-reader.mjs';
import {workspaceAction} from '../src/workspace-actions.mjs';
import {initialState} from '../src/state.mjs';
import {extractDocument} from '../src/document-reader.mjs';
import {resumeDocx} from '../src/resume-docx.mjs';
import {emptyResume} from '../public/resume-model.js';
import {runAgent} from '../src/agent.mjs';
test('direct vision uses separate reader, preserves action model and keeps credentials private',async()=>{
 const c=providerConfig({AI_DIRECT_PROVIDERS:'1',AI_DIRECT_GROQ_KEY:'secret',AI_VISION:'1',AI_TOOLS:'1'});
 assert.equal(c.model,'openai/gpt-oss-120b');assert.equal(c.visionReader.model,'qwen/qwen3.8-27b');assert.equal(publicProvider(c).vision,true);assert.ok(!JSON.stringify(publicProvider(c)).includes('secret'));
 const sent=[],events=[],messages=[{role:'system',content:'assistant'},{role:'user',content:'Read chart',images:['image1','image2']}];
 const result=await readImages({config:c,messages,signal:new AbortController().signal,emit:e=>events.push(e),fetcher:async(url,options)=>{const b=JSON.parse(options.body);sent.push(b);return new Response('data: '+JSON.stringify({choices:[{delta:{content:'Chart contains two bars'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n');}});
 assert.equal(sent.length,2);assert.ok(sent.every(b=>b.model===c.visionReader.model&&!b.tools));assert.equal(result[1].images,undefined);assert.match(result[1].content,/Chart contains two bars/);assert.equal(messages[1].images.length,2);assert.equal(events.filter(e=>e.type==='tool-result').length,2);
});
test('AI Directory actions reach real collection, search, partial edit, delete and undo',()=>{
 let s=initialState();const added=workspaceAction(s,{action:'add',collection:'aiDirectory',recordJson:JSON.stringify({title:'Test tool',url:'https://example.com'})});s=added.next;
 assert.equal(s.aiDirectory.length,1);assert.equal(s.aiTools,undefined);assert.equal(s.aiDirectory[0].pricing,'unknown');
 assert.throws(()=>workspaceAction(s,{action:'add',collection:'aiDirectory',recordJson:'{"title":"Test tool"}'}),/already exists/);
 const row=workspaceAction(s,{action:'list',collection:'aiDirectory',query:'Test'}).result.records[0];
 const changed=workspaceAction(s,{action:'update',collection:'aiDirectory',id:row.record.id,expectedJson:row.expectedJson,recordJson:'{"notes":"Useful for diagrams"}'});s=changed.next;
 assert.equal(s.aiDirectory[0].url,'https://example.com');
 assert.throws(()=>workspaceAction(s,{action:'remove',collection:'aiDirectory',id:row.record.id,expectedJson:row.expectedJson}),/current record/);
 const read=workspaceAction(s,{action:'get',collection:'aiDirectory',id:row.record.id}).result;
 const removed=workspaceAction(s,{action:'remove',collection:'aiDirectory',id:row.record.id,expectedJson:read.expectedJson});assert.equal(removed.next.aiDirectory.length,0);
 const restored=workspaceAction(removed.next,{action:'undo',collection:'aiDirectory',changeId:removed.result.changeId});assert.equal(restored.next.aiDirectory[0].notes,'Useful for diagrams');
});
test('DOCX reader extracts actual resume text and rejects malformed documents',async()=>{
 const bytes=resumeDocx({...emptyResume(),name:'Reader Test',skills:'Python and SQL'});
 const r=await extractDocument({name:'resume.docx',base64:bytes.toString('base64')});assert.match(r.text,/Reader Test/);assert.match(r.text,/Python and SQL/);assert.equal(r.kind,'text');
 await assert.rejects(extractDocument({name:'bad.pdf',base64:Buffer.from('bad bytes').toString('base64')}),/not a PDF/);
});
test('PDF reader extracts text with page provenance',async()=>{
 const stream='BT /F1 12 Tf 72 700 Td (PDF reader example) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
 let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const at=pdf.length;pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${at}\n%%EOF`;
 const r=await extractDocument({name:'example.pdf',base64:Buffer.from(pdf).toString('base64')});assert.match(r.text,/PDF reader example/);assert.match(r.text,/Page 1/);
});
test('agent reuses identical successful writes and finishes with an honest summary',async()=>{
 let calls=0,writes=0;const events=[];
 const fetcher=async()=>{calls++;const choice=calls<=8?{delta:{tool_calls:[{index:0,id:'call'+calls,function:{name:'manage_workspace',arguments:'{"action":"add","collection":"aiDirectory","recordJson":"{\\"title\\":\\"Example\\"}"}'}}]},finish_reason:'tool_calls'}:{delta:{content:'Saved one entry. No further changes.'},finish_reason:'stop'};return new Response('data: '+JSON.stringify({choices:[choice]})+'\n\ndata: [DONE]\n\n');};
 await runAgent({config:{provider:'openai-compatible',base:'https://example.com',model:'test',tools:true,requestBudget:20000},messages:[{role:'system',content:'Help'},{role:'user',content:'Add a tool'}],workspaceAccess:true,manageWorkspace:async()=>{writes++;return {saved:true};},getState:()=>initialState(),emit:e=>events.push(e),signal:new AbortController().signal,fetcher});
 assert.equal(writes,1);assert.equal(calls,9);assert.match(events.at(-1).reply,/Saved one entry/);assert.ok(events.some(e=>e.result?.reused));
});
