import test from 'node:test';
import assert from 'node:assert/strict';
import {mapDocument,mergeImport} from '../public/resume-import.js';
import {emptyResume} from '../public/resume-model.js';
test('import routes contact and project text, preserves existing facts, rejects oversized edits atomically',()=>{
 const blocks=mapDocument('[Page 1]\nSam Lee\nsam@example.com\nProjects\nBuilt a planner\nEducation\nBSc');
 assert.deepEqual(blocks.map(b=>b.field),['name','contact','projects','education']);
 const draft={...emptyResume(),projects:'Earlier project'};
 const merged=mergeImport(draft,blocks.map(b=>({...b,action:b.field==='name'?'skip':'append'})));
 assert.equal(merged.name,'');assert.equal(merged.projects,'Earlier project\n\nBuilt a planner');
 assert.throws(()=>mergeImport(draft,[{field:'contact',text:'x'.repeat(501),action:'replace'}]));
 assert.equal(draft.projects,'Earlier project');
});
