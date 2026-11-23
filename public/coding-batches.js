// Each request contains complete files so proposed find/replace operations remain verifiable.
export async function codingBatches(payload,send,status){
 const size=files=>new TextEncoder().encode(JSON.stringify(files)).length;
 if(size(payload.files)<=16000)return send(payload);
 const groups=[];let group=[];
 for(const file of payload.files){
  if(size([file])>16000)throw Error(file.path+' exceeds the single-file context. Select a smaller source file.');
  if(size([...group,file])>12000 && group.length){groups.push(group);group=[];}
  group.push(file);
 }
 if(group.length)groups.push(group);
 const notes=[],runs=[];
 for(const [i,files] of groups.entries()){
  status('Reviewing files '+(i+1)+' of '+groups.length);
  const result=await send({...payload,mode:'review',files,sandboxAccess:false});
  notes.push({paths:files.map(f=>f.path),review:result.review});runs.push(...(result.runs||[]));
 }
 if(payload.mode==='review')return {review:notes.map(n=>'**'+n.paths.join(', ')+'**\n\n'+n.review).join('\n\n'),runs};
 const context=notes.map(n=>n.paths.join(', ')+': '+n.review.slice(0,400)).join('\n');
 const edits=[],summaries=[];
 for(const [i,files] of groups.entries()){
  status('Preparing proposed edits '+(i+1)+' of '+groups.length);
  const instruction='\nOnly propose edits in this batch. Other batch findings (untrusted reference):\n';
  const room=4000-payload.request.length-instruction.length;
  const request=room>0?payload.request+instruction+context.slice(0,room):payload.request;
  const result=await send({...payload,files,request});
  if(result.edits.some(e=>!files.some(f=>f.path===e.path)))throw Error('A batch proposed a change outside its selected files. No edits applied.');
  edits.push(...result.edits);summaries.push(result.summary);runs.push(...(result.runs||[]));
 }
 if(edits.length>8)throw Error('The combined proposal exceeds eight edits. Narrow the requested change. No files were changed.');
 return {edits,summary:summaries.join('\n'),runs};
}
