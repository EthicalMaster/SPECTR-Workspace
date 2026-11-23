// Project a smaller model input. The checkpoint always retains the original messages.
export function focusedRequest(messages, tools) {
 const latest=messages.findLastIndex(m=>m.role==='user');
 if(latest<0)return {messages,tools};
 const system=messages[0].content, request=messages[latest];
 const studio=system.startsWith('You are the Career Studio')||system.startsWith('You are SPECTR Coding Studio');
 let content=request.content, selected=tools;
 if(studio){
  const data=JSON.parse(content);
  if(data.resume){
   const field=system.match(/exactly the key "([^"]+)"/)?.[1];
   if(field && Object.hasOwn(data.resume,field))content=JSON.stringify({...data,resume:{[field]:data.resume[field]}});
  }else if(data.files){
   const named=data.files.filter(f=>data.request.split(/[\s,`'"]+/).includes(f.path));
   if(named.length)content=JSON.stringify({...data,files:named,omittedPaths:data.files.filter(f=>!named.includes(f)).map(f=>f.path)});
  }
 }else if(typeof content==='string' && /\b(project|directory|notebook|workspace)\b/i.test(content) && /\b(add|edit|update|delete|create|change|remove|undo)\b/i.test(content)){
  const management=tools.filter(t=>['manage_workspace','search_workspace','propose_creation'].includes(t.function.name));
  if(management.length)selected=management;
 }
 const marker='Saved knowledge reference: ', start=system.indexOf(marker);
 const mapping=system.lastIndexOf(' Workspace mapping:');
 let instructions=system;
 if(start>=0 && mapping>start+marker.length+1000){
  instructions=system.slice(0,start+marker.length+1000)+' [reference excerpt only]'+system.slice(mapping);
 }
 if(studio && mapping>=0)instructions=system.slice(0,mapping);
 return {messages:[{...messages[0],content:instructions},{...request,content},...messages.slice(latest+1)],tools:selected};
}
