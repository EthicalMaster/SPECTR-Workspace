import {taskPreview} from './research-progress.mjs';
import {randomBytes} from 'node:crypto';
import {validState} from './state.mjs';
const conflict=()=>Object.assign(Error('Cloud workspace changed. Reload before saving.'),{status:409});
const idCheck=id=>{if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid saved task.');return 'task-'+id;};
export function cloudWorkspace(client){
 const get=async id=>(await client.records('id=eq.'+id+'&select=*'))[0];
 const create=async(id,body)=>{const rows=await client.records('','POST',{id,version:0,body});if(rows.length!==1)throw Error('Cloud insert was not confirmed.');return rows[0];};
 const update=async(id,body,version)=>{if(!Number.isSafeInteger(version)||version<0||version>=2147483647)throw Error('Invalid cloud revision.');const rows=await client.records('id=eq.'+id+'&version=eq.'+version,'PATCH',{body,version:version+1});if(rows.length!==1)throw conflict();return rows[0];};
 const remove=async(id,version)=>(await client.records('id=eq.'+id+(version===undefined?'':'&version=eq.'+version),'DELETE'));
 return {
  client,get,create,update,
  async load(){const r=await get('workspace');if(!r)throw Error('Cloud workspace is empty. Run cloud:import before starting in cloud mode.');if(!validState(r.body))throw Error('Cloud workspace is invalid; startup stopped.');return {state:r.body,revision:r.version};},
  async save(state,revision){if(!validState(state))throw Error('Invalid workspace.');return (await update('workspace',state,revision)).version;},
  checkpoints:{
   async save(value){const rows=await client.records('id=like.task-*&select=*');for(const row of rows)if(Date.now()-row.body.createdAt>7*86400000)await remove(row.id,row.version);if(rows.filter(r=>Date.now()-r.body.createdAt<=7*86400000).length>=30)throw Error('Saved task storage is full.');const id=randomBytes(16).toString('hex');await create(idCheck(id),{...value,createdAt:Date.now()});return id;},
   async list(){return (await client.records('id=like.task-*&select=*')).filter(r=>Date.now()-r.body.createdAt<=7*86400000).map(r=>taskPreview(r.id.slice(5),r.body)).sort((a,b)=>b.createdAt-a.createdAt);},
   async read(id){const r=await get(idCheck(id));if(!r||Date.now()-r.body.createdAt>7*86400000)throw Error('Saved task is unavailable or expired.');return r.body;},
   async replace(id,value){const key=idCheck(id),r=await get(key);if(!r)throw Error('Saved task unavailable.');await update(key,{...value,createdAt:Date.now()},r.version);return id;},
   async take(id,validate=()=>{}){const key=idCheck(id),r=await get(key);if(!r)throw Error('Saved task is unavailable or already resumed.');validate(r.body);if(Date.now()-r.body.createdAt>7*86400000)throw Error('Saved task expired.');const rows=await remove(key,r.version);if(rows.length!==1)throw Error('Saved task is already resumed.');return rows[0].body;},
   async discard(id){await remove(idCheck(id));}
  },
  async loadHistory(){return (await get('sandbox-history'))?.body||[];},
  async saveHistory(body){const r=await get('sandbox-history');if(r)await update('sandbox-history',body,r.version);else await create('sandbox-history',body);}
 };
}
