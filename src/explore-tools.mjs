import {randomUUID} from 'node:crypto';
import {validAITool,validLearningTopic} from './explore.mjs';
export const EXPLORE_TOOLS=[{type:'function',function:{name:'save_research',description:'Save researched lessons or AI tool to the workspace. Use only real source links from research. kind lessons: record JSON {topicId,lessons:[{title,url,teacher,duration}]}; appends new lessons without removing progress. kind ai: record JSON {title,description,url,repository,logo,tasks,pricing, deployment,limits,hardware,privacy,exports,notes,source}; pricing free/freemium/trial/paid/unknown; deployment hosted/local/api/mixed/unknown. Leave unverified fields empty or unknown; source required. Never invent a verification date.',parameters:{type:'object',properties:{kind:{type:'string',enum:['lessons','ai']},record:{type:'string'}},required:['kind','record'],additionalProperties:false}}}];
export function applyResearch(state,args){
 const next=structuredClone(state),r=JSON.parse(args.record);if(!r||typeof r!=='object')throw Error('Invalid research record.');
 if(args.kind==='lessons'){
 const t=(next.learningTopics||[]).find(t=>t.id===r.topicId);if(!t)throw Error('Learning topic not found.');
 if(!Array.isArray(r.lessons)||!r.lessons.length||r.lessons.length>20)throw Error('Provide 1–20 researched lessons.');
 for(const l of r.lessons){if(!l||typeof l.url!=='string')throw Error('Invalid lesson.');if(!t.lessons.some(x=>x.url===l.url))t.lessons.push({id:randomUUID(),title:l.title,url:l.url,teacher:l.teacher||'',duration:l.duration||'',done:false});}
 if(!validLearningTopic(t))throw Error('Invalid learning path.');
 }else if(args.kind==='ai'){
 const item={id:randomUUID(),title:r.title,description:r.description||'',url:r.url||'',repository:r.repository||'',logo:r.logo||'',tasks:r.tasks||'',pricing:r.pricing||'unknown',deployment:r.deployment||'unknown',limits:r.limits||'',hardware:r.hardware||'',privacy:r.privacy||'',exports:r.exports||'',notes:r.notes||'',source:r.source||'',verifiedAt:''};
 if(!item.source||!validAITool(item))throw Error('Valid AI tool and source required.');
 next.aiDirectory??=[];if(next.aiDirectory.some(t=>t.title.toLowerCase()===item.title.toLowerCase()||item.url&&t.url===item.url))throw Error('Tool already saved. Edit its existing card to update it.');next.aiDirectory.push(item);
 }else throw Error('Unknown research kind.');return next;
}
