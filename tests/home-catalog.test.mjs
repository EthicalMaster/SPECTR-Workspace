import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TOOL_CATALOG,CATEGORIES} from '../public/tool-catalog.js';
import {migrateState} from '../src/migrations.mjs';
import {initialState,validState} from '../src/state.mjs';
import {filterTools,exploreUI} from '../public/explore.js';
import {homeScreen} from '../public/home.js';
test('catalog migrates once, preserves user entries, edits and deliberate deletions',()=>{
 const s=initialState();s.aiDirectory=[{...TOOL_CATALOG[0],id:'mine',notes:'My experience'}];
 const n=migrateState(s);assert.ok(validState(n));assert.equal(n.aiDirectory.length,TOOL_CATALOG.length);assert.equal(n.aiDirectory[0].notes,'My experience');assert.equal(s.aiDirectory.length,1);
 n.aiDirectory.pop();n.aiDirectory[1].description='My edit';const next=migrateState(n);assert.deepEqual(next,n);
 assert.equal(new Set(TOOL_CATALOG.map(t=>t.id)).size,TOOL_CATALOG.length);
 for(const c of CATEGORIES)assert.ok(TOOL_CATALOG.some(t=>t.category===c));
 for(const t of TOOL_CATALOG){assert.ok(t.source.startsWith('https://'));assert.ok(t.logo);assert.equal(t.verifiedAt,'');}
});
test('task search supports ordinary phrasing, category and pricing together',()=>{
 assert.ok(filterTools(TOOL_CATALOG,'AI that can remove photo backgrounds').some(t=>t.title==='rembg'));
 assert.ok(filterTools(TOOL_CATALOG,'AI for editing pictures').some(t=>t.title==='ComfyUI'));
 assert.ok(filterTools(TOOL_CATALOG,'powerpoint').some(t=>t.title==='Canva'));
 assert.ok(filterTools(TOOL_CATALOG,'','paid','Images').some(t=>t.title==='Midjourney'));
 assert.equal(filterTools(TOOL_CATALOG,'','paid','Voice & audio').length,0);
});
test('home reflects saved progress, escapes user content and respects hidden modules',()=>{
 const s=migrateState(initialState());s.preferences.name='<script>';s.resources=[{id:'r',title:'My saved optical idea',notes:'real note',url:'',type:'Note'}];
 s.learningTopics=[{id:'a',title:'API',lessons:[{done:true},{done:false}],level:'Beginner'}];
 let html=homeScreen(s,{configured:true,model:'my-model'});assert.match(html,/Model configured/);assert.match(html,/1 of 2 lessons/);assert.match(html,/My saved optical idea/);assert.match(html,/#learning\/a/);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('online'));
 s.preferences.hiddenWidgets=['knowledge','learning'];html=homeScreen(s);assert.ok(!html.includes('My saved optical idea'));assert.ok(!html.includes('A little further.'));
});
test('directory paginates, filters via home deep links and opens exact learning topic',()=>{
 const previousDocument=globalThis.document,previousLocation=globalThis.location;const listeners={};
 globalThis.document={addEventListener:(name,fn)=>listeners[name]=fn};globalThis.location={hash:'#ai-directory'};
 try{const s=migrateState(initialState());s.learningTopics=[{id:'api',title:'API',notes:'Saved note',goal:'Learn',lessons:[]}];const ui=exploreUI({state:()=>s});let html=ui.screen('ai-directory');assert.equal((html.match(/<article class="explore-card">/g)||[]).length,24);assert.match(html,/Show more/);
 globalThis.location.hash='#ai-directory/Voice%20%26%20audio';html=ui.screen('ai-directory');assert.match(html,/Kokoro/);assert.ok(!html.includes('<h2>Midjourney</h2>'));
 globalThis.location.hash='#learning/api';assert.match(ui.screen('learning'),/Saved note/);
 }finally{globalThis.document=previousDocument;globalThis.location=previousLocation;}
});
