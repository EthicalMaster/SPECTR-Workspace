import {hashPassword} from '../src/owner-auth.mjs';
import http from 'node:http';
import {readFile,writeFile,link,unlink,readdir,mkdir} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
import {providerConfig,providerTurn} from '../src/providers.mjs';
import {cloudConfig,cloudStorage} from '../src/cloud-storage.mjs';
import {cloudWorkspace} from '../src/cloud-workspace.mjs';
import {checkCloud} from './check-cloud-storage.mjs';
import {migrateState} from '../src/migrations.mjs';
import {initialState} from '../src/state.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const envFile=resolve(root,'.env'),data=resolve(root,process.env.DATA_DIR||'data');
const entries=async dir=>readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
const configured=(await entries(root)).includes('.env')||process.env.SPECTR_PASSWORD_HASH||process.env.SPECTR_PASSWORD||process.env.SPECTR_STORAGE||(await entries(data)).length;
if(configured||process.env.NODE_ENV==='production'||process.env.RENDER==='true'){
 await import('../server.mjs');
}else{
 const code=randomBytes(18).toString('base64url');
 let busy=false,created=false;
 const port=Number(process.env.PORT||3000),origin='http://127.0.0.1:'+port;
 const setup=http.createServer(async(req,res)=>{
  const reply=(status,msg)=>{res.setHeader('Connection','close');res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});res.end(msg);};
  if(req.headers.host!==new URL(origin).host)return reply(403,'Open the exact local address printed in the terminal.');
  if(req.method==='GET'&&req.url==='/setup-guide'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
   return res.end(await readFile(new URL('../setup/Getting-started.html',import.meta.url)));
  }
  if(req.method==='GET'&&req.url==='/'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});
   return res.end(await readFile(new URL('../setup/owner.html',import.meta.url)));
  }
  if(req.url!=='/claim'||req.method!=='POST')return reply(404,'Unknown setup route.');
  if(req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return reply(403,'Use the local setup form.');
  if(busy||created)return reply(409,'Setup is already in progress.');
  busy=true;
  try{
   let raw='';for await(const part of req){raw+=part;if(raw.length>16000)throw Error('Setup form too large.');}
   const b=JSON.parse(raw);
   if(b.code!==code)return reply(403,'Check the setup code in your terminal.');
   if(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,31}$/u.test(b.name||''))throw Error('Choose a workspace name of 1–32 letters, numbers, spaces, underscores or hyphens.');
   if(typeof b.password!=='string'||b.password.length<16||Buffer.byteLength(b.password)>8192)throw Error('Use a password of at least 16 characters.');
   const env={WORKSPACE_NAME:b.name.trim(),SPECTR_WIZARD:'1',SPECTR_PASSWORD_HASH:await hashPassword(b.password),SPECTR_STORAGE:b.storage,AI_PROVIDER:'ollama',AI_TOOLS:'0'};
   if(!['local','supabase'].includes(b.storage)||!['skip','groq','cloudflare','ollama'].includes(b.provider))throw Error('Choose one of the listed options.');
   if(b.provider==='ollama'){env.AI_MODEL=b.model?.trim();if(!env.AI_MODEL)throw Error('Enter the installed Ollama model name.');}
   if(['groq','cloudflare'].includes(b.provider)){
    env.AI_DIRECT_PROVIDERS='1';env.AI_TOOLS='1';
    if(!b.key?.trim())throw Error('Enter your provider credential.');
    if(b.provider==='groq')env.AI_DIRECT_GROQ_KEY=b.key.trim();
    else{env.AI_DIRECT_CF_TOKEN=b.key.trim();env.AI_DIRECT_CF_ACCOUNT_ID=b.account;}
   }
   if(b.storage==='supabase')Object.assign(env,{SPECTR_SUPABASE_URL:b.url,SPECTR_SUPABASE_PUBLISHABLE_KEY:b.publishable,SPECTR_SUPABASE_EMAIL:b.email,SPECTR_SUPABASE_PASSWORD:b.dbpass,SPECTR_SUPABASE_USER_ID:b.uid,SPECTR_SUPABASE_BUCKET:'spectr-private'});
   const lines=Object.entries(env).map(([k,v])=>{
    if(typeof v!=='string'||/[\r\n\0]/.test(v))throw Error('Settings must be single-line values.');
    const q=['"',"'","`"].find(c=>!v.includes(c));if(!q)throw Error('Use a value without all three quote styles.');
    return k+'='+q+v+q;
   }).join('\n')+'\n';
   if(Object.entries(env).some(([k,v])=>parseEnv(lines)[k]!==v))throw Error('A setting could not be stored exactly. Check its formatting.');
   if(b.provider!=='skip'){
    const c=providerConfig(env),withTools=c.tools;
    const tools=withTools?[{type:'function',function:{name:'check_connection',description:'Confirm connection',parameters:{type:'object',properties:{},required:[]}}}]:[];
    let ok=false;
    for await(const e of providerTurn({...c,alternatives:[],maxTokens:256},[{role:'user',content:withTools?'Call check_connection now.':'Reply OK.'}],tools,AbortSignal.timeout(45000),fetch,{budget:{remaining:0}})){
     if(withTools?e.type==='turn'&&e.calls?.some(t=>t.function.name==='check_connection'):e.type==='text'&&e.delta.trim())ok=true;
    }
    if(!ok)throw Error('The provider did not complete the requested connection check.');
   }
   if(b.storage==='supabase'){
    const store=cloudWorkspace(cloudStorage(cloudConfig(env)));
    await checkCloud(store.client);
    if(await store.get('workspace'))throw Error('This cloud account already contains a workspace. Choose an empty account for first-run setup.');
    await store.create('workspace',migrateState(initialState()));
   }else{
    await mkdir(data,{recursive:true});const probe=resolve(data,'.check-'+randomBytes(8).toString('hex'));
    await writeFile(probe,code,{flag:'wx',mode:0o600});try{if(await readFile(probe,'utf8')!==code)throw Error('Storage read-back failed.');}finally{await unlink(probe);}
   }
   const tmp=envFile+'.setup-'+randomBytes(8).toString('hex');
   await writeFile(tmp,lines,{flag:'wx',mode:0o600});
   try{await link(tmp,envFile);}finally{await unlink(tmp);}
   created=true;Object.assign(process.env,env);reply(200,'Workspace ready.');setup.close(async()=>{await import('../server.mjs');});setup.closeIdleConnections();
  }catch(e){reply(400,e.message);}finally{busy=false;}
 });
 setup.listen(port,'127.0.0.1',async()=>{
  console.log('First-run setup: '+origin+'\nOne-time setup code: '+code);
  if(process.argv.includes('--terminal')&&process.stdin.isTTY){
   try{await (await import('./setup-prompts.mjs')).promptOwner(origin,code);}
   catch(e){console.error(e.message+' Open the local setup page to retry.');}
  }
 });
}
