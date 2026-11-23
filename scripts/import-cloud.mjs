import {isDeepStrictEqual} from 'node:util';
import {readFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validate} from './workspace-backup.mjs';
import {cloudConfig,cloudStorage} from '../src/cloud-storage.mjs';
import {cloudWorkspace} from '../src/cloud-workspace.mjs';
export async function importCloud(doc,cloud){
 const files=validate(doc);
 const isChat=p=>/^conversations\/(chat-[a-f0-9]{32}|turn-[a-f0-9]{32}-\d{16}-[a-f0-9]{32})\.json$/.test(p);
 const supported=p=>isChat(p)||p==='workspace.json'||p==='sandbox-runs.json'||/^(artifacts|paused-tasks)\/[a-f0-9]{32}\.json$/.test(p);
 if(files.some(f=>!supported(f.path)))throw Error('Backup contains unsupported files. Nothing imported. Keep the original backup and request migration support for those files.');
 // Validate every JSON before making writes.
 const values=files.map(f=>({...f,value:JSON.parse(f.bytes.toString('utf8'))}));
 if(await cloud.get('workspace'))throw Error('Cloud workspace already exists. Import refuses to overwrite it.');
 for(const f of values){
  if(f.path==='workspace.json')continue;
  if(f.path.startsWith('artifacts/')){
   // Existing artifacts are immutable. Retrying a partial import is allowed only when identical.
   try{await cloud.client.put(f.path,f.value);}catch(e){let existing;try{existing=await cloud.client.get(f.path);}catch{throw e;}if(!isDeepStrictEqual(existing,f.value))throw Error('Cloud artifact differs from backup. Import stopped.');}
   if(!isDeepStrictEqual(await cloud.client.get(f.path),f.value))throw Error('Artifact read-back mismatch.');
  }else{
   const id=isChat(f.path)?f.path.slice(14,-5):f.path==='sandbox-runs.json'?'sandbox-history':'task-'+f.path.slice(13,-5);
   const old=await cloud.get(id);if(old){if(!isDeepStrictEqual(old.body,f.value))throw Error('Cloud record differs from backup. Import stopped.');}else await cloud.create(id,f.value);
  }
 }
 const workspace=values.find(f=>f.path==='workspace.json').value;
 // Publish workspace last. Server cannot start cloud mode on a partial import.
 await cloud.create('workspace',workspace);
 if(!isDeepStrictEqual((await cloud.load()).state,workspace))throw Error('Cloud workspace read-back mismatch. Keep backup and do not start cloud mode.');
 return values.length;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))try{
 const file=process.argv[2];if(!file)throw Error('Usage: npm run cloud:import -- PATH_TO_BACKUP.json');
 if((await stat(file)).size>360*1024*1024)throw Error('Backup too large.');
 const doc=JSON.parse(await readFile(file,'utf8'));
 console.log('Imported and verified '+await importCloud(doc,cloudWorkspace(cloudStorage(cloudConfig())))+' files. Local backup unchanged. Cloud mode is not enabled automatically.');
}catch(e){console.error(e.message);process.exitCode=1;}
