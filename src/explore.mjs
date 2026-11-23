import {webUrl} from './collections.mjs';
const text=(v,n)=>typeof v==='string'&&v.length<=n;
const name=v=>text(v,200)&&v.trim().length>0;
const id=v=>text(v,100)&&/^[a-zA-Z0-9_-]+$/.test(v);
const url=v=>text(v,2000)&&webUrl(v);
const unique=rows=>new Set(rows.map(r=>r.id)).size===rows.length;
export function validLearningTopic(t){return !!t&&id(t.id)&&name(t.title)&&text(t.goal,2000)&&text(t.level,100)&&text(t.language,100)&&text(t.notes,16000)&&Array.isArray(t.lessons)&&t.lessons.length<=100&&t.lessons.every(l=>l&&id(l.id)&&name(l.title)&&url(l.url)&&l.url!==''&&text(l.teacher,200)&&text(l.duration,100)&&typeof l.done==='boolean')&&unique(t.lessons);}
export function validAITool(t){return !!t&&id(t.id)&&name(t.title)&&text(t.description,4000)&&url(t.url)&&url(t.repository)&&url(t.logo)&&text(t.tasks,2000)&&['free','freemium','trial','paid','unknown'].includes(t.pricing)&&['hosted','local','api','mixed','unknown'].includes(t.deployment)&&text(t.limits,2000)&&text(t.hardware,1000)&&text(t.privacy,2000)&&text(t.exports,1000)&&text(t.notes,4000)&&text(t.verifiedAt,10)&&(!t.verifiedAt||/^\d{4}-\d{2}-\d{2}$/.test(t.verifiedAt))&&url(t.source);}
export function validExploreState(s){return [['learningTopics',validLearningTopic],['aiDirectory',validAITool]].every(([key,valid])=>s[key]===undefined||(Array.isArray(s[key])&&s[key].length<=500&&s[key].every(valid)&&unique(s[key])));}
