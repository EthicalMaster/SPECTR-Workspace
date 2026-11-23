import {randomUUID} from 'node:crypto';
import {cloudConfig,cloudStorage} from '../src/cloud-storage.mjs';
export async function checkCloud(client){
 const name='checks/'+randomUUID()+'.json';let created=false,primary;
 try{
  await client.authenticate();
  await client.put(name,{probe:name,stage:1});created=true;
  if((await client.get(name)).probe!==name)throw Error('Cloud read-back did not match the uploaded check.');
  if(!await client.anonymousDenied(name))throw Error('Private storage check failed: check file was accessible without signing in.');
  await client.put(name,{probe:name,stage:2},true);
  if((await client.get(name)).stage!==2)throw Error('Cloud update verification failed.');
 }catch(e){primary=e;}
 finally{if(created)try{await client.remove(name);}catch{throw Error((primary?primary.message+' ':'')+'Temporary check cleanup failed. Remove only '+name+' from spectr-private.');}}
 if(primary)throw primary;
 return 'PASS: dedicated identity, upload, read, update, anonymous access denial and cleanup. No workspace data migrated.';
}
if(process.argv[1]?.endsWith('check-cloud-storage.mjs'))try{console.log(await checkCloud(cloudStorage(cloudConfig())));}catch(e){console.error(e.message);process.exitCode=1;}
