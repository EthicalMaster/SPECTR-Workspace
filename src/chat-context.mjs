import {personality,personalContext} from './personality.mjs';
export const SKILLS={general:'Respond naturally and helpfully.',explain:'Explain clearly with examples. Adapt depth to the question.',build:'Help turn the idea into an actionable approach. Clarify important constraints, then offer concrete steps or code. Do not demand a project title.',compare:'Compare credible options and their tradeoffs. Clearly distinguish known facts from things needing current verification.'};
export function chatMessages(b){
 if(typeof b.message!=='string'||!b.message.trim()||b.message.length>12000)throw Error('Write a message of up to 12,000 characters.');
 const attachments=b.attachments??[];if(!Array.isArray(attachments)||attachments.length>6)throw Error('Attach up to six files.');
 let bytes=0;const images=[],texts=[];
 for(const a of attachments){
  if(!a||typeof a.name!=='string'||a.name.length>200)throw Error('Invalid attachment name.');
  if(a.kind==='text'){
   if(typeof a.text!=='string'||Buffer.byteLength(a.text)>1000000)throw Error('Text files must be under 1 MB.');
   bytes+=Buffer.byteLength(a.text);texts.push({name:a.name,text:a.text});
  }else if(a.kind==='image'){
   if(typeof a.base64!=='string'||a.base64.length>1000000||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(a.base64))throw Error('Invalid image.');
   const data=Buffer.from(a.base64,'base64');bytes+=data.length;
   const png=data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
   const jpg=data[0]===255&&data[1]===216&&data[2]===255;
   const webp=data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP';
   if(!png&&!jpg&&!webp)throw Error('Use PNG, JPEG or WebP images.');images.push(a.base64);
  }else throw Error('Unsupported attachment type.');
 }
 if(bytes>6000000)throw Error('Prepared attachments must total less than 6 MB.');
 const skill=SKILLS[b.skill]||SKILLS.general;
 const context=b.useKnowledge===true?JSON.stringify(b.context??{}).slice(0,12000):'Not shared for this message.';
 return [{role:'system',content:personality(b.preferences)+personalContext(b.preferences)+' '+skill+' Use only tools explicitly supplied for this request. If no relevant tool is available, explain the missing capability briefly without claiming to have acted. Saved knowledge reference: '+context},...(Array.isArray(b.history)?b.history.filter(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-8).map(m=>({role:m.role,content:m.content.slice(0,16000)})):[]),{role:'user',content:b.message+(texts.length?'\n\nAttached reference documents (JSON):\n'+JSON.stringify(selectAttachmentExcerpts(texts,b.message)):''),...(images.length?{images}:{})}];
}

// Bound model context independently of upload size. Excerpts retain offsets for provenance.
export function selectAttachmentExcerpts(documents,query,budget=9600){
 const terms=[...new Set((query.toLowerCase().match(/[a-z0-9_]{3,}/g)||[]))];
 const allowance=Math.floor(budget/Math.max(1,documents.length));
 return documents.map(({name,text})=>{
  if(text.length<=allowance)return {name,totalCharacters:text.length,excerpted:false,text};
  const chunks=[];for(let start=0;start<text.length;start+=800){const content=text.slice(start,start+800),lower=content.toLowerCase();chunks.push({start,content,score:terms.reduce((score,t)=>score+(lower.includes(t)?1:0),0)});}
  const selected=chunks.sort((a,b)=>b.score-a.score||a.start-b.start).slice(0,Math.max(1,Math.floor(allowance/800))).sort((a,b)=>a.start-b.start);
  return {name,totalCharacters:text.length,excerpted:true,note:'Only these excerpts are available. Do not claim to have read the whole file. Ask for a narrower section if needed.',excerpts:selected.map(c=>({startCharacter:c.start,text:c.content}))};
 });
}
