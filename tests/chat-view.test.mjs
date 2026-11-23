import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
test('chat rerender preserves reading position, input selection and expanded controls',async()=>{
 const src=(await readFile(new URL('../public/app.js',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 let focused=false,selection;const input={style:{},scrollHeight:200,selectionStart:3,selectionEnd:7,focus:()=>focused=true,setSelectionRange:(a,b)=>selection=[a,b]};
 const box={scrollTop:40,scrollHeight:1200,clientHeight:400},activity={open:true},voice={open:true};
 const host={innerHTML:'mounted',querySelector:s=>({'.messages':box,'#chat-draft':input,'.agent-activity':activity,'.voice-options':voice}[s])};
 const context=vm.createContext({document:{activeElement:input},state:{preferences:{reducedMotion:true}},host});
 const start=src.indexOf('function rememberChatView'),end=src.indexOf('\nlet pausedTasks=');
 assert.ok(start>=0&&end>start,'chat view helper boundaries must exist');
 vm.runInContext(src.slice(start,end)+'\nglobalThis.view=rememberChatView(host);',context);
 box.scrollTop=0;activity.open=false;voice.open=false;
 vm.runInContext('restoreChatView(host,view)',context);
 assert.equal(box.scrollTop,40);assert.equal(activity.open,true);assert.equal(voice.open,true);assert.equal(input.style.height,'160px');assert.equal(focused,true);assert.deepEqual(selection,[3,7]);
 box.scrollTop=790;vm.runInContext('view=rememberChatView(host);',context);box.scrollHeight=1300;vm.runInContext('restoreChatView(host,view)',context);assert.equal(box.scrollTop,1300);
});
