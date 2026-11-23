import {applyReview} from './public/profile-review.js';
import {validExercises} from './public/sandbox-cases.js';
import {liveTerminal} from './src/live-terminal.mjs';
import {validPasswordHash,hashPassword,matchesPassword} from './src/owner-auth.mjs';
import {conversationStore} from './src/conversations.mjs';
import {searchConfig} from './src/research-tools.mjs';
import {cloudConfig,cloudStorage} from './src/cloud-storage.mjs';
import {cloudWorkspace} from './src/cloud-workspace.mjs';
import {releaseInfo} from './src/release-info.mjs';
import {validateDeployment,securityHeaders,safeOrigin} from './src/release-security.mjs';
import {checkpointStore} from './src/task-checkpoints.mjs';
import {extractDocument} from './src/document-reader.mjs';
import {createSandbox} from './src/sandbox.mjs';
import {importZip} from './src/code-import.mjs';
import {codingConfig,codingMessages,codingResult} from './src/coding.mjs';
import {validFiles} from './public/code-model.js';
import {careerMessages,careerResult} from './src/career.mjs';
import {validResume,validNamedDraft,emptyResume} from './public/resume-model.js';
import {resumeDocx} from './src/resume-docx.mjs';
import {workspaceAction} from './src/workspace-actions.mjs';
import {applyResearch} from './src/explore-tools.mjs';
import {routeModel} from './src/personality.mjs';
import {speechConfig,generateSpeech} from './src/speech.mjs';
import {providerConfig,publicProvider,providerTurn} from './src/providers.mjs';
import {runAgent} from './src/agent.mjs';
import {migrateState} from './src/migrations.mjs';
import http from 'node:http';
import {chatMessages} from './src/chat-context.mjs';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {staticPath} from './src/static-path.mjs';
import {fileURLToPath} from 'node:url';
import {validState,initialState} from './src/state.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const workspaceName=process.env.WORKSPACE_NAME||'SPECTR';
if(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,31}$/u.test(workspaceName))throw Error('Invalid WORKSPACE_NAME.');
const data=resolve(root,process.env.DATA_DIR||'data'); await mkdir(data,{recursive:true});
validateDeployment(process.env);
const password=process.env.SPECTR_PASSWORD||randomBytes(12).toString('base64url');
const passwordHash=process.env.SPECTR_PASSWORD_HASH??await hashPassword(password);
if(!validPasswordHash(passwordHash))throw Error('Invalid configured owner password hash.');
let checkingPasswords=0;
const sessions=new Map();let state;
const storageMode=process.env.SPECTR_STORAGE||'local';
if(!['local','supabase'].includes(storageMode))throw Error('Invalid SPECTR_STORAGE mode.');
const cloud=storageMode==='supabase'?cloudWorkspace(cloudStorage(cloudConfig())):null;
let cloudLoaded=cloud?await cloud.load():null;
if(cloudLoaded)state=cloudLoaded.state;
else
try{state=JSON.parse(await readFile(resolve(data,'workspace.json'),'utf8'));if(!validState(state))throw Error('Invalid workspace data');}catch(e){if(e.code!=='ENOENT')throw e;state=initialState();}
state=migrateState(state);
let revision=cloudLoaded?.revision??0; const arg=(key)=>{const i=process.argv.indexOf(key);return i>=0?process.argv[i+1]:undefined;};const port=Number(arg('--port')||process.env.PORT||3000);const host=arg('--host')||process.env.HOST||'127.0.0.1';
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function body(req,limit=2e6){let b='';for await(const c of req){b+=c;if(b.length>limit)throw Error('Request too large');}return JSON.parse(b||'{}');}
function auth(req){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('spectr='))?.slice(7);return sessions.get(token)>Date.now();}
const attempts=new Map();let writing=false;
const speech=speechConfig(),activeSpeech=new Set();
const hosted=process.env.RENDER==='true',search=searchConfig();
const artifactDir=resolve(data,'artifacts');await mkdir(artifactDir,{recursive:true});
const writeArtifact=async(id,value)=>{if(cloud)await cloud.client.put('artifacts/'+id+'.json',value);else await writeFile(resolve(artifactDir,id+'.json'),JSON.stringify(value),{flag:'wx'});};
const sandbox=createSandbox({data,historyStore:cloud?{load:()=>cloud.loadHistory(),save:r=>cloud.saveHistory(r)}:null,saveArtifact:async a=>{const id=randomBytes(16).toString('hex'),filename=a.path.split('/').at(-1);await writeArtifact(id,{filename,base64:a.base64});return {filename,path:a.path,url:'/api/artifacts/'+id};}});
if(cloud)await sandbox.history();
const runningCheckpoints=new Set();
const checkpoints=cloud?cloud.checkpoints:await checkpointStore(resolve(data,'paused-tasks'));
const config=providerConfig(),proposals=new Map(),activeChats=new Set(),briefings=new Map();
const terminal=liveTerminal();
const sessionKey=req=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('spectr='))?.slice(7);
const conversations=await conversationStore(data,cloud);
if(state.chat.length){await conversations.migrate(state.chat);await persist({...state,chat:[]},revision);}
async function persist(next,expected){
 if(writing||expected!==revision)throw Error('Workspace changed. Reload before saving this proposal.');
 if(!validState(next))throw Error('Invalid workspace data.');
 writing=true;try{if(next.chat.length){await conversations.migrate(next.chat);next={...next,chat:[]};}if(cloud)revision=await cloud.save(next,expected);else{await writeFile(resolve(data,'workspace.tmp'),JSON.stringify(next,null,2));await rename(resolve(data,'workspace.tmp'),resolve(data,'workspace.json'));revision++;}state=next;return revision;}finally{writing=false;}
}

http.createServer(async(req,res)=>{try{
const url=new URL(req.url,'http://localhost');
securityHeaders(res,process.env);
res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','same-origin');
if(url.pathname.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
if(url.pathname==='/healthz'&&req.method==='GET')return json(res,200,{ok:true});
if(req.method!=='GET'&&!safeOrigin(req.headers,process.env.PUBLIC_ORIGIN))return json(res,403,{error:'Origin rejected'});
if(url.pathname==='/api/login'&&req.method==='POST'){
const now=Date.now();for(const [key,value] of attempts)if(value.until<now)attempts.delete(key);for(const [key,expires] of sessions)if(expires<now)sessions.delete(key);if(attempts.size>=10000&&!attempts.has(req.socket.remoteAddress))return json(res,429,{error:'Login temporarily busy. Try later.'});
const ip=req.socket.remoteAddress,a=attempts.get(ip)||{n:0,until:now+60000};if(now>a.until){a.n=0;a.until=now+60000;}a.n++;attempts.set(ip,a);if(a.n>10)return json(res,429,{error:'Too many attempts. Wait a minute.'});
if(checkingPasswords>=4)return json(res,429,{error:'Sign-in is busy. Try again shortly.'});
checkingPasswords++;
try{const b=await body(req,16000);if(!await matchesPassword(b?.password,passwordHash))return json(res,401,{error:'Incorrect password'});}
finally{checkingPasswords--;}
if(sessions.size>=1000)return json(res,429,{error:'Too many active sessions.'});const previous=sessionKey(req);if(previous)sessions.delete(previous);
const token=randomBytes(32).toString('hex');sessions.set(token,now+86400000);res.setHeader('Set-Cookie',`spectr=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${process.env.COOKIE_SECURE==='1'?'; Secure':''}`);return json(res,200,{ok:true});}
if(url.pathname.startsWith('/api/')){
if(!auth(req))return json(res,401,{error:'Please unlock your workspace'});
if(url.pathname==='/api/conversations'){
 try{
  if(req.method==='GET'){const id=url.searchParams.get('id');return json(res,200,id?await conversations.page(id,url.searchParams.get('before')||''):{threads:await conversations.list()});}
  if(req.method==='POST')return json(res,200,await conversations.change(await body(req,12e6)));
  return json(res,405,{error:'Unsupported method.'});
 }catch(e){return json(res,400,{error:e.message});}
}
if(url.pathname==='/api/logout'){if(req.method!=='POST')return json(res,405,{error:'Use POST to sign out'});const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('spectr='))?.slice(7);sessions.delete(token);res.setHeader('Set-Cookie','spectr=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true});}
if(url.pathname==='/api/attachments/extract'&&req.method==='POST'){try{return json(res,200,await extractDocument(await body(req,29e6)));}catch(e){return json(res,400,{error:e.message});}}
if(url.pathname==='/api/tasks/paused'&&req.method==='GET')return json(res,200,{tasks:(await checkpoints.list()).filter(t=>!runningCheckpoints.has(t.id))});
if(url.pathname==='/api/tasks/discard'&&req.method==='POST'){const b=await body(req);if(runningCheckpoints.has(b.id))return json(res,409,{error:"This task is running."});await checkpoints.discard(b.id);return json(res,200,{ok:true});}
if(url.pathname==='/api/release'&&req.method==='GET')return json(res,200,releaseInfo());
if(url.pathname==='/api/state'&&req.method==='GET'){if(cloud&&!writing){const loaded=await cloud.load();if(!writing&&loaded.revision>=revision){state=migrateState(loaded.state);revision=loaded.revision;}}return json(res,200,{state,revision});}
if(url.pathname==='/api/state'&&req.method==='PUT'){const b=await body(req);if(writing||b.revision!==revision)return json(res,409,{error:'Workspace changed on another device. Reload to get its latest changes.'});if(!validState(b.state))return json(res,400,{error:'Invalid workspace backup'});const next=migrateState(b.state);await persist(next,b.revision);return json(res,200,{revision});}
if(url.pathname.startsWith('/api/sandbox/terminal/')&&req.method==='POST'){
 try{return json(res,200,await terminal(sessionKey(req),url.pathname.split('/').pop(),await body(req,64000)));}
 catch(e){return json(res,400,{error:e.message});}
}
if(url.pathname==='/api/knowledge/review'&&req.method==='POST'){
 const b=await body(req,12000);
 if(writing||revision!==b.revision)return json(res,409,{error:'Workspace changed. Refresh before reviewing.'});
 let next;try{next=applyReview(state,b,randomBytes(16).toString('hex'));}catch(e){return json(res,400,{error:e.message});}
 await persist(next,b.revision);return json(res,200,{state,revision});
}
if(url.pathname==='/api/sandbox/exercises'&&req.method==='POST'){
 const b=await body(req);
 if(writing||b.revision!==revision)return json(res,409,{error:'Workspace changed. Reload before saving your test cases.'});
 if(!Array.isArray(b.exercises)||!validExercises(b.exercises))return json(res,400,{error:'Invalid test collection.'});
 const next={...state,sandboxExercises:b.exercises};await persist(next,b.revision);return json(res,200,{revision});
}
if(url.pathname==='/api/sandbox/status'&&req.method==='GET')return json(res,200,await sandbox.status());
if(url.pathname==='/api/sandbox/history'&&req.method==='GET')return json(res,200,{runs:await sandbox.history()});
if(url.pathname==='/api/sandbox/run'&&req.method==='POST'){
 const b=await body(req);const controller=new AbortController();res.on('close',()=>controller.abort());
 try{const run=await sandbox.run(b,{signal:controller.signal,agent:'Manual'});if(!res.destroyed)json(res,200,run);}catch(e){if(!res.destroyed)json(res,400,{error:e.message});}return;
}
if(url.pathname==='/api/coding/import'&&req.method==='POST'){
 try{const b=await body(req,15e6);if(typeof b.base64!=='string'||b.base64.length>14e6)throw Error('ZIP exceeds 10 MB.');return json(res,200,importZip(Buffer.from(b.base64,'base64')));}catch(e){return json(res,400,{error:e.message});}
}
if(url.pathname==='/api/coding/save'&&req.method==='POST'){
 const b=await body(req);if(b.revision!==revision)return json(res,409,{error:'Workspace changed. Reload before saving the coding project.'});
 if(!validFiles(b.files)||!validFiles(b.original))return json(res,400,{error:'Invalid coding project.'});const next=structuredClone(state);next.coding={files:b.files,original:b.original};await persist(next,b.revision);return json(res,200,{state,revision});
}
if(url.pathname==='/api/coding/routes'&&req.method==='GET')return json(res,200,{routes:[{id:'current',label:'Current routes · '+config.model},...([config,config.fallback].some(r=>r?.label==='Cloudflare')?[{id:'cloudflare-coder',label:'Cloudflare · Qwen2.5-Coder 32B'}]:[])]});
if(url.pathname==='/api/coding/assist'&&req.method==='POST'){
 const b=await body(req);let messages,selected;try{messages=codingMessages(b);selected=codingConfig(config,b.route||'current');}catch(e){return json(res,400,{error:e.message});}
 if(!selected.configured)return json(res,503,{error:'Configure a model first.'});
 const session=sessionKey(req);if(activeChats.has(session))return json(res,409,{error:'Another assistant is working. Wait or stop it first.'});activeChats.add(session);const controller=new AbortController();res.on('close',()=>controller.abort());const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(180000)]);let text='',count=0;const runs=[];
 try{await runAgent({config:selected,messages,signal,getState:()=>({}),sandboxAccess:b.sandboxAccess===true&&!hosted,runSandbox:async args=>{if(++count>3)throw Error('Sandbox run limit reached for this request.');const run=await sandbox.run({...args,files:b.files},{signal,agent:'Coding Studio'});runs.push(run);return run;},emit:e=>{if(e.type==='status')text='';if(e.type==='text')text+=e.delta;}});if(!res.destroyed)json(res,200,{...codingResult(text,b),runs});}
 catch(e){if(!res.destroyed)json(res,502,{error:e.message,runs});}finally{activeChats.delete(session);}return;
}
if(url.pathname==='/api/career/drafts'&&req.method==='POST'){
 const b=await body(req);
 if(b.revision!==revision)return json(res,409,{error:'Workspace changed. Reload before saving.'});
 const next=structuredClone(state);
 next.career??={resume:emptyResume(),job:'',versions:[]};
 const drafts=next.career.drafts??=[];
 const index=drafts.findIndex(d=>d.id===b.id);
 if(b.id&&index<0)return json(res,404,{error:'Draft no longer exists.'});
 let id=b.id;
 if(b.action==='delete'&&index>=0)drafts.splice(index,1);
 else if(b.action==='store'){
  id=b.id||randomBytes(16).toString('hex');
  const d={id,name:b.name,resume:b.resume,job:b.job,background:b.background,template:b.template,profile:b.profile};
  if(!validNamedDraft(d))return json(res,400,{error:'Invalid draft. Use a name of 1–100 characters.'});
  if(index>=0)drafts[index]=d;
  else if(drafts.length<100)drafts.push(d);
  else return json(res,400,{error:'Draft collection is full.'});
 }else return json(res,400,{error:'Invalid draft action.'});
 await persist(next,b.revision);return json(res,200,{state,revision,id});
}
if(url.pathname==='/api/career/save'&&req.method==='POST'){
 const b=await body(req);if(b.revision!==revision)return json(res,409,{error:'Workspace changed. Reload before saving. Your editor draft is retained.'});
 if(!validResume(b.resume)||typeof b.job!=='string'||b.job.length>12000)return json(res,400,{error:'Invalid resume data.'});
 const next=structuredClone(state),old=state.career;
 const versions=old?[...old.versions,{at:new Date().toISOString(),resume:old.resume,job:old.job}].slice(-20):[];
 next.career={...old,resume:b.resume,job:b.job,versions};await persist(next,b.revision);return json(res,200,{state,revision});
}
if(url.pathname==='/api/career/docx'&&req.method==='POST'){
 const b=await body(req);if(!validResume(b.resume))return json(res,400,{error:'Invalid resume data.'});
 res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="resume.docx"','Cache-Control':'no-store'});res.end(resumeDocx(b.resume));return;
}
if(url.pathname==='/api/career/assist'&&req.method==='POST'){
 const b=await body(req);let messages;try{messages=careerMessages(b);}catch(e){return json(res,400,{error:e.message});}
 if(!config.configured)return json(res,503,{error:'Configure a model in Preferences first.'});
 const session=sessionKey(req);if(activeChats.has(session))return json(res,409,{error:'Another assistant is working. Stop it or wait before continuing.'});
 activeChats.add(session);const controller=new AbortController();const cancel=()=>controller.abort();res.on('close',cancel);
 try{let text='';await runAgent({config:{...config,maxTokens:Math.min(config.maxTokens,2048)},messages,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]),getState:()=>({}),sandboxAccess:b.sandboxAccess===true&&!hosted,runSandbox:args=>sandbox.run(args,{signal:controller.signal,agent:'Career Studio'}),emit:e=>{if(e.type==='status')text='';if(e.type==='text'){text+=e.delta;if(text.length>30000)throw Error('Resume response exceeded its size limit.');}}});
 if(!res.destroyed)json(res,200,{...careerResult(text,b),note:'Review all suggested facts before applying.'});
 }catch(e){if(!res.destroyed)json(res,502,{error:e.name==='TimeoutError'?'Resume assistant timed out. Your draft is retained.':e.message});}
 finally{activeChats.delete(session);res.off('close',cancel);}return;
}
if(url.pathname==='/api/status')return json(res,200,{...publicProvider(config),hosted,sandboxAvailable:!hosted,searchProvider:search.provider,searchEnabled:search.enabled,speech:{provider:speech.configured?speech.provider:'browser',configured:speech.configured}});
if(url.pathname.startsWith('/api/artifacts/')&&req.method==='GET'){
 const id=url.pathname.slice('/api/artifacts/'.length);if(!/^[a-f0-9]{32}$/.test(id))return json(res,400,{error:'Invalid artifact ID'});
 try{const artifact=(cloud?await cloud.client.get('artifacts/'+id+'.json'):JSON.parse(await readFile(resolve(artifactDir,id+'.json'),'utf8')));if(url.searchParams.has('preview') && artifact.base64 && /\.(png|gif)$/i.test(artifact.filename)){
 const bytes=Buffer.from(artifact.base64,'base64');
 const mime=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':/^GIF8[79]a$/.test(bytes.toString('ascii',0,6))?'image/gif':null;
 if(mime){res.writeHead(200,{'Content-Type':mime,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});res.end(bytes);return;}
 }
 res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="'+String(artifact.filename||'download').replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,180)+'"','Cache-Control':'no-store'});res.end(artifact.base64!==undefined?Buffer.from(artifact.base64,'base64'):artifact.content);}catch{return json(res,404,{error:'Artifact not found'});}return;
}
if(url.pathname==='/api/speech'&&req.method==='POST'){
 const key=sessionKey(req);if(activeSpeech.has(key))return json(res,429,{error:'Speech is already generating.'});
 activeSpeech.add(key);const controller=new AbortController();const cancel=()=>controller.abort();res.on('close',cancel);
 try{const b=await body(req);const audio=await generateSpeech(b.text,speech,{voice:b.voice,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});
 if(!res.destroyed){res.writeHead(200,{'Content-Type':'audio/mpeg','Cache-Control':'no-store'});res.end(audio);}
 }catch(e){if(!res.destroyed)json(res,502,{error:e.name==='TimeoutError'?'Speech generation timed out.':e.message});}
 finally{activeSpeech.delete(key);res.off('close',cancel);}return;
}
if(url.pathname==='/api/assistant/briefing'&&req.method==='POST'){
 const session=sessionKey(req);
 if(!state.preferences.proactiveNotices||state.preferences.dnd)return json(res,200,{skipped:true});
 if(activeChats.has(session)||Date.now()-(briefings.get(session)||0)<86400000)return json(res,200,{skipped:true});
 briefings.set(session,Date.now());activeChats.add(session);
 const controller=new AbortController();res.on('close',()=>controller.abort());
 try{
  const counts={learningTopics:state.learningTopics?.length||0,projects:state.creations?.length||0,trash:(state.actionHistory||[]).filter(c=>!c.undone&&c.after===null).length};
  let reply='';
  for await(const event of providerTurn({...config,maxTokens:256},[{role:'system',content:'Write a friendly return greeting of at most two short sentences based only on these workspace counts. Suggest one optional next action. Do not claim completed work or invent deadlines. Do not call tools.'},{role:'user',content:JSON.stringify(counts)}],[],AbortSignal.any([controller.signal,AbortSignal.timeout(30000)]),fetch,{budget:{remaining:0}})){if(event.type==='text')reply+=event.delta;}
  if(!res.destroyed)return json(res,200,{message:reply.slice(0,600)});
 }catch{if(!res.destroyed)return json(res,200,{message:'Welcome back. Your workspace is ready whenever you are.'});}
 finally{activeChats.delete(session);}return;
}
if(url.pathname==='/api/workspace/notebooks'&&req.method==='POST'){
 const b=await body(req);
 if(writing||b.revision!==revision)return json(res,409,{error:'Workspace changed. Keep your draft and reload before applying.'});
 const change=workspaceAction(state,{...b,collection:'notebooks'});
 if(!change.next)return json(res,400,{error:'Expected a notebook change.'});
 await persist(change.next,b.revision);return json(res,200,{state,revision});
}
if(url.pathname==='/api/workspace/undo'&&req.method==='POST'){
 const b=await body(req);if(b.revision!==revision)return json(res,409,{error:'Workspace changed. Refresh before undoing.'});
 const change=workspaceAction(state,{action:'undo',collection:b.collection,changeId:b.changeId},true);
 await persist(change.next,b.revision);return json(res,200,{state,revision});
}
if(url.pathname==='/api/agent/approve'&&req.method==='POST'){
 const b=await body(req),proposal=proposals.get(b.proposalId);
 if(!proposal||proposal.session!==sessionKey(req)||proposal.expires<Date.now())return json(res,410,{error:'Proposal expired or unavailable. Ask SPECTR to propose it again.'});
 if(writing||b.revision!==revision)return json(res,409,{error:'Workspace changed. Reload before saving this proposal.'});
 const next=structuredClone(state),record={...proposal.record,id:randomBytes(16).toString('hex')};next.creations.push(record);
 await persist(next,b.revision);proposals.delete(b.proposalId);return json(res,200,{state,revision,record});
}
if((url.pathname==='/api/chat/stream'||url.pathname==='/api/chat')&&req.method==='POST'){
 if(!config.configured)return json(res,503,{error:'No model configured. Set AI_PROVIDER, AI_MODEL and AI_BASE_URL in .env, or retain your Ollama configuration.'});
 const b=await body(req,12e6);const session=sessionKey(req);if(activeChats.has(session))return json(res,409,{error:'A response is already running. Stop it before starting another.'});activeChats.add(session);let selectedConfig,messages,resumeState,taskId,paused=false;
 try{if(b.resumeId){if(runningCheckpoints.has(b.resumeId))throw Error('This task is already running.');
 taskId=b.resumeId;runningCheckpoints.add(taskId);const saved=await checkpoints.read(taskId);{const blocked=saved.progress?.blockedBudget; if(blocked && (routeModel(config,{...b,...saved.permissions,skill:saved.skill}).requestBudget||7000)<=blocked)throw Error('This task is still saved. Its previous '+blocked+'-token budget was too small. Increase the request budget before resuming.');for(const [key,enabled] of Object.entries(saved.permissions))if(enabled&&b[key]!==true)throw Error('To resume this task, enable its original connector: '+key);};resumeState=saved.progress;messages=resumeState.messages;Object.assign(b,saved.permissions);b.skill=saved.skill;}selectedConfig=routeModel(config,b);}catch(e){if(taskId)runningCheckpoints.delete(taskId);activeChats.delete(session);return json(res,400,{error:e.message});}
 try{messages=messages||chatMessages({...b,preferences:state.preferences,context:b.useKnowledge?{resources:state.resources.filter(r=>(typeof b.message==='string'?b.message.toLowerCase().split(/\W+/).filter(w=>w.length>2):[]).some(w=>`${r.title} ${r.notes}`.toLowerCase().includes(w))).slice(0,8).map(r=>({title:r.title,notes:r.notes.slice(0,1000),url:r.url}))}:{}});if(messages.some(m=>m.images?.length)&&!selectedConfig.vision&&!selectedConfig.visionReader)throw Error('No vision reader configured. For direct Groq set AI_VISION=1 and restart SPECTR; optionally set AI_VISION_MODEL. A text-only model cannot read images.');}catch(e){if(taskId)runningCheckpoints.delete(taskId);activeChats.delete(session);return json(res,400,{error:e.message});}
 const controller=new AbortController(),signal=AbortSignal.any([controller.signal,AbortSignal.timeout(600000)]);res.on('close',()=>controller.abort());
 const streaming=url.pathname.endsWith('/stream');let final='';
 if(streaming){res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Accel-Buffering':'no'});res.flushHeaders();}
 const emit=e=>{if(e.type==='done')final=e.reply;if(streaming&&!res.destroyed)res.write(JSON.stringify(e)+'\n');};
 async function saveProgress(progress){const record={progress,skill:b.skill||'general',title:messages.findLast(m=>m.role==='user')?.content.slice(0,120)||'Saved task',permissions:{workspaceAccess:b.workspaceAccess===true,webAccess:b.webAccess===true,sandboxAccess:b.sandboxAccess===true,useKnowledge:b.useKnowledge===true}};if(taskId)await checkpoints.replace(taskId,record);else{taskId=await checkpoints.save(record);runningCheckpoints.add(taskId);}return taskId;}
 try{emit({type:'model',model:selectedConfig.model});await runAgent({config:selectedConfig,messages,resumeState,saveStep:saveProgress,checkpoint:async progress=>{const id=await saveProgress(progress);paused=true;return id;},sandboxAccess:b.sandboxAccess===true&&!hosted,runSandbox:args=>sandbox.run(args,{signal,agent:'SPECTR'}),manageWorkspace:async args=>{signal.throwIfAborted();const change=workspaceAction(state,args,b.useKnowledge===true);if(change.next){await persist(change.next,revision);emit({type:'workspace-state',state,revision});}return change.result;},learningTopicId:b.learningTopicId,saveResearch:async args=>{signal.throwIfAborted();const next=applyResearch(state,args);await persist(next,revision);emit({type:'workspace-state',state,revision});return {saved:true,message:'Research saved. Source claims still need your review.'};},webAccess:b.webAccess===true,searchEnabled:search.enabled,createDocument:async artifact=>{signal.throwIfAborted();const id=randomBytes(16).toString('hex');await writeArtifact(id,artifact);
 if(b.learningTopicId){signal.throwIfAborted();const next=structuredClone(state);next.chat.push({role:'assistant',content:'Learning research candidates preserved: [learning-research.json](/api/artifacts/'+id+'). These are source candidates, not yet a saved lesson path.'});await persist(next,revision);emit({type:'workspace-state',state,revision});}
 return {artifact:{id,filename:artifact.filename,url:'/api/artifacts/'+id},note:'File created, not executed or tested.'};},workspaceAccess:b.workspaceAccess===true,knowledge:b.useKnowledge===true,getState:()=>state,signal,emit,propose:record=>{
 for(const [id,p] of proposals)if(p.expires<Date.now())proposals.delete(id);
 if(proposals.size>=100)throw Error('Too many pending proposals. Try again later.');
 const proposalId=randomBytes(20).toString('hex');proposals.set(proposalId,{record,session,expires:Date.now()+1800000});return {proposalId,record};
 }});if(taskId&&!paused)await checkpoints.discard(taskId);if(streaming)res.end();else json(res,200,{reply:final});}
 catch(e){const message=signal.aborted?'Generation stopped or timed out.':e.message;if(streaming){emit({type:'error',message});res.end();}else if(!res.destroyed)json(res,502,{error:message});}
 finally{if(taskId)runningCheckpoints.delete(taskId);activeChats.delete(session);}return;
}
return json(res,404,{error:'Not found'});}
if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
const file=staticPath(root,url.pathname);if(!file)return json(res,403,{error:'Forbidden'});
try{let bytes=await readFile(file);
if(workspaceName!=='SPECTR'){
 if(file===resolve(root,'public/index.html'))bytes=bytes.toString().replaceAll('SPECTR',workspaceName);
 if(file===resolve(root,'public/manifest.webmanifest')){const manifest=JSON.parse(bytes);bytes=JSON.stringify({...manifest,name:workspaceName+' Workspace',short_name:workspaceName});}
 if(file===resolve(root,'public/icon.svg'))bytes='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#17181b"/><text x="48" y="68" text-anchor="middle" fill="white" font-family="sans-serif" font-size="58">'+Array.from(workspaceName)[0]+'</text></svg>';
}
res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'})[extname(file)]||'application/octet-stream');res.end(bytes);}catch{return json(res,404,{error:'Not found'});}
}catch(e){if(e.status===409)return json(res,409,{error:'Cloud workspace changed. Reload before saving.'});json(res,500,{error:e.name==='TimeoutError'?'The model timed out. Try a shorter request.':'Request failed. Your saved workspace has not been reset.'});}}).listen(port,host,()=>{console.log(`SPECTR: http://${host}:${port}`);if(!process.env.SPECTR_PASSWORD&&!process.env.SPECTR_PASSWORD_HASH)console.log('Temporary unlock password:',password);});
