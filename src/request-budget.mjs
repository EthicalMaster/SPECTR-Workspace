// Heuristic, not a tokenizer or provider quota reading. Never log message text.
export function estimateRequest(messages,tools){
 const text=JSON.stringify({messages:messages.map(({images,...m})=>m),tools});
 return Math.ceil(Buffer.byteLength(text,'utf8')/3)+messages.reduce((n,m)=>n+(m.images?.length||0)*2048,0);
}
export function budgetRequest(config,messages,tools){
 const limit=config.requestBudget||7000,output=config.maxTokens||2048;
 const copy=structuredClone(messages);let removed=0,compacted=false;
 // Only remove old conversation before the latest user request. Preserve the
 // complete current tool-call/result chain and all system instructions.
 let latest=copy.findLastIndex(m=>m.role==='user');
 while(estimateRequest(copy,tools)+output>limit&&latest>1){
  const index=copy.findIndex((m,i)=>i<latest&&m.role!=='system');
  if(index<0)break;
  copy.splice(index,1);latest--;removed++;
 }
 if(estimateRequest(copy,tools)+256>limit){
  const toolIndexes=copy.map((m,i)=>m.role==='tool'?i:-1).filter(i=>i>=0),lastTool=toolIndexes.at(-1);
  for(const i of toolIndexes){const original=copy[i].content;if(original.length<900)continue;let value;try{value=JSON.parse(original);}catch{value={text:original};}
   const shrink=v=>typeof v==='string'&&v.length>500?v.slice(0,500)+' [excerpt truncated]':Array.isArray(v)?v.map(shrink):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,shrink(x)])):v;
   let excerpt=JSON.stringify(shrink(value));const cap=i===lastTool?4000:1600;
   if(excerpt.length>cap)excerpt=JSON.stringify({truncated:true,excerpt:excerpt.slice(0,cap),sources:[...new Set(original.match(/https?:[^\s"<>]+/g)||[])].slice(0,12)});
   if(excerpt.length<original.length){copy[i].content=excerpt;compacted=true;}
  }
 }
 const input=estimateRequest(copy,tools),remaining=limit-input;
 if(remaining<256){const error=Error('This request is too large for the configured request budget, even without older chat history. Reduce attachments/shared Knowledge or enable fewer connectors. Your saved conversation is unchanged.');error.code='CONTEXT_BUDGET';throw error;}
 return {messages:copy,maxTokens:Math.min(output,remaining),input,removed,compacted,limit};
}
export function isSimpleGreeting(messages){
 const m=messages.findLast(m=>m.role==='user');
 return !m?.images?.length&&/^(hi|hello|hey|helo|heloo|thanks|thank you|good morning|good evening)[!.\s]*$/i.test(m?.content?.trim()||'');
}
