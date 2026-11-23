import test from 'node:test';
import assert from 'node:assert/strict';
import {codingBatches} from '../public/coding-batches.js';
const files=['a.cpp','b.cpp'].map(path=>({path,content:' '.repeat(9000)+'return 1;'}));
test('large code changes inspect all groups then produce one uncommitted proposal',async()=>{
 const calls=[];
 const result=await codingBatches({mode:'edit',request:'Fix returns',files},async p=>{
  calls.push(p.mode);
  if(p.mode==='review')return {review:'Inspect return values.'};
  assert.match(p.request,/a.cpp/);assert.match(p.request,/b.cpp/);
  return {summary:'Adjust return',edits:[{path:p.files[0].path,find:'return 1;',replace:'return 2;'}]};
 },()=>{});
 assert.deepEqual(calls,['review','review','edit','edit']);
 assert.equal(result.edits.length,2);assert.match(files[0].content,/return 1;/);
});
test('a failed batch never returns a partial edit proposal',async()=>{
 await assert.rejects(codingBatches({mode:'edit',request:'Fix',files},async p=>{
  if(p.mode==='review')return {review:'read'};
  if(p.files[0].path==='b.cpp')throw Error('quota reached');
  return {summary:'candidate',edits:[]};
 },()=>{}),/quota reached/);
});
