// Use the first substantive line of the response, keeping the chat picker compact.
export function chatTitle(answer){
 const lines=answer.split(/\r?\n/);
 let fenced=false;
 for(let line of lines){
  if(/^\s*(?:```|~~~)/.test(line)){fenced=!fenced;continue;}
  if(fenced)continue;
  line=line.replace(/^\s*(?:#{1,6}\s+|[-*>]+\s+|\d+[.)]\s+)/,'')
   .replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\*\*|__|`/g,'').trim()
   .replace(/^(?:sure|certainly|of course|absolutely)[!,. :—–-]+/i,'').trim();
  if(!line||/^(?:sure|certainly|of course|absolutely)[!.]?$/i.test(line))continue;
  const sentence=line.split(/(?<=[.?!])\s+/u)[0];
  const chars=Array.from(sentence);
  if(chars.length<=72)return sentence;
  const prefix=chars.slice(0,71).join('');
  const space=prefix.lastIndexOf(' ');
  return (space>40?prefix.slice(0,space):prefix)+'…';
 }
 return 'Assistant reply';
}
