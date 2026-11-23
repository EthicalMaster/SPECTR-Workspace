import test from 'node:test';import assert from 'node:assert/strict';
import {cloudConfig,cloudStorage} from '../src/cloud-storage.mjs';
import {checkCloud} from '../scripts/check-cloud-storage.mjs';
const config={url:'https://example.supabase.co',key:'sb_publishable_test',email:'test@example.test',password:'private-password',userId:'11111111-1111-4111-8111-111111111111',bucket:'spectr-private'};
test('cloud preflight verifies CRUD/private access and removes only its probe',async()=>{
 let doc,removed=false,logins=0;const client=cloudStorage(config,{fetcher:async(url,o)=>{
  assert.equal(o.redirect,'error');
  if(url.includes('/auth/')){logins++;return Response.json({user:{id:config.userId},access_token:'private-token',expires_in:3600});}
  assert.ok(url.includes('/spectr-private'));
  if(o.method==='DELETE'){assert.match(JSON.parse(o.body).prefixes[0],/^checks\//);removed=true;return Response.json([]);}
  if(o.method==='GET'){if(!o.headers.Authorization)return new Response('',{status:403});return Response.json(doc);}
  doc=JSON.parse(o.body);return Response.json({});
 }});assert.match(await checkCloud(client),/^PASS/);assert.equal(removed,true);assert.equal(logins,1);
});
test('cloud identity mismatch and network errors do not leak credentials or perform storage writes',async()=>{
 let calls=0;const client=cloudStorage(config,{fetcher:async()=>{calls++;return Response.json({user:{id:'wrong'},access_token:'secret'});}});
 await assert.rejects(checkCloud(client),/identity mismatch/);assert.equal(calls,1);
 await assert.rejects(cloudStorage(config,{fetcher:async()=>{throw Error(config.password);}}).authenticate(),e=>!e.message.includes(config.password));
});
test('cloud preflight cleans up on unsafe anonymous access and rejects arbitrary file paths',async()=>{
 let cleaned=false;await assert.rejects(checkCloud({authenticate:async()=>{},put:async()=>{},get:async()=>({probe:'wrong'}),remove:async()=>{cleaned=true;}}),/read-back/);assert.equal(cleaned,true);
 await assert.rejects(cloudStorage(config).get('../workspace.json'),/Invalid cloud object path/);
 assert.throws(()=>cloudConfig({SPECTR_SUPABASE_URL:config.url,SPECTR_SUPABASE_PUBLISHABLE_KEY:'sb_secret_no'}),/publishable/);
});
test('transient sign-in failures recover without replaying a failed workspace write',async()=>{
 let calls=0;
 const reset=()=>Object.assign(new TypeError('fetch failed'),{cause:{code:'ECONNRESET'}});
 const client=cloudStorage(config,{wait:async()=>{},fetcher:async()=>{
  if(++calls===2)return Response.json({user:{id:config.userId},access_token:'token'});
  throw reset();
 }});
 await client.authenticate();
 await assert.rejects(client.records('','PATCH',{}),/ECONNRESET/);
 assert.equal(calls,3);
});
