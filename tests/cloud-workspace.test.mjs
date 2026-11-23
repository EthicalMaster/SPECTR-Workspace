import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {cloudWorkspace} from '../src/cloud-workspace.mjs';import {initialState} from '../src/state.mjs';import {importCloud} from '../scripts/import-cloud.mjs';
const reorder=v=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reorder(x)])):v;
function fixture(){const rows=new Map(),objects=new Map();return {rows,objects,client:{
 async records(q='',method='GET',body){const p=new URLSearchParams(q),filter=p.get('id'),id=filter?.slice(3);const found=[...rows.values()].filter(r=>!filter||(filter.startsWith('like.')?r.id.startsWith('task-'):r.id===id)).filter(r=>!p.has('version')||r.version===Number(p.get('version').slice(3)));
 if(method==='POST'){if(rows.has(body.id))throw Error('duplicate');rows.set(body.id,reorder(structuredClone(body)));return [structuredClone(body)];}
 if(method==='PATCH'){for(const r of found)Object.assign(r,structuredClone(body));}
 if(method==='DELETE'){for(const r of found)rows.delete(r.id);}
 return structuredClone(found);
 },async put(path,value){if(objects.has(path))throw Error('duplicate');objects.set(path,structuredClone(value));},async get(path){if(!objects.has(path))throw Error('missing');return structuredClone(objects.get(path));}}};}
const archive=items=>({format:'spectr-backup-1',entries:Object.entries(items).map(([path,v])=>{const bytes=Buffer.from(JSON.stringify(v));return {path,base64:bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')};})});
test('cloud data survives new store, stale writes lose, and task claims execute once',async()=>{
 const f=fixture(),c=cloudWorkspace(f.client);await assert.rejects(c.load(),/empty/);await c.create('workspace',initialState());
 const a=await c.load(),b=await cloudWorkspace(f.client).load();a.state.preferences.name='Cloud proof';assert.equal(await c.save(a.state,a.revision),1);await assert.rejects(c.save(b.state,b.revision),e=>e.status===409);assert.equal((await cloudWorkspace(f.client).load()).state.preferences.name,'Cloud proof');
 const id=await c.checkpoints.save({title:'Resume',permissions:{webAccess:true}});await assert.rejects(c.checkpoints.take(id,()=>{throw Error('permission');}),/permission/);assert.equal((await c.checkpoints.list()).length,1);
 const results=await Promise.allSettled([c.checkpoints.take(id),c.checkpoints.take(id)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
});
test('migration verifies files, publishes workspace last and never replaces an existing workspace',async()=>{
 const f=fixture(),c=cloudWorkspace(f.client),id='a'.repeat(32),doc=archive({'workspace.json':initialState(),['artifacts/'+id+'.json']:{filename:'proof.txt',content:'proof'},['paused-tasks/'+id+'.json']:{title:'saved',createdAt:Date.now()},'sandbox-runs.json':[]}),original=JSON.stringify(doc);
 assert.equal(await importCloud(doc,c),4);assert.equal((await c.checkpoints.list()).length,1);assert.equal(f.objects.size,1);assert.equal(JSON.stringify(doc),original);await assert.rejects(importCloud(doc,c),/already exists/);
});
test('cloud failure cannot create local fallback or publish incomplete migration',async()=>{
 const f=fixture(),c=cloudWorkspace(f.client);f.client.put=async()=>{throw Error('offline');};await assert.rejects(importCloud(archive({'workspace.json':initialState(),['artifacts/'+'a'.repeat(32)+'.json']:{content:'x'}}),c),/offline/);assert.equal(f.rows.has('workspace'),false);
 await assert.rejects(importCloud(archive({'workspace.json':initialState(),'other.json':{}}),c),/unsupported/);assert.equal(f.rows.size,0);
});
