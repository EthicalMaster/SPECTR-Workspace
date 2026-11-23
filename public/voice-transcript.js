// Prefer a known name only when the rest of the recognized sentence agrees.
export function chooseTranscript(result,names){
 const first=result[0].transcript.trim();
 if(!result.isFinal||result.length<2)return first;
 const tokens=text=>text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 const original=tokens(first);
 for(const alternative of Array.from(result).slice(1,4)){
  if(result[0].confidence-alternative.confidence>0.15)continue;
  const candidate=tokens(alternative.transcript);
  if(!candidate.length||candidate.length!==original.length)continue;
  for(const name of names){
   const term=tokens(name);
   if(!term.length)continue;
   for(let i=0;i<=candidate.length-term.length;i++){
    if(!term.every((word,j)=>candidate[i+j]===word))continue;
    if(term.every((word,j)=>original[i+j]===word))continue;
    if(!original.every((word,j)=>j>=i&&j<i+term.length||candidate[j]===word))continue;
    // Preserve the original interpretation when both names exist.
    const prior=original.slice(i,i+term.length).join(' ');
    if(names.some(other=>tokens(other).join(' ')===prior))continue;
    return alternative.transcript.trim();
   }
  }
 }
 return first;
}
