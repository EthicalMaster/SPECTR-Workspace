import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/state.mjs';
import {workspaceAction} from '../src/workspace-actions.mjs';
test('workspace changes persist reversible snapshots, detect conflicts and enforce Knowledge permission',()=>{
 const state=initialState();
 const args={action:'add',collection:'resources',recordJson:JSON.stringify({title:'API notes',url:'',notes:'REST',type:'Note'})};
 assert.throws(()=>workspaceAction(state,args),/Knowledge/);
 const add=workspaceAction(state,args,true);assert.equal(state.resources.length,0);assert.equal(add.next.resources.length,1);
 const record=add.next.resources[0];
 assert.throws(()=>workspaceAction(add.next,{action:'remove',collection:'resources',id:record.id,expectedJson:'{}'},true),/current record/);
 const removed=workspaceAction(add.next,{action:'remove',collection:'resources',id:record.id,expectedJson:JSON.stringify(record)},true);
 assert.equal(removed.next.resources.length,0);
 const undo=workspaceAction(removed.next,{action:'undo',collection:'resources',changeId:removed.result.changeId},true);
 assert.deepEqual(undo.next.resources,[record]);
 assert.throws(()=>workspaceAction(state,{...args,recordJson:'{}'},true),/Invalid record/);
});
test('large saved records return compact revision tokens and partial edits preserve omitted fields',()=>{
 const s=initialState();s.resources=[{id:'r',title:'Aven',type:'Note',url:'',notes:'x'.repeat(20000)}];
 const row=workspaceAction(s,{action:'list',collection:'resources'},true).result.records[0];
 assert.ok(JSON.stringify(row).length<600);
 const changed=workspaceAction(s,{action:'update',collection:'resources',id:'r',expectedJson:row.expectedJson,recordJson:'{"title":"Updated"}'},true);
 assert.equal(changed.next.resources[0].notes,s.resources[0].notes);
 assert.equal(changed.next.resources[0].title,'Updated');
});
test('undo identifies the selected change and refuses overwriting later edits',()=>{
 let s=initialState();
 const add=()=>({action:'add',collection:'resources',recordJson:'{"title":"Note","url":"","notes":"","type":"Note"}'});
 const a=workspaceAction(s,add(),true);const b=workspaceAction(a.next,add(),true);
 const undone=workspaceAction(b.next,{action:'undo',collection:'resources',changeId:a.result.changeId},true);
 assert.equal(undone.result.changeId,a.result.changeId);assert.equal(undone.next.resources.length,1);
 b.next.resources[0].notes='newer manual edit';
 assert.throws(()=>workspaceAction(b.next,{action:'undo',collection:'resources',changeId:a.result.changeId},true),/newer work/);
});
test('notebook preview survives serialization, publishing, deletion and restoration in place',()=>{
 const act=(state,args)=>workspaceAction(state,{collection:'notebooks',...args});
 const add=title=>({action:'add',recordJson:JSON.stringify({title,draft:false,sections:[{title:'College',text:'Matrix notes'}]})});
 const first=act(initialState(),add('Personal')).next;
 const second=act(first,add('Study')).next;
 const page=JSON.parse(JSON.stringify(second.notebooks[0]));
 assert.equal(page.draft,true);
 const update={action:'update',id:page.id,expectedJson:JSON.stringify(page)};
 assert.throws(()=>act(second,{...update,recordJson:'{"sections":[]}'}));
 const published=act(second,{...update,recordJson:'{"draft":false}'}).next;
 const deleted=act(published,{action:'remove',id:page.id,expectedJson:JSON.stringify(published.notebooks[0])});
 const restored=act(deleted.next,{action:'undo',changeId:deleted.result.changeId}).next;
 assert.deepEqual(restored.notebooks,published.notebooks);
});
