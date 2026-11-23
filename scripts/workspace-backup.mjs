import {mkdir,readdir,lstat,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {resolve,join,dirname,relative,isAbsolute} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validState} from '../src/state.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const safe=p=>typeof p==='string'&&p.length>0&&!isAbsolute(p)&&!p.includes('\\')&&!p.includes(':')&&p.split('/').every(x=>x&&x!=='.'&&x!=='..');
export async function backup(source,destination){
 source=resolve(source);destination=resolve(destination);
 if((await lstat(source)).isSymbolicLink())throw Error('Backup source must not be a symlink.');
 const rel=relative(source,destination);if(!rel.startsWith('..')&&!isAbsolute(rel))throw Error('Backup must be outside the data directory.');
 const entries=[];let total=0;
 async function walk(dir,prefix=''){for(const item of await readdir(dir,{withFileTypes:true})){
 const path=join(dir,item.name),name=prefix+item.name,stat=await lstat(path);
 if(stat.isSymbolicLink())throw Error('Symlinks are not supported.');
 if(stat.isDirectory()){await walk(path,name+'/');continue;}
 if(!stat.isFile()||name.endsWith('.tmp'))throw Error('Stop SPECTR and resolve temporary or special files before backup.');
 if(!safe(name)||entries.length>=10000||(total+=stat.size)>256*1024*1024)throw Error('Backup exceeds supported safe size or contains an invalid path.');
 const bytes=await readFile(path);entries.push({path:name,sha256:hash(bytes),base64:bytes.toString('base64')});
 }}
 await walk(source);validate({format:'spectr-backup-1',entries});
 await writeFile(destination,JSON.stringify({format:'spectr-backup-1',created:new Date().toISOString(),entries}),{flag:'wx',mode:0o600});return entries.length;
}
export function validate(doc){
 if(doc?.format!=='spectr-backup-1'||!Array.isArray(doc.entries)||doc.entries.length>10000)throw Error('Invalid backup format.');
 const names=new Set();let total=0;const files=doc.entries.map(e=>{
 if(!e||!safe(e.path)||names.has(e.path.toLowerCase())||typeof e.base64!=='string')throw Error('Invalid or duplicate backup path.');names.add(e.path.toLowerCase());
 const bytes=Buffer.from(e.base64,'base64');if(bytes.toString('base64')!==e.base64||hash(bytes)!==e.sha256||(total+=bytes.length)>256*1024*1024)throw Error('Backup integrity check failed.');return {path:e.path,bytes};
 });
 const workspace=files.find(f=>f.path==='workspace.json');if(!workspace||!validState(JSON.parse(workspace.bytes.toString('utf8'))))throw Error('Backup has no valid workspace.');return files;
}
export async function restore(source,destination){
 if((await lstat(source)).size>360*1024*1024)throw Error('Backup too large.');const raw=await readFile(source);if(raw.length>360*1024*1024)throw Error('Backup too large.');const files=validate(JSON.parse(raw));destination=resolve(destination);
 // Destination must be new: existing data is never overwritten.
 try{await lstat(destination);throw Error('Restore destination already exists. Choose a new directory.');}catch(e){if(e.code!=='ENOENT')throw e;}
 const staging=destination+'.restore-'+randomUUID();await mkdir(staging,{recursive:false,mode:0o700});
 try{for(const f of files){const p=join(staging,f.path);await mkdir(dirname(p),{recursive:true,mode:0o700});await writeFile(p,f.bytes,{flag:'wx',mode:0o600});}await rename(staging,destination);}catch(e){await rm(staging,{recursive:true,force:true});throw e;}return files.length;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [mode,source,dest]=process.argv.slice(2);
 if(!['backup','restore'].includes(mode)||!source||!dest){console.error('Stop SPECTR first. Usage: node scripts/workspace-backup.mjs backup|restore SOURCE DESTINATION');process.exitCode=1;}
 else try{console.log(`${mode}: ${await (mode==='backup'?backup:restore)(source,dest)} files verified. Keep backups private; they contain personal data.`);}catch(e){console.error(e.message);process.exitCode=1;}
}
