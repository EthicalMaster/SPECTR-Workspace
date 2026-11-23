const week=7*86400000;
export function validReview(r){
 return r===undefined||!!r&&Number.isSafeInteger(r.reviewedAt)&&r.reviewedAt>=0&&Array.isArray(r.seen)&&r.seen.length<=12000&&r.seen.every(k=>typeof k==='string'&&k.length<=1000);
}
export function reviewItems(state){
 const seen=new Set(state.profileReview?.seen||[]),items=[];
 for(const p of state.creations||[])if(p.status==='complete'){
  items.push({key:JSON.stringify(['project',p.id,p.title]),source:p.title,detail:'Project marked complete',text:'Completed '+p.title+'.',url:p.repository||p.url||''});
 }
 for(const t of state.learningTopics||[]){
  const count=t.lessons?.length;
  if(count&&t.lessons.every(l=>l.done))items.push({key:JSON.stringify(['topic',t.id,t.title,count]),source:t.title,detail:count+' lessons marked complete',text:'Completed '+count+' lessons in '+t.title+'.',url:''});
 }
 return items.filter(i=>!seen.has(i.key));
}
export function reviewDue(state,now=Date.now()){
 return (!state.profileReview?.reviewedAt||now-state.profileReview.reviewedAt>=week)&&reviewItems(state).length>0;
}
export function applyReview(state,b,id,now=Date.now()){
 const next=structuredClone(state),items=reviewItems(next),item=items.find(x=>x.key===b.key);
 const r=next.profileReview??={reviewedAt:0,seen:[]};
 if(b.action==='later'){r.reviewedAt=now;return next;}
 if(!item||!['approve','dismiss'].includes(b.action))throw Error('This suggestion changed. Reopen the review.');
 if(b.action==='approve'){
  if(typeof b.text!=='string'||!b.text.trim()||b.text.length>2000)throw Error('Enter a fact of up to 2,000 characters.');
  next.resources.push({id,title:'Profile · '+item.source,type:'Note',notes:b.text.trim(),url:item.url});
 }
 r.seen.push(item.key);if(items.length===1)r.reviewedAt=now;
 return next;
}
