import {taskPreview} from './research-progress.mjs';
import {mkdir,readFile,writeFile,readdir,unlink,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
export async function checkpointStore(directory){
 await mkdir(directory,{recursive:true});
 const file=id=>{if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid saved task.');return resolve(directory,id+'.json');};
 return {
  async save(value){
   const files=(await readdir(directory)).filter(x=>/^[a-f0-9]{32}\.json$/.test(x));
   for(const name of files){try{const r=JSON.parse(await readFile(resolve(directory,name),'utf8'));if(Date.now()-r.createdAt>7*86400000)await unlink(resolve(directory,name));}catch{}}
   if((await readdir(directory)).filter(x=>x.endsWith('.json')).length>=30)throw Error('Saved task storage is full. Resume or discard older tasks first.');
   const id=randomBytes(16).toString('hex');await writeFile(file(id),JSON.stringify({...value,createdAt:Date.now()}),{flag:'wx',mode:0o600});return id;
  },
  async read(id){
   const value=JSON.parse(await readFile(file(id),'utf8'));
   if(Date.now()-value.createdAt>7*86400000)throw Error('Saved task expired.');
   return value;
  },
  async replace(id,value){
   const path=file(id),tmp=path+'.'+randomBytes(8).toString('hex')+'.tmp';
   try{await writeFile(tmp,JSON.stringify({...value,createdAt:Date.now()}),{flag:'wx',mode:0o600});await rename(tmp,path);}
   finally{await unlink(tmp).catch(()=>{});}
   return id;
  },
  async take(id,validate=()=>{}){
   const path=file(id),claimed=path+'.running';
   let preview;try{preview=JSON.parse(await readFile(path,'utf8'));}catch{throw Error('Saved task is unavailable or already resumed.');}validate(preview);
   try{await rename(path,claimed);}catch{throw Error('Saved task is unavailable or already resumed.');}
   try{const value=JSON.parse(await readFile(claimed,'utf8'));if(Date.now()-value.createdAt>7*86400000)throw Error('Saved task expired. Start a new request.');return value;}finally{await unlink(claimed).catch(()=>{});}
  },
  async discard(id){await unlink(file(id)).catch(e=>{if(e.code!=='ENOENT')throw e;});},
  async list(){const result=[];for(const name of await readdir(directory)){if(!/^[a-f0-9]{32}\.json$/.test(name))continue;try{const r=JSON.parse(await readFile(resolve(directory,name),'utf8'));if(Date.now()-r.createdAt<=7*86400000)result.push(taskPreview(name.slice(0,-5),r));}catch{}}return result.sort((a,b)=>b.createdAt-a.createdAt);}
 };
}
