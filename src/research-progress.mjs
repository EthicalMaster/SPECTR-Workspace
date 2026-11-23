export function taskPreview(id,record){
 const sources=new Map();
 function add(item,read){
  try{
   const u=new URL(item.url);
   if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return;
   if(sources.has(u.href)&&!read)return;
   sources.set(u.href,{url:u.href,title:String(item.title||u.hostname).slice(0,200),excerpt:String(read?item.text:item.snippet||'').slice(0,320),read});
  }catch{}
 }
 for(const [key,value] of record.progress?.completed||[]){
  if(key.startsWith('search_web:'))for(const row of value?.records||[])add(row,false);
  if(key.startsWith('read_web:')&&value?.url)add(value,true);
 }
 return {id,title:record.title,createdAt:record.createdAt,reason:record.progress?.reason||'Resume from the last saved step.',sources:[...sources.values()].slice(0,12)};
}
