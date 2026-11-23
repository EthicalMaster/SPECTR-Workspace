import {mkdir,readFile,readdir,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';

const idPattern=/^[a-f0-9]{32}$/;
const keyPattern=/^\d{16}-[a-f0-9]{32}$/;
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,32);
const stamp=n=>String(n).padStart(16,'0');
export async function conversationStore(data,cloud){
 const dir=join(data,'conversations');
 if(!cloud)await mkdir(dir,{recursive:true});
 const path=k=>join(dir,k+'.json');
 const read=async k=>{
  if(cloud)return (await cloud.get(k))?.body;
  try{return JSON.parse(await readFile(path(k),'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 };
 async function put(k,v){
  if(cloud){const old=await cloud.get(k);if(old)await cloud.update(k,v,old.version);else await cloud.create(k,v);}
  else{await writeFile(path(k)+'.tmp',JSON.stringify(v),{mode:0o600});await rename(path(k)+'.tmp',path(k));}
 }
 async function rows(prefix,before='',limit=24){
  if(cloud)return cloud.client.records('id=like.'+prefix+'*'+(before?'&id=lt.'+before:'')+'&select=id,body&order=id.desc&limit='+limit);
  const keys=(await readdir(dir)).filter(f=>f.startsWith(prefix)&&f.endsWith('.json')).map(f=>f.slice(0,-5)).filter(k=>!before||k<before).sort().reverse().slice(0,limit);
  return Promise.all(keys.map(async id=>({id,body:await read(id)})));
 }
 async function thread(id){
  if(!idPattern.test(id))throw Error('Invalid conversation.');
  const item=await read('chat-'+id);if(!item)throw Error('Conversation no longer exists.');return item;
 }
 let pending=Promise.resolve();
 function serial(fn){const result=pending.then(fn);pending=result.catch(()=>{});return result;}
 const store={
  async list(){let cursor='',out=[];for(;;){const page=await rows('chat-',cursor,100);out.push(...page.map(r=>r.body));if(page.length<100)break;cursor=page.at(-1).id;}return out.sort((a,b)=>b.created-a.created);},
  async page(id,before=''){await thread(id);if(before&&!keyPattern.test(before))throw Error('Invalid page cursor.');
   const prefix='turn-'+id+'-',page=await rows(prefix,before?prefix+before:'',25);
   const displayed=page.slice(0,24);return {older:page.length>24?displayed.at(-1).id.slice(prefix.length):'',messages:displayed.reverse().flatMap(r=>r.body)};
  },
  change(b){return serial(async()=>{
   if(b.action==='create'){const id=randomBytes(16).toString('hex'),item={id,title:String(b.title||'New chat').trim().slice(0,100)||'New chat',created:Date.now(),archived:false};await put('chat-'+id,item);return item;}
   const item=await thread(b.id),prefix='turn-'+item.id+'-';
   if(b.action==='append'){
    if(!keyPattern.test(b.key)||!Array.isArray(b.messages)||b.messages.length!==2||!b.messages.every((m,i)=>m?.role===['user','assistant'][i]&&typeof m.content==='string'))throw Error('Invalid chat turn.');
    const k=prefix+b.key,old=await read(k);if(old){if(hash(old)!==hash(b.messages))throw Error('Turn already exists with different content.');return item;}
    if(item.archived)throw Error('Restore the archived conversation before sending.');
    await put(k,b.messages);
   }else if(b.action==='archive'){item.archived=b.archived===true;await put('chat-'+item.id,item);}
   else if(b.action==='delete'){for(;;){const page=await rows(prefix,'',100);for(const r of page){if(cloud)await cloud.client.records('id=eq.'+r.id,'DELETE');else await unlink(path(r.id));}if(page.length<100)break;}
    if(cloud)await cloud.client.records('id=eq.chat-'+item.id,'DELETE');else await unlink(path('chat-'+item.id));
   }else throw Error('Unknown conversation action.');
   return item;
  });},
  async migrate(messages){if(!messages.length)return;const id=hash(messages),key='chat-'+id;
   for(let i=0;i<messages.length;i+=24){const chunk=messages.slice(i,i+24),k='turn-'+id+'-'+stamp(i)+'-'+hash(chunk);if(!await read(k))await put(k,chunk);}
   if(!await read(key))await put(key,{id,title:'Previous chats',created:Date.now(),archived:false});
  }
 };return store;
}
