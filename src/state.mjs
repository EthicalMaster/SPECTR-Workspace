import {validReview} from '../public/profile-review.js';
import {validExercises} from '../public/sandbox-cases.js';
import {validCoding} from '../public/code-model.js';
import {validCareer} from '../public/resume-model.js';
import {validExploreState} from './explore.mjs';
import {validAssistantPreferences} from './personality.mjs';
import {validCollections,validModulePreferences} from './collections.mjs';
export function initialState(){return {version:1,resources:[],projects:[],creations:[],games:[],serviceLinks:[],study:{iitm:{notes:'',tasks:[]},acropolis:{notes:'',tasks:[]}},preferences:{name:'boss',reducedMotion:false,dnd:false},chat:[]};}
function validNotebooks(rows){
 if(rows===undefined)return true;
 return Array.isArray(rows)&&new Set(rows.map(n=>n?.id)).size===rows.length&&rows.every(n=>
  n&&typeof n.id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(n.id)&&typeof n.title==='string'&&n.title.trim()&&n.title.length<=160&&
  typeof n.draft==='boolean'&&Array.isArray(n.sections)&&n.sections.length>0&&n.sections.every(s=>
   s&&[undefined,'notes','checklist'].includes(s.kind)&&typeof s.title==='string'&&s.title.trim()&&s.title.length<=160&&typeof s.text==='string'));
}
export function validState(s){return !!s&&validReview(s.profileReview)&&validExercises(s.sandboxExercises)&&validNotebooks(s.notebooks)&&validCoding(s.coding)&&validCareer(s.career)&&validExploreState(s)&&validAssistantPreferences(s.preferences||{})&&(s.workspaceSchema===undefined||s.workspaceSchema===2)&&validCollections(s)&&validModulePreferences(s.preferences||{})&&s.version===1&&Array.isArray(s.resources)&&s.resources.length<10000&&s.resources.every(r=>typeof r.id==='string'&&typeof r.title==='string'&&typeof r.url==='string'&&typeof r.notes==='string'&&typeof r.type==='string')&&Array.isArray(s.projects)&&s.projects.length<1000&&s.projects.every(p=>typeof p.id==='string'&&typeof p.title==='string'&&typeof p.notes==='string'&&Array.isArray(p.tasks)&&p.tasks.every(t=>typeof t.id==='string'&&typeof t.text==='string'&&typeof t.done==='boolean'))&&s.study&&['iitm','acropolis'].every(k=>s.study[k]&&typeof s.study[k].notes==='string'&&Array.isArray(s.study[k].tasks)&&s.study[k].tasks.every(t=>typeof t.id==='string'&&typeof t.text==='string'&&typeof t.done==='boolean'))&&s.preferences&&typeof s.preferences.name==='string'&&typeof s.preferences.reducedMotion==='boolean'&&(s.preferences.dnd===undefined||typeof s.preferences.dnd==='boolean')&&Array.isArray(s.chat)&&s.chat.every(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string');}
