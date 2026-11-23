import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {conversationStore} from '../src/conversations.mjs';
test('history migration survives restart, paging, retries, archive and deletion',async()=>{
 const d=await mkdtemp(join(tmpdir(),'spectr-threads-'));
 try{
  let store=await conversationStore(d);const old=[{role:'assistant',content:'only message'}];
  await store.migrate(old);store=await conversationStore(d);await store.migrate(old);
  const list=await store.list();assert.equal(list.length,1);assert.deepEqual((await store.page(list[0].id)).messages,old);
  const {id}=await store.change({action:'create',title:'DSA'});
  for(let i=0;i<26;i++){
   const turn={id,action:'append',key:String(i).padStart(16,'0')+'-'+'a'.repeat(32),messages:[{role:'user',content:String(i)},{role:'assistant',content:'ok'}]};
   await store.change(turn);await store.change(turn);
  }
  const recent=await store.page(id);assert.equal(recent.messages.length,48);assert.equal(recent.messages[0].content,'2');
  assert.equal((await store.page(id,recent.older)).messages.length,4);
  await store.change({id,action:'archive',archived:true});assert.ok((await store.list()).find(t=>t.id===id).archived);
  await store.change({id,action:'archive',archived:false});await store.change({id,action:'delete'});
  assert.deepEqual(await store.list(),list);
 }finally{await rm(d,{recursive:true,force:true});}
});
