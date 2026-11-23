import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDue,reviewItems,applyReview} from '../public/profile-review.js';
import {homeScreen} from '../public/home.js';
test('weekly review supports editing, deduplication and a seven-day reminder',()=>{
 const state={resources:[],creations:[{id:'p',title:'Aven',status:'complete'}],learningTopics:[]};
 const key=reviewItems(state)[0].key;
 const later=applyReview(state,{action:'later'},'unused',10);
 assert.equal(reviewDue(later,11),false);assert(reviewDue(later,10+7*86400000));
 const next=applyReview(later,{key,action:'approve',text:'Built Aven with my team.'},'r');
 assert.equal(next.resources[0].notes,'Built Aven with my team.');assert.equal(reviewItems(next).length,0);assert.equal(state.resources.length,0);
 assert.throws(()=>applyReview(next,{key,action:'approve',text:'Again'},'r2'));
});
test('Home identifies individual saved tasks, drafts and ongoing projects',()=>{
 const s={preferences:{name:'Test'},resources:[],career:{drafts:[{id:'d',name:'Analyst'}]},creations:[{id:'p',title:'Aven',status:'ongoing'}]};
 const view=homeScreen(s,{},[{id:'r',title:'Research'}]);
 for(const [kind,id] of [['draft','d'],['research','r'],['project','p']])assert(view.includes('data-continue="'+kind+'" data-id="'+id+'"'));
});
