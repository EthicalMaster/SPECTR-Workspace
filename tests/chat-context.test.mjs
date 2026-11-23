import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chatMessages,selectAttachmentExcerpts} from '../src/chat-context.mjs';
import {initialState,validState} from '../src/state.mjs';
test('knowledge is opt-in; selected skill and text attachments reach model',()=>{const b={message:'Help',skill:'build',context:{secret:'private note'},attachments:[{kind:'text',name:'notes.md',text:'Example content'}]};const off=chatMessages(b);assert.ok(!off[0].content.includes('private note'));assert.match(off[0].content,/actionable approach/);assert.match(off.at(-1).content,/Example content/);assert.match(chatMessages({...b,useKnowledge:true})[0].content,/private note/);});
test('image bytes are forwarded and malformed or oversized attachments rejected',()=>{const image=Buffer.from([137,80,78,71,13,10,26,10]).toString('base64');assert.deepEqual(chatMessages({message:'Describe',attachments:[{name:'a.png',kind:'image',base64:image}]}).at(-1).images,[image]);for(const attachments of [[{name:'a',kind:'image',base64:'evil'}],[{name:'a',kind:'text',text:'a'.repeat(1000001)}],Array(7).fill({name:'a',kind:'text',text:'a'})])assert.throws(()=>chatMessages({message:'hello',attachments}));});
test('old backups remain valid and DND accepts booleans only',()=>{const s=initialState();delete s.preferences.dnd;assert.equal(validState(s),true);s.preferences.dnd=true;assert.equal(validState(s),true);s.preferences.dnd='yes';assert.equal(validState(s),false);});

test('long attachments use bounded query-relevant excerpts with provenance',()=>{
 const text='ordinary text '.repeat(20000)+'SPECIAL_TARGET configuration details';
 const result=selectAttachmentExcerpts([{name:'large.txt',text}],'Explain SPECIAL_TARGET');
 assert.equal(result[0].excerpted,true);assert.equal(result[0].totalCharacters,text.length);assert.ok(result[0].excerpts.some(e=>e.text.includes('SPECIAL_TARGET')));assert.ok(result[0].excerpts.reduce((n,e)=>n+e.text.length,0)<=9600);
 assert.equal(selectAttachmentExcerpts([{name:'small',text:'hello'}],'hello')[0].text,'hello');
 assert.doesNotThrow(()=>chatMessages({message:'SPECIAL_TARGET',attachments:[{name:'large.txt',kind:'text',text}]}));
});
