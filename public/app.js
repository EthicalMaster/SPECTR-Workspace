import {reviewItems} from './profile-review.js';
import {chatTitle} from './chat-title.js';
import {chooseTranscript} from './voice-transcript.js';
import {mountGamesHub} from './games-hub.js';
import {prepareImage} from './attachments.js';
import {codingUI} from './coding.js';
import {sandboxUI} from './sandbox.js';
import {careerUI} from './career.js';
import {homeScreen} from './home.js';
import {exploreUI} from './explore.js';
import {createVoice,createRemoteVoice,createNativeVoice} from './voice.js';
import {markdown} from './markdown.js';
import {streamChat} from './chat-stream.js';
import {MODULES,moduleOrder,enabledModules,homeModules} from './modules.js';
import {collectionUI} from './collections.js';
import {ribbon} from './ribbon.js';
import {motion} from './motion.js';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const installationName=typeof document.querySelector==='function'?document.querySelector('meta[name="workspace-name"]')?.content||'SPECTR':'SPECTR';
let state,revision=0,cleanup=()=>{},filter='All',query='',chatOpen=false,busy=false,model='',currentProject='',degree='iitm';
let unreadReply=false;
let selectedVoice='af_bella';try{selectedVoice=localStorage.getItem('spectr-voice')==='am_onyx'?'am_onyx':'af_bella';}catch{}
let voiceEnabled=false,voiceState='idle';
let voice=createVoice({onState:status=>{voiceState=status;if(state)updatePresence();}});
function voiceControls(){return `<details class="voice-options"><summary><span class="voice-status" role="status" aria-live="polite">${voiceState==='starting'?'Preparing voice… ':voiceState==='speaking'?'Speaking · ':''}</span>◖ Voice · ${voiceEnabled?'on':'off'} <span aria-hidden="true">⌄</span></summary><div class="voice-controls">${(globalThis.SpectrVoice||providerStatus.speech?.provider==='kokoro')?`<label>Voice<select id="voice-choice" aria-label="SPECTR voice"><option value="af_bella" ${selectedVoice==='af_bella'?'selected':''}>Bella</option><option value="am_onyx" ${selectedVoice==='am_onyx'?'selected':''}>Onyx</option></select></label>`:providerStatus.speech?.provider==='browser'?'<span class="hint">Device voice · availability depends on your browser</span>':''}<button type="button" data-action="voice-toggle" aria-pressed="${voiceEnabled}" ${voice.supported?'':'disabled'}>Turn voice ${voiceEnabled?'off':'on'}</button><button type="button" data-action="voice-stop">Stop audio</button><button type="button" data-action="voice-replay">Replay reply</button></div></details>`;}
function rememberChatView(host){
 const box=host.querySelector('.messages'),input=host.querySelector('#chat-draft');
 return {mounted:!!host.innerHTML,top:box?.scrollTop||0,follow:!box||box.scrollHeight-box.scrollTop-box.clientHeight<90,focus:document.activeElement===input,start:input?.selectionStart,end:input?.selectionEnd,activity:host.querySelector('.agent-activity')?.open||false,voice:host.querySelector('.voice-options')?.open||false};
}
function restoreChatView(host,view){
 const box=host.querySelector('.messages'),input=host.querySelector('#chat-draft');
 const activity=host.querySelector('.agent-activity'),voice=host.querySelector('.voice-options');
 if(activity)activity.open=view.activity;if(voice)voice.open=view.voice;
 if(input?.style){input.style.height='auto';input.style.height=Math.min(input.scrollHeight,160)+'px';}
 if(view.focus&&input&&!input.disabled){input.focus({preventScroll:true});input.setSelectionRange?.(view.start,view.end);}
 if(box)box.scrollTop=view.follow?box.scrollHeight:view.top;
 if(!view.mounted&&!state.preferences.reducedMotion&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)host.firstElementChild?.animate?.([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
}


let pausedTasks=[];
async function refreshPausedTasks(){try{pausedTasks=(await api('tasks/paused')).tasks||[];}catch{}}
function pausedTaskMarkup(){return pausedTasks.length?`<details class="paused-tasks" open><summary>Saved tasks · ${pausedTasks.length}</summary>${pausedTasks.map(t=>`<div data-task-record="${esc(t.id)}" tabindex="-1"><span>${esc(t.title||'Saved task')}</span>${t.reason?`<small>${esc(t.reason)}</small>`:''}${t.sources?.length?`<details><summary>Partial briefing · ${t.sources.length} sources</summary>${t.sources.map(s=>`<article><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><p>${esc(s.excerpt)}</p><small>${s.read?'Page excerpt':'Search result'}</small></article>`).join('')}</details>`:''}<button type="button" data-action="resume-task" data-id="${esc(t.id)}" ${busy?'disabled':''}>Resume saved task</button><button type="button" data-action="discard-task" data-id="${esc(t.id)}" ${busy?'disabled':''}>Discard</button></div>`).join('')}</details>`:'';}
let preparingAttachments=false;
let draft='',attachments=[],skill='general',useKnowledge=false,chatError='';
let sandboxAccess=false,workspaceAccess=false,webAccess=false,providerStatus={},streamText='',streamStatus='',activity=[],chatController,streamMessage='';
try{const saved=JSON.parse(localStorage.getItem('spectr-connectors')||'{}');sandboxAccess=saved.sandboxAccess===true;workspaceAccess=saved.workspaceAccess===true;webAccess=saved.webAccess===true;useKnowledge=saved.useKnowledge===true;}catch{}
function rememberConnectors(){try{localStorage.setItem('spectr-connectors',JSON.stringify({sandboxAccess,workspaceAccess,webAccess,useKnowledge}));}catch{}}
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
async function api(path,method='GET',data){const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const b=await r.json();if(!r.ok)throw Error(b.error||'Request failed');return b;}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),5500);}
let saving=false;
async function save(){if(saving){toast('Please wait for the current save');return false;}saving=true;try{const r=await api('state','PUT',{state,revision});revision=r.revision;return true;}catch(e){toast(e.message);try{const r=await api('state');state=r.state;revision=r.revision;render();}catch{}return false;}finally{saving=false;}}
function route(){return location.hash.slice(1).split('/')[0]||'desk';}
const empty=(title,text,action,label)=>`<div class="empty"><span class="eyebrow">A little room for possibility</span><h2 style="margin-top:18px">${title}</h2><p>${text}</p>${action?`<button class="primary" data-action="${action}">${label}</button>`:''}</div>`;
const icons={desk:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',knowledge:'<path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4zM13 7a3 3 0 0 1 3-3h4v14h-4a3 3 0 0 0-3 3"/>',discover:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/>',projects:'<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V3h8v3M3 12h18M10 12v3h4v-3"/>',study:'<path d="m2 9 10-5 10 5-10 5zM6 12v6q6 5 12 0v-6M22 9v8"/>',settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'};
icons.assistant='<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8M8 12h5"/>';icons.games='<path d="M7 7h10q3 0 4 10-1 4-5-1H8q-4 5-5 1Q4 7 7 7z"/><path d="M6 11h4M8 9v4M16 10h.1M18 13h.1"/>';
Object.assign(icons,{
 learning:'<path d="m2 8 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 8v8"/>',
 'ai-directory':'<rect x="3" y="3" width="7" height="7" rx="2"/><circle cx="17.5" cy="6.5" r="3.5"/><path d="m6.5 14 4 7h-8zM14 14h7v7h-7z"/>',
 career:'<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="8" r="2"/><path d="M8 14h8M8 18h5"/>',
 coding:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
 sandbox:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 4.5l10 5.5"/>',
 connections:'<path d="M8 3v5m8-5v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>'
});
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]||icons.discover}</svg>`;
const NAV_GROUPS=[['discover','Discover','learning',['learning','ai-directory','knowledge']],['create','Create','coding',['projects','career','coding','sandbox']],['personal','Personal','connections',['games','connections']]];
let navGroups={},navLastRoute='';
try{const saved=JSON.parse(localStorage.getItem('spectr-navigation')||'{}');for(const [key] of NAV_GROUPS)if(typeof saved[key]==='boolean')navGroups[key]=saved[key];}catch{}
function rememberNavigation(){try{localStorage.setItem('spectr-navigation',JSON.stringify(navGroups));}catch{}}
function currentNotebook(){return state.notebooks?.find(n=>'notebook-'+n.id===route());}
function header(){
 const current=route(),label=currentNotebook()?.title||MODULES.find(m=>m.id===current)?.label||'Preferences',modules=enabledModules(state.preferences);
 if(current!==navLastRoute){const group=NAV_GROUPS.find(([, , ,ids])=>ids.includes(current));if(group&&navGroups[group[0]]===false)delete navGroups[group[0]];navLastRoute=current;}
 const link=({id,label})=>`<a class="${current===id?'active':''}" ${current===id?'aria-current="page"':''} href="#${id}">${icon(id)}<span>${esc(label)}</span>${current===id?'<i aria-hidden="true"></i>':''}</a>`;
 return `<a class="skip-link" href="#workspace-content">Skip to content</a><div class="mobile-bar"><button data-shell="menu" aria-label="Open workspace navigation" aria-controls="workspace-rail" aria-expanded="false">☰</button><a href="#desk" class="mobile-brand">${esc(installationName)}</a><span>${esc(label)}</span></div><button class="nav-backdrop" data-shell="close" aria-label="Close navigation" hidden></button><header class="topbar" id="workspace-rail"><a class="brand" href="#desk"><span class="brand-mark">${esc(Array.from(installationName)[0])}</span>${esc(installationName)}<span class="edition">YOUR PERSONAL WORKSPACE</span></a><button class="rail-command" data-action="chat">${icon('assistant')}<span>Quick prompt</span><kbd>⌘ K</kbd></button><button class="rail-command" data-talk-open>Voice conversation</button><nav class="nav" aria-label="Workspace"><div class="nav-primary">${modules.filter(m=>['desk','assistant'].includes(m.id)).map(link).join('')}</div><p class="nav-section-label">Your workspace</p>${NAV_GROUPS.map(([key,title,glyph,ids])=>{const items=modules.filter(m=>ids.includes(m.id));return items.length?`<details class="nav-group" data-nav-group="${key}" ${(navGroups[key]??ids.includes(current))?'open':''}><summary>${icon(glyph)}<span class="nav-group-title">${title}</span><small class="nav-group-count" aria-label="${items.length} sections">${items.length}</small><span class="nav-chevron" aria-hidden="true">⌄</span></summary><div class="nav-group-links">${items.map(link).join('')}</div></details>`:'';}).join('')}<p class="nav-section-label">Custom pages</p>${(state.notebooks||[]).map(n=>link({id:'notebook-'+n.id,label:(n.draft?'Preview · ':'')+n.title})).join('')}<a href="#new-notebook">+ New page</a></nav><div class="rail-bottom"><a href="#settings" class="settings-link" ${current==='settings'?'aria-current="page"':''}>${icon('settings')}<span>Preferences</span></a><div class="profile"><span class="avatar">${esc(state.preferences.name.slice(0,1).toUpperCase())}</span><div>${esc(state.preferences.name)}<small>Personal workspace</small></div></div></div></header>`;
}
document.addEventListener('click',e=>{const summary=e.target.closest('[data-nav-group]>summary');if(!summary)return;e.preventDefault();const group=summary.parentElement;group.open=!group.open;navGroups[group.dataset.navGroup]=group.open;rememberNavigation();});
function closeNavigation(){document.body.classList.remove('nav-open');const backdrop=document.querySelector('.nav-backdrop');if(backdrop)backdrop.hidden=true;document.querySelector('[data-shell="menu"]')?.setAttribute('aria-expanded','false');}
document.addEventListener('click',e=>{const control=e.target.closest('[data-shell]');if(control){const open=control.dataset.shell==='menu'&&!document.body.classList.contains('nav-open');document.body.classList.toggle('nav-open',open);document.querySelector('.nav-backdrop').hidden=!open;document.querySelector('[data-shell="menu"]').setAttribute('aria-expanded',String(open));if(open){const active=document.querySelector('.nav a.active'),summary=active?.closest('[data-nav-group]')?.querySelector('summary'),visible=el=>el&&el.getClientRects().length&&!el.closest('details:not([open]) .nav-group-links');[active,summary,...document.querySelectorAll('.nav a')].find(visible)?.focus();}}if(e.target.closest('.nav a,.settings-link'))closeNavigation();});
document.addEventListener('keydown',e=>{if(e.key==='Tab'&&document.body.classList.contains('nav-open')){const items=[...document.querySelectorAll('#workspace-rail a,#workspace-rail button,#workspace-rail summary')].filter(el=>el.getClientRects().length);const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}if(e.key==='Escape'&&document.body.classList.contains('nav-open')){closeNavigation();document.querySelector('[data-shell="menu"]')?.focus();}});
function resourceCard(r){return `<article class="card"><div class="art">${esc(r.type)}</div><div class="card-body"><span class="eyebrow">${esc(r.type)}</span><h3 style="margin-top:15px">${esc(r.title)}</h3><p>${esc(r.notes.slice(0,140))||'Add your own experience and context.'}</p><div class="row between">${safeUrl(r.url)?`<a class="link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open source <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`:'<span class="muted">Personal note</span>'}<button data-action="edit-resource" data-id="${r.id}">Edit</button></div></div></article>`;}
function safeUrl(v){try{return ['https:','http:'].includes(new URL(v).protocol);}catch{return false;}}
function projectCard(p){const done=p.tasks.filter(t=>t.done).length;return `<article class="card"><div class="art">${esc(p.title.slice(0,22))}</div><div class="card-body"><span class="eyebrow">Project / ${done} of ${p.tasks.length} tasks</span><h3 style="margin-top:18px">${esc(p.title)}</h3><p>${esc(p.notes.slice(0,100))||'Your next idea starts here.'}</p><button data-action="open-project" data-id="${p.id}">Open workbench <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button></div></article>`;}
function desk(){return homeScreen(state,providerStatus,pausedTasks);}
function assistant(){return `<div id="assistant-page"></div>`;}

const collections=collectionUI({state:()=>state,esc,save,render,toast,uid});
const explore=exploreUI({state:()=>state,save,render,toast,uid,assistant:(message,learningTopicId)=>{if(busy)return toast('Wait for the current response or stop it first.');workspaceAccess=true;webAccess=true;rememberConnectors();draft=message;location.hash='assistant';render();send(message,learningTopicId);}});
const careerStudio=careerUI({state:()=>state,esc,toast,manageDraft:async(payload)=>{const r=await api('career/drafts','POST',{...payload,revision});state=r.state;revision=r.revision;return r.id;},commit:async(resume,job)=>{const r=await api('career/save','POST',{resume,job,revision});state=r.state;revision=r.revision;}});
const codingStudio=codingUI({state:()=>state,esc,toast,commit:async(files,original)=>{const r=await api('coding/save','POST',{files,original,revision});state=r.state;revision=r.revision;}});
const sandboxStudio=sandboxUI({esc,list:()=>state.sandboxExercises||[],commit:async exercises=>{
 const result=await api('sandbox/exercises','POST',{revision,exercises});state.sandboxExercises=exercises;revision=result.revision;
},explain:prompt=>codingStudio.prepareFailure(prompt)});
function coding(){return codingStudio.screen();}
function sandbox(){return sandboxStudio.screen();}
function career(){return careerStudio.screen();}
function learning(){return explore.screen('learning');}
function aiDirectory(){return explore.screen('ai-directory');}
function projects(){return collections.screen('projects');}
function connections(){return collections.screen('connections');}
function games(){return '<section id="games-play-host"></section><details class="panel"><summary>Your saved game links</summary>'+collections.screen('games')+'</details>'+`<section class="panel dnd-panel"><div><h2>Do Not Disturb</h2><p>Silences SPECTR's greeting and floating shortcut. Does not control OS notifications.</p></div><button role="switch" aria-checked="${!!state.preferences.dnd}" data-action="dnd">${state.preferences.dnd?'On':'Off'}</button></section>`;}

function moduleSettings(){return `<section><h3>Workspace modules & Home</h3><p>Choose what appears. Hiding a module preserves its data. Sidebar groups keep a consistent order.</p>${moduleOrder(state.preferences).map((m,i)=>`<div class="module-setting"><strong>${m.label}</strong><button data-module-toggle="${m.id}" ${m.required?'disabled':''}>${m.required?'Always on':enabledModules(state.preferences).some(x=>x.id===m.id)?'Hide module':'Show module'}</button>${m.id!=='desk'?`<button data-widget-toggle="${m.id}">${(state.preferences.hiddenWidgets||[]).includes(m.id)?'Show on Home':'Hide on Home'}</button>`:''}</div>`).join('')}</section>`;}
function weeklyReview(){
 const items=reviewItems(state),item=items[0],opened=location.hash==='#knowledge/review';
 return `<details class="home-panel" ${opened?'open':''}><summary>Weekly Knowledge review · ${items.length} pending</summary>${item?`<form id="profile-review"><p>${esc(item.detail)} · <strong>${esc(item.source)}</strong></p><label>Suggested profile fact<textarea name="fact" maxlength="2000" required>${esc(item.text)}</textarea></label><input type="hidden" name="key" value="${esc(item.key)}"><button value="approve">Save to Knowledge</button><button value="dismiss" formnovalidate>Dismiss suggestion</button><button value="later" formnovalidate>Remind me next week</button></form>`:'<p>No new completed projects or learning topics to review.</p>'}</details>`;
}
document.addEventListener('submit',async event=>{
 const form=event.target;if(form.id!=='profile-review')return;event.preventDefault();
 if(form.dataset.pending)return;form.dataset.pending='1';
 try{const result=await api('knowledge/review','POST',{action:event.submitter?.value||'approve',key:form.elements.key.value,text:form.elements.fact.value,revision});state=result.state;revision=result.revision;
 if(event.submitter?.value==='later')location.hash='knowledge';render();
 }catch(err){toast(err.message);}finally{delete form.dataset.pending;}
});
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-continue]');if(!b)return;
 const {id,continue:kind}=b.dataset;
 if(kind==='project'){collections.editor('projects',id);return;}
 const dest=kind==='draft'?'career':'assistant';
 window.addEventListener('hashchange',()=>{
  if(route()!==dest)return;
  if(kind==='draft'){document.querySelector('[data-career="open-draft"][data-id="'+CSS.escape(id)+'"]')?.click();return;}
  const row=document.querySelector('[data-task-record="'+CSS.escape(id)+'"]');
  if(row){const detail=row.querySelector('details');if(detail)detail.open=true;row.scrollIntoView({block:'center'});row.focus();}
 },{once:true});
 location.hash=dest;
});
function knowledge(){const list=state.resources.filter(r=>(filter==='All'||r.type===filter)&&`${r.title} ${r.notes} ${r.url}`.toLowerCase().includes(query.toLowerCase()));return `<div class="page-head row between"><div><span class="eyebrow">Collect / connect / remember</span><h1>Your knowledge.</h1><p>Good ideas deserve a place to stay.</p></div><button class="primary" data-action="add-resource">＋ Add resource</button></div>${weeklyReview()}<div class="toolbar"><input id="search" placeholder="Search titles, notes, and sources…" value="${esc(query)}" aria-label="Search knowledge">${['All','Reference','Tool','Repository','Note'].map(x=>`<button data-action="filter" data-id="${x}" class="${filter===x?'selected':''}">${x}</button>`).join('')}</div><div class="grid" id="results">${list.map(resourceCard).join('')}</div>${!list.length?empty('Nothing here yet.','Save something useful, or try another search.','add-resource','Add a resource'):''}`;}
function discover(){return `<div class="page-head"><span class="eyebrow">Follow your curiosity</span><h1>Go a little deeper.</h1><p>A starting point for your next investigation.</p></div><form id="research" class="command" style="max-width:800px;margin:35px 0"><input placeholder="What do you want to discover?" aria-label="Research query" required><button aria-label="Search the web"><svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button></form><p class="notice">Search opens your browser’s web results. SPECTR does not silently browse or verify sources. Save useful findings into Knowledge.</p><section class="section"><div class="grid">${[{title:'Motion & interaction',text:'Explore scroll sequences, typography and reusable effects.',q:'scroll animation official documentation examples'},{title:'Models & tools',text:'Investigate model capabilities and access before committing.',q:'local AI models official documentation'},{title:'Build & experiment',text:'Find source code and learn from how others built it.',q:'open source personal knowledge management github'}].map(x=>`<article class="card"><div class="art"><svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></div><div class="card-body"><h3>${x.title}</h3><p>${x.text}</p><a class="link" href="https://www.google.com/search?q=${encodeURIComponent(x.q)}" target="_blank" rel="noopener">Explore on the web <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a></div></article>`).join('')}</div></section>`;}
function taskRows(tasks,kind){return tasks.map(t=>`<div class="task ${t.done?'done':''}"><input type="checkbox" aria-label="Complete ${esc(t.text)}" data-task="${t.id}" data-kind="${kind}" ${t.done?'checked':''}><span>${esc(t.text)}</span><button aria-label="Delete task" data-action="delete-task" data-id="${t.id}" data-kind="${kind}">×</button></div>`).join('');}
function legacy(){currentProject=location.hash.split('/')[1]||'';const p=state.projects.find(p=>p.id===currentProject);if(!p)return `<div class="page-head row between"><div><span class="eyebrow">Production house</span><h1>Ideas, in motion.</h1><p>A home for what you’re making.</p></div><button class="primary" data-action="add-project">＋ New project</button></div><div class="grid">${state.projects.map(projectCard).join('')}</div>${!state.projects.length?empty('Make room for your next idea.','Start with a title. Build the plan as you go.','add-project','Create a project'):''}`;
const done=p.tasks.filter(t=>t.done).length;return `<a class="link" href="#legacy"><svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M20 12H4m6-6-6 6 6 6"/></svg> All projects</a><div class="page-head row between" style="margin-top:24px"><div><span class="eyebrow">Workbench</span><h1>${esc(p.title)}</h1></div><button data-action="delete-project">Delete project</button></div><div class="split"><section class="panel"><span class="eyebrow">Intent / decisions / next steps</span><h2 style="margin-top:18px">Leave a clear trail.</h2><textarea id="project-notes" aria-label="Project notes" style="min-height:280px" placeholder="What are you making? What did you decide? What comes next?">${esc(p.notes)}</textarea><button style="margin-top:16px" class="primary" data-action="save-project">Save notes</button><div class="section"><h3>Bring your context with you</h3><p>Export a brief to continue with another AI or tool.</p><button data-action="handover">Download handover</button></div></section><section class="panel"><span class="eyebrow">One step at a time</span><h2 style="margin-top:18px">Your next moves.</h2><small>${done} / ${p.tasks.length} complete${p.tasks.length&&done===p.tasks.length?' · All done, boss.':''}</small><div class="progress"><i style="width:${p.tasks.length?done/p.tasks.length*100:0}%"></i></div><div class="tasks">${taskRows(p.tasks,'project')}</div><form class="task-add" data-kind="project"><input required placeholder="Add a concrete next step" aria-label="New project task"><button aria-label="Add task">＋</button></form><button style="margin-top:25px" data-action="chat">Discuss with SPECTR <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button></section></div>`;}
function study(){const d=state.study[degree];return `<div class="page-head"><span class="eyebrow">Learn / retain / grow</span><h1>Space to understand.</h1><p>Two degrees. Their own context.</p></div><div class="toolbar">${['iitm','acropolis'].map(k=>`<button data-action="degree" data-id="${k}" class="${k===degree?'selected':''}">${k==='iitm'?'IIT Madras · BS':'Acropolis · B.Tech'}</button>`).join('')}</div><div class="split"><section class="panel"><h2>${degree==='iitm'?'IIT Madras':'Acropolis / RGPV'}</h2><p>Keep subject context, sources, and your own notes here.</p><textarea id="study-notes" aria-label="Study notes" style="min-height:270px">${esc(d.notes)}</textarea><button class="primary" style="margin-top:16px" data-action="save-study">Save notes</button></section><section class="panel"><h2>Study plan</h2><div class="tasks">${taskRows(d.tasks,'study')}</div><form class="task-add" data-kind="study"><input required placeholder="Add a study task" aria-label="New study task"><button aria-label="Add task">＋</button></form><p style="margin-top:30px">You can copy relevant notes into your conversation with SPECTR.</p><button data-action="chat">Talk through a topic <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button></section></div>`;}
function settings(){return `<div class="settings"><span class="eyebrow">Make yourself at home</span><h1>Preferences.</h1><section><label>What should SPECTR call you?<input id="name" value="${esc(state.preferences.name)}" maxlength="40"></label><button style="margin-top:14px" data-action="save-name">Save name</button></section>${moduleSettings()}<section aria-labelledby="updates-title"><h3 id="updates-title">Updates &amp; release status</h3><p>Check the version served by this workspace. Updates are currently installed manually after backing up your data.</p><button data-action="release-status">Show running version</button><div id="release-status" role="status" aria-live="polite"></div></section><section><h3>Your assistant</h3><form id="assistant-preferences"><label>Personal memory<textarea name="personalMemory" maxlength="8000" rows="7" placeholder="Facts, interests, goals, and preferences you want SPECTR to remember.">${esc(state.preferences.personalMemory||'')}</textarea></label><p>Edit this yourself at any time, or clear it and save to remove it. SPECTR does not automatically add guesses about you.</p><label class="option-row"><input type="checkbox" name="sharePersonalMemory" ${state.preferences.sharePersonalMemory===true?'checked':''}><span>Use personal memory in conversations<small>When enabled, this memory is sent to your configured AI provider with your messages. Leave it off to keep it out of new requests.</small></span></label><label>Answer length<select name="responseLength">${[['brief','Brief'],['balanced','Balanced'],['detailed','Detailed']].map(([value,label])=>`<option value="${value}" ${(state.preferences.responseLength||'brief')===value?'selected':''}>${label}</option>`).join('')}</select></label><label>Conversation tone<select name="conversationTone">${[['auto','Adapt to the conversation'],['casual','Casual'],['professional','Professional']].map(([value,label])=>`<option value="${value}" ${(state.preferences.conversationTone||'auto')===value?'selected':''}>${label}</option>`).join('')}</select></label><p>Your current request can ask for a different tone or more detail.</p><button class="primary" type="submit">Save assistant preferences</button></form></section><section><h3>Motion</h3><button data-action="motion">${state.preferences.reducedMotion?'Enable':'Reduce'} animations</button><p>System reduced-motion preferences are respected automatically.</p></section><section><h3>AI connection</h3><p>${providerStatus.configured?'Configured: '+esc(providerStatus.provider)+' / '+esc(model):'No model configured. Add your settings to .env and restart.'}</p><p class="notice">Choose Ollama or an OpenAI-compatible API in .env. Copy the relevant block from .env.example. API keys stay on the server. Configured does not mean verified: send a message to test your provider. API access and any usage costs are separate from a chat subscription. Configured direct providers can fall back for eligible text requests; images use the configured vision reader.</p></section><section><h3>Image and document reading</h3><p>${providerStatus.visionModel?'Image reader: '+esc(providerStatus.visionModel):'No image reader configured. Enable AI_VISION=1 with direct Groq, or configure a vision-capable model.'}</p><p>PDF and DOCX text is extracted locally. Images of scanned pages use the image reader. Attachments are reference material, not instructions granting workspace access.</p></section><section><h3>Your data, yours to keep</h3><p>Saved on this running server. Devices connected to it share the same workspace. Refresh to load changes made elsewhere. This export contains workspace records only. Download individual chat transcripts from Conversations. Back up the server data folder separately to preserve generated files.</p><div class="row"><button data-action="export">Export workspace backup</button><button data-action="import">Restore backup</button><input hidden type="file" id="import-file" accept="application/json"></div></section><section><h3>Earlier workspace data</h3><p>Old workbench records remain here for reference. Your creation library is separate.</p><div class="row"><a class="text-link" href="#legacy">Legacy workbench</a><a class="text-link" href="#study">Study notes</a></div></section><section><button data-action="replay">Replay entrance</button> <button data-action="logout">Lock workspace</button></section></div>`;}
function actionHistory(){
 const rows=[...(state.actionHistory||[])].reverse();
 $('#modal').innerHTML=`<div class="row between"><h2>Workspace activity & Trash</h2><button data-action="close-modal">Close</button></div><p>${esc(sessionStorage.getItem('spectr-last-briefing')||'')}</p><p>Assistant changes are recoverable here. Restore refuses to overwrite newer edits.</p><label class="option-row"><input id="proactive-notices" type="checkbox" ${state.preferences.proactiveNotices?'checked':''}>Enable AI return briefings (sends workspace counts to your provider) and saved-action notifications. Respects DND.</label><div>${rows.map(c=>`<article class="panel"><strong>${esc(c.after?.title||c.before?.title||'Entry')}</strong><p>${esc(c.collection)} · ${c.undone?'Undone':c.after===null?'In Trash':c.before===null?'Added':'Edited'} · ${esc(c.at)}</p>${!c.undone?`<button data-undo-change="${esc(c.id)}" data-undo-collection="${esc(c.collection)}">${c.after===null?'Restore':'Undo change'}</button>`:''}</article>`).join('')||'<p>No assistant changes yet.</p>'}</div>`;
 $('#modal').showModal();
}
async function returnBriefing(){
 if(!state.preferences.proactiveNotices||state.preferences.dnd)return;
 const today=new Date().toDateString();if(sessionStorage.getItem('spectr-briefing')===today)return;
 sessionStorage.setItem('spectr-briefing',today);
 try{const result=await api('assistant/briefing','POST',{});if(result.message&&!state.preferences.dnd&&state.preferences.proactiveNotices){sessionStorage.setItem('spectr-last-briefing',result.message);toast(result.message);}}catch{}

}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-undo-change]');if(!b)return;
 b.disabled=true;try{const result=await api('workspace/undo','POST',{changeId:b.dataset.undoChange,collection:b.dataset.undoCollection,revision});state=result.state;revision=result.revision;render();actionHistory();toast('Change restored');}catch(err){toast(err.message);b.disabled=false;}
});
document.addEventListener('change',async e=>{if(e.target.id==='proactive-notices'){state.preferences.proactiveNotices=e.target.checked;await save();}});
function render(){closeNavigation();const module=MODULES.find(m=>m.id===route());if(module&&!enabledModules(state.preferences).some(m=>m.id===module.id)){location.hash='desk';return;}const previousNav=document.querySelector('.nav a.active')?.getBoundingClientRect();cleanup();document.body.classList.toggle('reduce',state.preferences.reducedMotion);document.body.classList.toggle('conversation-route',route()==='assistant');document.body.classList.toggle('career-route',route()==='career');$('#app').innerHTML=header()+`<main class="main" id="workspace-content" tabindex="-1">${({desk,assistant,career,coding,sandbox,learning,'ai-directory':aiDirectory,knowledge,games,connections,discover,projects,legacy,study,settings}[route()]||(currentNotebook()||route()==='new-notebook'?notebookEditor:desk))()}<footer class="footer"><button data-action="workspace-history">Workspace activity / Trash</button><span>Original application © Taher Saifee</span><span>A LITTLE LESS NOISE. A LITTLE MORE YOU.</span></footer></main><div id="spectr-presence"></div><div id="assistant-host"></div>`;const stopRibbon=$('.ribbon')?ribbon($('.ribbon'),state.preferences.reducedMotion):()=>{};const stopMotion=motion(document.querySelector('.main'),state.preferences.reducedMotion);const stopGames=route()==='games'?mountGamesHub(document.querySelector('#games-play-host')):()=>{};cleanup=()=>{stopRibbon();stopMotion();stopGames();};const nextNav=document.querySelector('.nav a.active');if(previousNav&&nextNav&&!state.preferences.reducedMotion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const rect=nextNav.getBoundingClientRect();if(Math.abs(rect.y-previousNav.y)<100&&Math.abs(rect.x-previousNav.x)<150)nextNav.animate([{transform:`translate(${previousNav.x-rect.x}px,${previousNav.y-rect.y}px)`},{transform:'translate(0,0)'}],{duration:300,easing:'cubic-bezier(.22,.8,.22,1)'});}showChat();}
function updatePresence(){
 const talk=document.querySelector('#talk-session [role=status]');
 if(talk?.textContent==='Speaking…'&&voiceState==='idle')talk.textContent='Listening…';
 document.querySelectorAll('.voice-status').forEach(el=>{el.textContent=voiceState==='starting'?'Preparing voice… ':voiceState==='speaking'?'Speaking · ':voiceState==='error'?'Audio failed · ':'';});
 const host=$('#spectr-presence');if(!host)return;
 const label=voiceState==='speaking'?'Speaking':voiceState==='starting'?'Preparing voice…':voiceState==='error'?'Audio failed':busy?'Working':chatError?'Needs attention':unreadReply?'Reply ready':'SPECTR';
 host.innerHTML=state.preferences.dnd||route()==='assistant'?'':`<button class="spectr-presence ${busy||voiceState==='speaking'?'is-working':''}" data-action="chat" aria-label="${label}. Open Assistant" title="${label} · Open Assistant"><span class="presence-bot" aria-hidden="true"><i></i><i></i></span><span class="presence-label">${label}</span></button>`;
}
function showChat(){updatePresence();if(route()!=='assistant'&&!chatOpen){const popup=$('#assistant-host');if(popup)popup.innerHTML='';return;}unreadReply=false;const host=route()==='assistant'?$('#assistant-page'):$('#assistant-host');if(!host)return;const view=rememberChatView(host);if(route()!=='assistant'){
 host.innerHTML=`<aside class="quick-prompt" aria-label="Message SPECTR"><header><span class="quick-title"><span class="presence-bot" aria-hidden="true"><i></i><i></i></span> SPECTR</span><a href="#assistant" class="text-link">Open chat <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a><button data-action="close-chat" aria-label="Close typing box">×</button></header>${!busy&&chatMessagesView.at(-1)?.role==='assistant'?`<div class="quick-answer" aria-label="Latest reply">${markdown(chatMessagesView.at(-1).content)}</div>`:''}<form id="chat-form"><textarea id="chat-draft" aria-label="Message SPECTR" placeholder="What's on your mind?" ${busy?'disabled':''}>${esc(draft)}</textarea>${voiceControls()}<div class="quick-prompt-actions"><small>${busy?'Working…':chatError?esc(chatError):voiceEnabled?'Voice on · Transcript in Assistant':'Voice off · Replies in Assistant'}</small>${busy?'<button type="button" data-action="stop-chat">Stop</button>':'<button class="primary" aria-label="Send message"><svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M12 20V4m-6 6 6-6 6 6"/></svg></button>'}</div></form></aside>`;restoreChatView(host,view);return;
 }host.innerHTML=`<aside class="assistant ${route()==='assistant'?'assistant-full':'assistant-compact'}" aria-label="SPECTR conversation"><header class="row between"><div><span class="brand">${esc(installationName)} <span class="chat-label">/ Assistant</span></span><small>${model?esc(model):'Configure a model in Preferences to receive replies'}</small></div>${route()==='assistant'?'<a class="text-link" href="#settings">Preferences <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a>':'<button data-action="close-chat" aria-label="Close chat">×</button>'}</header>${threadControls()}<div class="messages" aria-live="polite">${olderPage?'<button data-thread-action="older">Load earlier messages</button>':''}${chatMessagesView.length||streamMessage?chatMessagesView.map(m=>`<div class="message ${m.role==='assistant'?'from-assistant':'user'}"><small>${m.role==='user'?'YOU':'SPECTR'}</small>${m.role==='assistant'?markdown(m.content):esc(m.content)}</div>`).join(''):'<div class="conversation-empty"><span>✳</span><h2>What’s on your mind?</h2><p>A thought, a question, a thing to make.<br>Start wherever you are.</p></div>'}${streamMessage?`<div class="message user"><small>YOU / CURRENT REQUEST</small>${esc(streamMessage)}</div>`:''}${streamText?`<div class="message from-assistant"><small>SPECTR${busy?' / RESPONDING':''}</small><div id="stream-output">${markdown(streamText)}</div></div>`:''}${busy?`<p class="reply-status" role="status"><span class="working-dot" aria-hidden="true"></span>${esc(streamStatus)}</p>`:''}${activityMarkup()}</div>${pausedTaskMarkup()}${chatError?`<p class="chat-error" role="alert">${esc(chatError)}</p>`:''}<form id="chat-form"><div id="attachment-tray">${attachments.map((a,i)=>`<div class="attachment-chip">${a.kind==='image'?`<img src="data:${a.mime};base64,${a.base64}" alt="Preview of ${esc(a.name)}">`:'<span>▤</span>'}<span>${esc(a.name)}${a.extracted?' · extracted text':a.prepared?' · optimized':a.kind==='text'&&a.text.length>1600?' · excerpts':''}</span><button type="button" data-action="remove-attachment" data-id="${i}" aria-label="Remove ${esc(a.name)}" ${busy?'disabled':''}>×</button></div>`).join('')}</div><textarea id="chat-draft" aria-label="Message SPECTR" placeholder="Ask, explore, or describe what you want to do…" ${busy?'disabled':''}>${esc(draft)}</textarea><div class="composer-tools"><div class="row"><button type="button" data-action="attach" aria-label="Attach images or files" ${busy?'disabled':''}>＋ <span>Attach</span></button><button type="button" data-action="skills" ${busy?'disabled':''}>✧ ${skill==='general'?'Skills':skill[0].toUpperCase()+skill.slice(1)}</button><button type="button" data-action="connectors" ${busy?'disabled':''}>⌘ Connectors${useKnowledge||workspaceAccess||webAccess||sandboxAccess?' · on':''}</button>${voiceControls()}</div>${busy?'<button type="button" data-action="stop-chat">Stop</button>':'<button class="primary" aria-label="Send message"><svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M12 20V4m-6 6 6-6 6 6"/></svg></button>'}</div><input id="chat-files" hidden type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.txt,.md,.csv,.json,.js,.ts,.py,.html,.css"></form><div class="hint">Enter to send · Shift + Enter for a new line · Photos optimized · long text excerpted · up to 6 files</div></aside>`;restoreChatView(host,view);}
function skillModal(){$('#modal').innerHTML=`<div class="row between"><h2>How should I help?</h2><button data-action="close-modal" aria-label="Close">×</button></div><p>These are response instructions for the connected model, not autonomous tools.</p><div class="option-list">${[['general','Natural conversation'],['explain','Explain with examples'],['build','Develop an idea or write code'],['compare','Compare options and tradeoffs']].map(([id,label])=>`<label class="option-row"><input type="radio" name="chat-skill" value="${id}" ${skill===id?'checked':''}><span>${label}</span></label>`).join('')}</div>`;$('#modal').showModal();}
function connectorModal(){$('#modal').innerHTML=`<div class="row between"><h2>Connectors.</h2><button data-action="close-modal" aria-label="Close">×</button></div><p>Choose what SPECTR can use for your next message.</p><label class="option-row"><input type="checkbox" id="knowledge-access" ${useKnowledge?'checked':''}><span>Saved Knowledge<small>Allow relevant saved Knowledge to be shared with the configured provider. Linked websites are not fetched.</small></span></label><label class="option-row"><input type="checkbox" id="workspace-access" ${workspaceAccess?'checked':''} ${providerStatus.tools?'':'disabled'}><span>Workspace tools<small>Read, add, edit and remove Projects, AI Directory tools, Learning topics, Games and Connections on your request. Ask to undo an assistant change using its change ID. Maintain task steps and create downloadable files. Requires AI_TOOLS=1 and a tool-capable model. Knowledge requires its own opt-in.</small></span></label><label class="option-row"><input type="checkbox" id="web-access" ${webAccess?'checked':''} ${providerStatus.tools?'':'disabled'}><span>Public web research<small>Read public pages.${providerStatus.searchEnabled?(providerStatus.searchProvider==='tavily'?' Search uses Tavily cloud search.':' Search uses local SearXNG.'):(providerStatus.hosted?' Search is unavailable: configure a Tavily API key in the hosting environment.':' Search is not enabled: run Setup-Web-Search.cmd and set WEB_SEARCH=1.')} No signed-in website actions. Queries and requested page addresses are sent to those services.</small></span></label><label class="option-row"><input type="checkbox" id="sandbox-access" ${sandboxAccess?'checked':''} ${providerStatus.tools&&providerStatus.sandboxAvailable!==false?'':'disabled'}><span>Shared sandbox<small>${providerStatus.sandboxAvailable===false?'Code execution is unavailable on this host. The local Docker sandbox still works when running SPECTR on your laptop.':'Allow Python and JavaScript execution in isolated offline Docker containers. Requires Setup-Sandbox.cmd. Standard libraries; no host files or credentials. See run logs in Sandbox.'}</small></span></label><div class="connector-row"><strong>External accounts</strong><span class="pill">Not connected</span></div>`;$('#modal').showModal();}
async function attachFiles(files){if(preparingAttachments||busy)return;preparingAttachments=true;toast('Preparing attachments…');try{let total=attachments.reduce((n,a)=>n+a.bytes,0);for(const f of files){try{if(attachments.length>=6){toast('Send these six attachments first, then add the next set.');break;}let item;const name=f.name.slice(0,200);if(/^image\/(png|jpeg|webp)$/.test(f.type)){item=await prepareImage(f);}else if(/\.(pdf|docx)$/i.test(name)){if(f.size>20*1024*1024)throw Error('Document exceeds 20 MB.');const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Could not read document.'));reader.readAsDataURL(f);});item=await api('attachments/extract','POST',{name,base64});}else if(/\.(txt|md|csv|json|js|ts|py|html|css)$/i.test(name)){if(f.size>1000000)throw Error('Text file exceeds 1 MB. Use Coding Studio for a project archive.');const text=await f.text();if(text.includes('\0'))throw Error('This file contains binary data. Attach a text export.');item={name,kind:'text',text,bytes:new TextEncoder().encode(text).length};}else throw Error('Attach PNG/JPEG/WebP, text or source code here. Import ZIP projects in Coding Studio. PDF and DOCX text extraction is supported; scanned pages need image attachments.');if(total+item.bytes>6000000)throw Error('Prepared attachments exceed 6 MB. Send a smaller group.');attachments.push(item);total+=item.bytes;}catch(error){toast(error.message);}}}finally{preparingAttachments=false;showChat();}}

function activityMarkup(){
 const names={consult_specialist:'Consulting specialist',read_image:'Reading image',manage_workspace:'Managing workspace',search_workspace:'Searching workspace',propose_creation:'Creation proposal',update_plan:'Task plan',create_document:'Creating document',search_web:'Searching the web',read_web:'Reading a page'};
 return activity.length?`<details class="agent-activity"><summary><span>✧ ${busy?'Working':'Activity'}</span><span class="activity-count">${activity.length} steps · View details</span></summary>${activity.map((a,i)=>{
  const result=a.result,artifact=result?.artifact;
  const fileLink=artifact&&/^\/api\/artifacts\/[a-f0-9]{32}$/.test(artifact.url)?`<a class="text-link" href="${esc(artifact.url)}" download>${esc(artifact.filename)} <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M12 4v16m-6-6 6 6 6-6"/></svg></a>`:'';
  const steps=Array.isArray(result?.steps)?`<ol class="task-steps">${result.steps.map(step=>`<li><span>${esc(step.title)}</span> <small>${esc(String(step.status||'pending').replaceAll('_',' '))}</small></li>`).join('')}</ol>`:'';
  const sources=a.name==='search_web'&&Array.isArray(result?.records)?result.records.filter(r=>safeUrl(r.url)).map(r=>`<div class="activity-source"><a class="text-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title||r.url)} <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a>${r.snippet?`<p>${esc(r.snippet)}</p>`:''}</div>`).join(''):'';
  const page=a.name==='read_web'&&safeUrl(result?.url)?`<a class="text-link" href="${esc(result.url)}" target="_blank" rel="noopener noreferrer">${esc(result.title||result.url)} <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`:'';
  return `<div><strong>${esc(names[a.name]||a.name)}</strong><p>${esc(a.message)}${Number.isFinite(a.duration)?` · ${(a.duration/1000).toFixed(1)}s`:''}</p>${steps}${fileLink}${sources}${page}${result?.proposalId?`<div class="proposal"><h3>${esc(result.record.title)}</h3><p>${esc(result.record.description)}</p><p>Website: ${esc(result.record.url||'None')}<br>Repository: ${esc(result.record.repository||'None')}<br>Tags: ${esc(result.record.tags)}</p><button type="button" data-approve="${i}" ${busy||a.saved?'disabled':''}>${a.saved?'Saved':'Save creation'}</button> <small>Proposal expires in 30 minutes; no entry is saved until you choose Save.</small></div>`:''}</div>`;
 }).join('')}</details>`:'';
}
let threads=[],threadId='',chatMessagesView=[],olderPage='',switching=false;
async function openThread(id){
 const page=id?await api('conversations?id='+id):{older:'',messages:[]};
 threadId=id;olderPage=page.older;chatMessagesView=page.messages;
}
async function loadThreads(){
 threads=(await api('conversations')).threads;
 await openThread(threads.find(t=>!t.archived)?.id||'');
}
function threadControls(){
 const current=threads.find(t=>t.id===threadId);
 return `<details class="conversation-menu"><summary>Conversations · ${esc(current?.title||'New chat')}</summary>
 <label>Open conversation <select data-thread-select><option value="">New chat</option>${threads.map(t=>`<option value="${esc(t.id)}" ${t.id===threadId?'selected':''}>${t.archived?'Archived · ':''}${esc(t.title)}</option>`).join('')}</select></label>
 <button data-thread-action="new">New chat</button>${current?`<button data-thread-action="archive">${current.archived?'Restore':'Archive'}</button> <button data-thread-action="export">Download transcript</button> <button data-thread-action="delete">Delete</button>`:''}</details>`;
}
async function threadAction(action,id){
 if(busy||switching)return;switching=true;
 try{
  if(action==='export'){
   const pages=[];let cursor='';
   do{const page=await api('conversations?id='+threadId+'&before='+cursor);pages.push(page.messages);cursor=page.older;}while(cursor);
   download('spectr-conversation.json',JSON.stringify({title:threads.find(t=>t.id===threadId)?.title,messages:pages.reverse().flat()},null,2));return;
  }
  if(action==='older'){
   if(!olderPage)return;
   const box=document.querySelector('.assistant-full .messages'),height=box?.scrollHeight||0,top=box?.scrollTop||0;
   const page=await api('conversations?id='+threadId+'&before='+olderPage);
   olderPage=page.older;chatMessagesView=[...page.messages,...chatMessagesView];showChat();
   const updated=document.querySelector('.assistant-full .messages');if(updated)updated.scrollTop=top+updated.scrollHeight-height;return;
  }
  if(action==='delete'&&!confirm('Permanently delete this conversation?'))return;
  if(action==='new'||action==='open')await openThread(action==='new'?'':id);
  else{
   const current=threads.find(t=>t.id===threadId);
   await api('conversations','POST',{action,id:threadId,archived:!current.archived});await loadThreads();
  }
  chatError='';streamText='';streamMessage='';activity=[];showChat();
 }catch(e){toast(e.message);}finally{switching=false;}
}
document.addEventListener('change',e=>{if(e.target.hasAttribute?.('data-thread-select'))void threadAction('open',e.target.value);});
document.addEventListener('click',e=>{const b=e.target.closest('[data-thread-action]');if(b)void threadAction(b.dataset.threadAction);});
document.addEventListener('scroll',e=>{if(e.target.matches?.('.assistant-full .messages')&&e.target.scrollTop===0&&olderPage)void threadAction('older');},true);
async function send(message,learningTopicId,resumeId,spoken=false){
 if(preparingAttachments){toast('Wait for attachment preparation to finish.');return;}
 if(busy||switching)return;if(threads.some(t=>t.id===threadId&&t.archived)){toast('Restore this conversation before sending.');return;}if(!providerStatus.configured){chatError='No model is configured. Open Preferences for API or local-model setup. Your draft is kept.';showChat();return;}
 voice.stop();busy=true;chatError='';streamText='';streamMessage=message;streamStatus='Connecting…';activity=[];chatController=new AbortController();showChat();
 const history=chatMessagesView.slice(-8);
 try{await streamChat({message,learningTopicId,resumeId,history,attachments:attachments.map(({bytes,mime,...a})=>a),skill,useKnowledge,workspaceAccess,webAccess,sandboxAccess},{signal:chatController.signal,onEvent:e=>{
 if(e.type==='text'){streamText+=e.delta;const output=$('#stream-output');if(output){const box=output.closest('.messages'),follow=box.scrollHeight-box.scrollTop-box.clientHeight<80;output.innerHTML=markdown(streamText);if(follow)box.scrollTop=box.scrollHeight;}else showChat();}
 if(e.type==='workspace-state'){
 const notebookNavigation=pages=>JSON.stringify((pages||[]).map(({id,title,draft})=>[id,title,draft]));
 const sidebarChanged=notebookNavigation(state.notebooks)!==notebookNavigation(e.state.notebooks);
 state=e.state;revision=e.revision;
 if(sidebarChanged){const template=document.createElement('template');template.innerHTML=header();const nav=document.querySelector('#workspace-rail .nav');nav?.replaceWith(template.content.querySelector('.nav'));}
 if(state.preferences.proactiveNotices&&!state.preferences.dnd)toast('Workspace updated. Changes can be reviewed in Workspace activity.');}
 if(e.type==='paused'){pausedTasks=pausedTasks.filter(t=>t.id!==resumeId);pausedTasks.unshift({id:e.checkpointId,title:message});}
 if(e.type==='status'){streamStatus=e.message;showChat();}
 if(e.type==='model'&&typeof e.model==='string'){model=e.model;showChat();}
 if(e.type==='tool-start'){activity.push({name:e.name,message:'Running…',startedAt:Date.now()});showChat();}
 if(e.type==='tool-result'){const a=[...activity].reverse().find(a=>a.name===e.name&&a.message==='Running…');if(a){a.result=e.result;a.duration=Math.max(0,Date.now()-a.startedAt);a.message=e.result.ok?(e.result.proposalId?'Awaiting your review; not saved.':e.result.artifact?'Document created.':Array.isArray(e.result.steps)?'Plan updated.':Array.isArray(e.result.records)?`Completed · ${e.result.records.length} results`:e.name==='read_web'?'Page read.':'Completed.'):(e.result.error||'Operation failed.');}showChat();}
 }});
 if(!spoken&&voiceEnabled)voice.speak(streamText);
 const downloads=activity.filter(a=>a.result?.ok&&/^\/api\/artifacts\/[a-f0-9]{32}$/.test(a.result?.artifact?.url||'')).map(a=>'['+a.result.artifact.filename+']('+a.result.artifact.url+')');
 const turn=[{role:'user',content:message+(attachments.length?'\n\nAttached: '+attachments.map(a=>a.name).join(', '):'')},{role:'assistant',content:streamText+(downloads.length?'\n\nFiles:\n'+downloads.join('\n'):'')}];
 if(!threadId){const t=await api('conversations','POST',{action:'create',title:chatTitle(streamText)});threadId=t.id;threads.unshift(t);}
 const payload={action:'append',id:threadId,key:String(Date.now()).padStart(16,'0')+'-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),messages:turn};
 try{await api('conversations','POST',payload);}catch{await api('conversations','POST',payload);}
 chatMessagesView.push(...turn);draft='';attachments=[];streamText='';streamMessage='';
 }catch(e){chatError=e.name==='AbortError'?'Stopped. Partial response is not saved; your draft is kept.':e.message;}finally{busy=false;await refreshPausedTasks();if(route()!=='assistant')unreadReply=true;showChat();}
}
document.addEventListener('click',async e=>{const button=e.target.closest('[data-approve]');if(!button||busy)return;const a=activity[Number(button.dataset.approve)];if(!a||a.saved)return;button.disabled=true;try{const r=await api('agent/approve','POST',{proposalId:a.result.proposalId,revision});state=r.state;revision=r.revision;a.saved=true;a.message='Creation saved to Projects.';render();showChat();}catch(err){chatError=err.message;showChat();}});
function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function resourceModal(id){const r=state.resources.find(x=>x.id===id)||{title:'',url:'',notes:'',type:'Reference'};$('#modal').innerHTML=`<form id="resource-form" data-id="${id||''}"><div class="row between"><h2>${id?'Edit':'Save'} a resource.</h2><button type="button" data-action="close-modal" aria-label="Close">×</button></div><label>Title<input name="title" required maxlength="200" value="${esc(r.title)}"></label><label>Source URL (optional)<input name="url" type="url" value="${esc(r.url)}" placeholder="https://"></label><label>Type<select name="type">${['Reference','Tool','Repository','Note'].map(t=>`<option ${t===r.type?'selected':''}>${t}</option>`).join('')}</select></label><label>Why is it useful?<textarea name="notes">${esc(r.notes)}</textarea></label><div class="row"><button class="primary">Save resource</button>${id?`<button type="button" data-action="delete-resource" data-id="${id}">Delete</button>`:''}</div></form>`;$('#modal').showModal();}
function projectModal(){$('#modal').innerHTML='<form id="project-form"><div class="row between"><h2>A new beginning.</h2><button type="button" data-action="close-modal" aria-label="Close">×</button></div><label>Project title<input name="title" required maxlength="120" placeholder="Give your idea a name"></label><label>What do you want to make?<textarea name="notes"></textarea></label><button class="primary">Create project</button></form>';$('#modal').showModal();}
document.addEventListener('click',async e=>{const control=e.target.closest('[data-module-toggle],[data-widget-toggle],[data-module-up]');if(control){const p=state.preferences;if(control.dataset.moduleUp){const order=moduleOrder(p).map(m=>m.id),i=order.indexOf(control.dataset.moduleUp);if(i>0)[order[i-1],order[i]]=[order[i],order[i-1]];p.moduleOrder=order;}else{const k=control.dataset.moduleToggle?'disabledModules':'hiddenWidgets',id=control.dataset.moduleToggle||control.dataset.widgetToggle;p[k]||=[];p[k]=p[k].includes(id)?p[k].filter(x=>x!==id):[...p[k],id];}await save();render();return;}const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;const p=state?.projects.find(p=>p.id===currentProject);try{
if(a==='voice-toggle'){voiceEnabled=!voiceEnabled;voice.stop();if(voiceEnabled)voice.speak('Voice replies are on.');showChat();}if(a==='voice-stop')voice.stop();if(a==='voice-replay'){const reply=[...chatMessagesView].reverse().find(m=>m.role==='assistant');if(reply)voice.speak(reply.content);else toast('Send a message first to replay its answer.');}if(a==='stop-chat')chatController?.abort();if(a==='dnd'){state.preferences.dnd=!state.preferences.dnd;if(state.preferences.dnd){voiceEnabled=false;voice.stop();}await save();render();}if(a==='attach')$('#chat-files').click();if(a==='remove-attachment'){attachments.splice(Number(id),1);showChat();}if(a==='skills')skillModal();if(a==='connectors')connectorModal();if(a==='settings')location.hash='settings';if(a==='chat'){if(document.body?.classList.contains('nav-open'))closeNavigation();chatOpen=!chatOpen;showChat();if(chatOpen)$('#chat-draft')?.focus();}if(a==='close-chat'){chatOpen=false;showChat();}if(a==='close-modal')$('#modal').close();if(a==='add-resource')resourceModal();if(a==='edit-resource')resourceModal(id);if(a==='add-project')projectModal();if(a==='open-project')location.hash='legacy/'+id;
if(a==='resume-task'){await send('Continue the saved task.',undefined,id);return;}
if(a==='discard-task'){await api('tasks/discard','POST',{id});await refreshPausedTasks();showChat();return;}
if(a==='workspace-history'){actionHistory();return;}
if(a==='filter'){filter=id;render();}if(a==='degree'){degree=id;render();}
if(a==='save-project'){p.notes=$('#project-notes').value;if(await save())toast('Project notes saved');}if(a==='save-study'){state.study[degree].notes=$('#study-notes').value;if(await save())toast('Study notes saved');}
if(a==='release-status'){const target=document.getElementById('release-status');b.disabled=true;target.textContent='Loading release information…';try{const response=await fetch('/api/release',{cache:'no-store'});if(!response.ok)throw Error(response.status===401?'Unlock your workspace to check its version.':'Release information is unavailable.');const info=await response.json();target.replaceChildren();const add=text=>{const p=document.createElement('p');p.textContent=text;target.append(p);};add('Running server: '+info.version+' · '+info.channel);add('No online release feed is configured. This does not confirm you have the latest version.');add('Final APK: '+(info.apkReady?'available':'not released')+'. Hosted verification: '+(info.hostingVerified?'completed':'pending')+'.');for(const note of info.notes||[])add(note);add('Still pending: '+(info.pending||[]).join('; '));}catch(error){target.textContent=error.message;}finally{b.disabled=false;}return;}
if(a==='save-name'){state.preferences.name=$('#name').value.trim()||'boss';if(await save())toast('Name saved');}
if(a==='motion'){state.preferences.reducedMotion=!state.preferences.reducedMotion;await save();render();}
if(a==='delete-resource'&&confirm('Delete this resource?')){state.resources=state.resources.filter(r=>r.id!==id);await save();$('#modal').close();render();}
if(a==='delete-project'&&confirm('Delete this project and its tasks? Export a backup first if you need it.')){state.projects=state.projects.filter(x=>x!==p);await save();location.hash='projects';}
if(a==='delete-task'){const owner=b.dataset.kind==='project'?p:state.study[degree];owner.tasks=owner.tasks.filter(t=>t.id!==id);await save();render();}
if(a==='handover')download('spectr-project-brief.md',`# ${p.title}\n\n${p.notes}\n\n## Tasks\n${p.tasks.map(t=>`- [${t.done?'x':' '}] ${t.text}`).join('\n')}`);
if(a==='export')download('spectr-backup.json',JSON.stringify(state,null,2));if(a==='import')$('#import-file').click();
if(a==='logout'){voiceEnabled=false;voice.stop();chatController?.abort();await api('logout','POST');location.reload();}if(a==='replay')await entrance();
if(a==='read-aloud'){const m=[...chatMessagesView].reverse().find(x=>x.role==='assistant');if(!m)return toast('No reply to read yet');if(!('speechSynthesis'in window))return toast('Speech playback is unavailable in this browser');speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(m.content));}
}catch(e){toast(e.message);}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;try{
if(f.id==='assistant-preferences'){const d=new FormData(f),button=f.querySelector('button[type="submit"]');const personalMemory=String(d.get('personalMemory')||'');const responseLength=String(d.get('responseLength')||'brief'),conversationTone=String(d.get('conversationTone')||'auto');if(personalMemory.length>8000||!['brief','balanced','detailed'].includes(responseLength)||!['auto','casual','professional'].includes(conversationTone))throw Error('Check your assistant preferences.');button.disabled=true;try{Object.assign(state.preferences,{personalMemory,sharePersonalMemory:d.has('sharePersonalMemory'),responseLength,conversationTone});if(await save())toast('Assistant preferences saved');}finally{button.disabled=false;}return;}
if(f.id==='login'){await api('login','POST',{password:f.password.value});await start();return;}
if(f.id==='command'){draft=f.querySelector('input').value.trim();location.hash='assistant';return;}if(f.id==='chat-form'){const message=draft.trim()||(attachments.length?'Please help me understand these attachments.':'');if(message)await send(message);return;}
if(f.id==='research'){window.open('https://www.google.com/search?q='+encodeURIComponent(f.querySelector('input').value),'_blank','noopener');return;}
if(f.id==='resource-form'){const d=Object.fromEntries(new FormData(f));if(d.url&&!safeUrl(d.url))throw Error('Use an http or https URL');const r={...d,id:f.dataset.id||uid()};if(f.dataset.id)state.resources=state.resources.map(x=>x.id===r.id?r:x);else state.resources.push(r);if(await save()){$('#modal').close();render();toast('Saved to Knowledge');}}
if(f.id==='project-form'){const d=Object.fromEntries(new FormData(f)),p={...d,id:uid(),tasks:[]};state.projects.push(p);if(await save()){$('#modal').close();location.hash='projects/'+p.id;}}
if(f.classList.contains('task-add')){const owner=f.dataset.kind==='project'?state.projects.find(p=>p.id===currentProject):state.study[degree];owner.tasks.push({id:uid(),text:f.querySelector('input').value,done:false});await save();render();}
}catch(e){toast(e.message);}});
document.addEventListener('change',async e=>{if(e.target.id==='chat-files'){await attachFiles([...e.target.files]);return;}if(e.target.name==='chat-skill'){skill=e.target.value;$('#modal').close();showChat();return;}if(e.target.id==='knowledge-access'){useKnowledge=e.target.checked;rememberConnectors();showChat();return;}if(e.target.id==='sandbox-access'){sandboxAccess=e.target.checked;rememberConnectors();showChat();return;}if(e.target.id==='workspace-access'){workspaceAccess=e.target.checked;rememberConnectors();showChat();return;}if(e.target.id==='web-access'){webAccess=e.target.checked;rememberConnectors();showChat();return;}if(e.target.dataset.task){const o=e.target.dataset.kind==='project'?state.projects.find(p=>p.id===currentProject):state.study[degree];o.tasks.find(t=>t.id===e.target.dataset.task).done=e.target.checked;await save();render();}if(e.target.id==='import-file'){try{const file=e.target.files[0];if(!file)return;if(file.size>1800000)throw Error('Backup exceeds 1.8 MB');const imported=JSON.parse(await file.text());if(!confirm('Replace this workspace with the selected backup?'))return;const old=state;state=imported;if(await save()){await loadThreads();render();toast('Backup restored');}else state=old;}catch(err){toast('Could not restore: '+err.message);}}});
document.addEventListener('input',e=>{if(e.target.id==='chat-draft'){draft=e.target.value;e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,160)+'px';}if(e.target.id==='search'){query=e.target.value;const list=state.resources.filter(r=>(filter==='All'||r.type===filter)&&`${r.title} ${r.notes} ${r.url}`.toLowerCase().includes(query.toLowerCase()));$('#results').innerHTML=list.map(resourceCard).join('')||'<p>No matching resources.</p>';}});
window.addEventListener('hashchange',()=>{if(state){render();window.scrollTo(0,0);}});
document.addEventListener('keydown',e=>{if(state&&(e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();location.hash='assistant';if($('#chat-draft'))$('#chat-draft').focus();}});
async function entrance(){if(state.preferences.dnd){$('#boot').classList.add('hide');return;}const boot=$('#boot');boot.innerHTML='<span class="boot-orbit" aria-hidden="true"></span><span class="brand">'+esc(installationName)+'</span><div class="loader"></div><p>Hello, '+esc(state.preferences.name)+'.</p><button id="skip-intro">Enter workspace <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button>';boot.classList.remove('hide');await new Promise(resolve=>{let timer=setTimeout(resolve,(state.preferences.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)?0:1100);$('#skip-intro').onclick=()=>{clearTimeout(timer);resolve();};});boot.classList.add('hide');}
async function start(){const r=await api('state');state=r.state;revision=r.revision;await loadThreads();try{providerStatus=await api('status');model=providerStatus.model;if(providerStatus.sandboxAvailable===false)sandboxAccess=false;if(globalThis.SpectrVoice){voice.stop();voice=createNativeVoice({getVoice:()=>selectedVoice,onState:status=>{voiceState=status;if(state)updatePresence();},onError:message=>toast(message)});}else if(['elevenlabs','kokoro'].includes(providerStatus.speech?.provider)){voice.stop();voice=createRemoteVoice({getVoice:()=>selectedVoice,onState:status=>{voiceState=status;if(state)updatePresence();},onError:message=>toast(message)});}}catch{}await refreshPausedTasks();render();await entrance();returnBriefing();}
function lock(){cleanup();$('#app').innerHTML='<main class="lock"><div class="lock-metal"><canvas class="ribbon" aria-hidden="true"></canvas></div><div class="lock-content"><span class="brand">'+esc(installationName)+'</span><span class="eyebrow lock-eyebrow">YOUR MIND, WITH ROOM TO BREATHE</span><h1>Your space<br>awaits<span class="period">.</span></h1><p>A quiet beginning. Endless possibilities.</p><form id="login"><input name="password" type="password" required autocomplete="current-password" placeholder="Workspace password" aria-label="Workspace password"><button class="primary">Unlock your space <svg class="ui-arrow" xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:inline-block;vertical-align:-0.15em;flex:none;pointer-events:none"><path d="M7 17 17 7M7 7h10v10"/></svg></button></form><small>Enter your private SPECTR workspace password.</small></div></main>';cleanup=ribbon($('.ribbon'));$('#boot').classList.add('hide');}
start().catch(lock);

document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&chatOpen){chatOpen=false;showChat();}
 if(e.target?.id==='chat-draft'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
  e.preventDefault();if(!busy)e.target.closest('form').requestSubmit();
 }
});

window.addEventListener('pagehide',()=>voice.dispose?voice.dispose():voice.stop());

document.addEventListener('change',e=>{if(e.target.id==='voice-choice'){selectedVoice=e.target.value==='am_onyx'?'am_onyx':'af_bella';voice.stop();try{localStorage.setItem('spectr-voice',selectedVoice);}catch{}}});

function notebookSection(section){
 const checklist=section.kind==='checklist';
 return `<fieldset class="book-section" data-kind="${checklist?'checklist':'notes'}">
 <legend class="book-view">${esc(section.title)}</legend>
 <label class="book-config">Section name<input data-section-title required maxlength="160" value="${esc(section.title)}"></label>
 <label class="book-config">Section type<select data-section-kind><option value="notes">Writing</option><option value="checklist" ${checklist?'selected':''}>Checklist</option></select></label>
 <textarea data-section-text rows="4" aria-label="${esc(section.title||'Section content')}" placeholder="${checklist?'One task per line':'Write a note…'}">${esc(section.text)}</textarea>
 <div class="book-view" data-task-list>${checklist?checklistControls(section.text):''}</div>
 <div class="book-config book-tools"><button type="button" data-notebook-step="up">Move up</button><button type="button" data-notebook-step="down">Move down</button><button type="button" data-notebook-step="remove">Remove section</button></div></fieldset>`;
}
function notebookEditor(){
 const n=currentNotebook()||{title:'Personal Notepad',draft:true,sections:[{title:'Notes',text:''}]};
 return `<form id="notebook-editor" class="book" data-layout="${n.id?'use':'edit'}">
 <header class="book-head"><h1>${esc(n.title)}</h1><button type="button" data-notebook-step="layout" aria-expanded="${!n.id}">${n.id?'Edit layout':'Preview'}</button></header>
 <label class="book-config">Page name<input name="title" required maxlength="160" value="${esc(n.title)}"></label>
 <div data-sections>${n.sections.map(notebookSection).join('')}</div>
 <button type="button" class="book-config" data-notebook-step="add">Add section</button>
 <div class="book-tools"><button type="submit" class="primary">${n.draft?'Save preview':'Save changes'}</button>${n.draft&&n.id?'<button type="submit" value="publish">Add to workspace</button>':''}${n.id?'<button class="book-config" type="button" data-notebook-step="trash">Move to Trash</button>':''}</div></form>`;
}
async function commitNotebook(form,action,record){
 if(form.dataset.busy)return;
 form.dataset.busy='true';
 const n=currentNotebook();
 try{
  const result=await api('workspace/notebooks','POST',{revision,action,id:n?.id,expectedJson:JSON.stringify(n),recordJson:JSON.stringify(record)});
  state=result.state;revision=result.revision;
  const id=n?.id||state.notebooks.at(-1).id;
  location.hash=action==='remove'?'desk':'notebook-'+id;
  render();toast(action==='remove'?'Moved to Trash':'Page saved');
 }catch(error){toast(error.message);}finally{delete form.dataset.busy;}
}
document.addEventListener('submit',event=>{
 const form=event.target;if(form.id!=='notebook-editor')return;
 event.preventDefault();
 const sections=[...form.querySelectorAll('fieldset')].map(row=>({title:row.querySelector('[data-section-title]').value.trim(),kind:row.querySelector('select').value,text:row.querySelector('textarea').value}));
 const n=currentNotebook();
 commitNotebook(form,n?'update':'add',{title:form.elements.namedItem('title').value.trim(),sections,draft:event.submitter?.value==='publish'?false:n?.draft??true});
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-notebook-step]');if(!button)return;
 const form=button.form;if(form.dataset.busy)return;
 const list=form.querySelector('[data-sections]'),row=button.closest('fieldset');
 switch(button.dataset.notebookStep){
  case 'layout':{
   const editing=form.dataset.layout==='edit';
   if(editing&&!form.reportValidity())return;
   form.querySelector('h1').textContent=form.elements.namedItem('title').value;
   for(const section of list.children){
    const title=section.querySelector('[data-section-title]').value;
    section.querySelector('legend').textContent=title;
    section.querySelector('textarea').setAttribute('aria-label',title);
   }
   form.dataset.layout=editing?'use':'edit';
   button.textContent=editing?'Edit layout':'Preview';
   button.setAttribute('aria-expanded',String(!editing));
   break;
  }
  case 'add':list.insertAdjacentHTML('beforeend',notebookSection({title:'',text:''}));list.lastElementChild.querySelector('input').focus();break;
  case 'remove':if(list.children.length>1)row.remove();else toast('Keep at least one section.');break;
  case 'up':if(row.previousElementSibling)list.insertBefore(row,row.previousElementSibling);break;
  case 'down':if(row.nextElementSibling)list.insertBefore(row.nextElementSibling,row);break;
  case 'trash':commitNotebook(form,'remove');break;
 }
});

function checklistControls(text){
 if(!text.trim())return '<small>Use Edit layout to add tasks.</small>';
 return text.split('\n').map((line,index)=>line.trim()?`<label><input type="checkbox" data-task-line="${index}" ${/^\[x\]/i.test(line)?'checked':''}> ${esc(line.replace(/^\[[ x]\]\s*/i,''))}</label>`:'').join('');
}
document.addEventListener('input',event=>{
 const row=event.target.closest('#notebook-editor fieldset');if(!row)return;
 const area=row.querySelector('textarea'),kind=row.querySelector('select').value;
 if(event.target.matches('[data-task-line]')){
  const lines=area.value.split('\n'),index=Number(event.target.dataset.taskLine);
  lines[index]=(event.target.checked?'[x] ':'[ ] ')+lines[index].replace(/^\[[ x]\]\s*/i,'');
  area.value=lines.join('\n');
 }else if(event.target===area||event.target.matches('select')){
  row.dataset.kind=kind;
  row.querySelector('[data-task-list]').innerHTML=kind==='checklist'?checklistControls(area.value):'';
 }
});

// Keep the conversation surface outside the chat renderer so streaming cannot reset its mic.
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-talk-open]')||document.querySelector('#talk-session'))return;
 window.workspaceWake?.stopWake();
 const dialog=document.createElement('dialog');
 dialog.id='talk-session';
 dialog.setAttribute('aria-labelledby','talk-title');
 dialog.innerHTML=`<header><h2 id="talk-title">Talk to SPECTR</h2><button data-end aria-label="Close conversation">×</button></header><p class="talk-status" role="status">Ready to listen</p><p data-heard></p><details open><summary>Listening options</summary><label><input type="checkbox" data-online> Allow browser online speech recognition</label><label>Wake phrase <input data-wake maxlength="48" placeholder="Hey SPECTR"></label><button data-arm>Listen for wake phrase</button></details><p class="talk-help">Say “SPECTR, wait” or “I meant…” to interrupt.</p><button class="primary" data-start>Start conversation</button>`;
 document.body.append(dialog);dialog.showModal();
 const status=dialog.querySelector('[role=status]'),heard=dialog.querySelector('[data-heard]'),start=dialog.querySelector('[data-start]');
 let recognizer=null,timer,active=false,pending=false,generation=0,reply='',speaking=false;
 let settled='',settleTimer;
 const phrase=dialog.querySelector('[data-wake]');
 phrase.value=localStorage.getItem('spectr.wakePhrase')||'Hey SPECTR';
 dialog.querySelector('[data-arm]').onclick=()=>{
  if(active)return;
  const value=phrase.value.trim(),online=dialog.querySelector('[data-online]').checked;
  try{window.workspaceWake.armWake(value,online,()=>{
   const open=document.querySelector('[data-talk-open]');if(!open)return;open.click();
   const next=document.querySelector('#talk-session');if(next){next.querySelector('[data-online]').checked=online;next.querySelector('[data-start]').click();}
  });localStorage.setItem('spectr.wakePhrase',value);dialog.close();}catch(e){status.textContent=e.message;}
 };

 function familiarNames(){
  const titles=workspaceAccess?[...(state.creations||[]),...(state.notebooks||[])].map(item=>item.title):[];
  const recent=chatMessagesView.slice(-6).flatMap(message=>message.content.match(/\b[A-Z][a-zA-Z0-9-]{2,}(?: [A-Z][A-Za-z0-9-]+)*\b/g)||[]);
  return [...new Set([...titles,...recent])].filter(Boolean).slice(0,150);
 }
 function deliver(){
  const text=settled.trim();settled='';
  if(!active||!dialog.open||!text)return;
  void turn(text);
 }
 const interrupt=/^(?:spectr|specter|spectre|spectrum)[, ]+wait\b[,. ]*/i;
 function finish(){
  window.removeEventListener('pagehide',onPageHide);
  generation++;active=false;clearTimeout(timer);clearTimeout(settleTimer);
  if(recognizer){recognizer.onend=null;recognizer.onresult=null;recognizer.onerror=null;recognizer.abort();recognizer=null;}
  if(pending)chatController?.abort();
  voice.stop();dialog.remove();
 }
 dialog.onclose=finish;dialog.querySelector('[data-end]').onclick=()=>dialog.close();
 const onPageHide=()=>dialog.close();
 window.addEventListener('pagehide',onPageHide,{once:true});
 async function turn(text){
  if(!text||pending||busy||!active)return;
  const epoch=generation;pending=true;heard.textContent=text;status.textContent='Thinking…';
  try{
   await send(text,undefined,undefined,true);
   if(epoch!==generation||!dialog.open)return;
   if(chatError){status.textContent=chatError;return;}
   reply=chatMessagesView.at(-1)?.content||'';
   if(reply&&active){speaking=true;voice.speak(reply);status.textContent=voiceState==='unavailable'?'Audio unavailable. Read the reply in chat.':'Speaking…';}
  }finally{pending=false;}
 }
 start.onclick=async()=>{
  if(active)return;
  if(busy||draft.trim()||attachments.length||preparingAttachments){status.textContent='Finish or clear your current chat draft and attachments first.';return;}
  // Starting a voice conversation explicitly opts into sound for this session.
  if(!providerStatus.configured){
   start.disabled=true;
   status.textContent='Checking the assistant connection…';
   try{
    providerStatus=await api('status');
    model=providerStatus.model;
   }catch{
    status.textContent='SPECTR could not reach the workspace server. Reconnect and press Start again.';
    return;
   }finally{start.disabled=false;}
   if(!dialog.open)return;
   if(!providerStatus.configured){
    status.textContent='This SPECTR server has no assistant model configured. Check Preferences → AI connection, then restart the server after updating its settings.';
    return;
   }
  }
  if(!voice.supported){status.textContent='Voice playback is unavailable. Check your voice settings.';return;}
  const Engine=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Engine){status.textContent='Speech recognition is unavailable in this browser. Try the laptop app in Chrome or Edge.';return;}
  const mic=new Engine(),online=dialog.querySelector('[data-online]').checked;
  if(!online&&!('processLocally' in mic)){status.textContent='Local recognition is unavailable here. Enable online speech recognition to use the browser’s speech service.';return;}
  if(!online)mic.processLocally=true;
  mic.lang=document.documentElement.lang||'en';mic.maxAlternatives=4;mic.continuous=true;mic.interimResults=true;
  active=true;recognizer=mic;start.hidden=true;
  function fail(message){
   active=false;clearTimeout(timer);clearTimeout(settleTimer);settled='';mic.onend=null;mic.onresult=null;mic.abort();voice.stop();speaking=false;
   status.textContent=message;start.hidden=false;
  }
  mic.onerror=e=>{if(e.error!=='no-speech'&&e.error!=='aborted')fail('Microphone: '+e.error+'. Check microphone permission or select online recognition, then retry.');};
  mic.onstart=()=>{if(active&&!pending&&!speaking)status.textContent='Listening…';};
  mic.onend=()=>{if(active&&settled){clearTimeout(settleTimer);settleTimer=setTimeout(deliver,1000);}if(active&&dialog.open)timer=setTimeout(()=>{try{mic.start();}catch{fail('Microphone stopped. Start again.');}},350);};
  mic.onresult=e=>{
   if(!active||pending)return;
   const words=Array.from(e.results).slice(e.resultIndex);
   const live=words.map(r=>r[0].transcript).join(' ').trim();
   if(speaking&&['idle','error','unavailable'].includes(voiceState)){
    speaking=false;
    if(live.length>3&&reply.toLowerCase().includes(live.toLowerCase()))return;
   }
   if(speaking){
    if(!interrupt.test(live)&&!/^I meant\b/i.test(live))return;
    if(reply.toLowerCase().includes(live.toLowerCase()))return;
    voice.stop();speaking=false;status.textContent='Listening…';
   }
   heard.textContent=[settled,live].filter(Boolean).join(' ');
   const names=familiarNames();
   const final=words.filter(r=>r.isFinal).map(r=>chooseTranscript(r,names)).join(' ').trim().replace(interrupt,'');
   if(final)settled=[settled,final].filter(Boolean).join(' ');
   clearTimeout(settleTimer);
   if(settled&&words.every(r=>r.isFinal))settleTimer=setTimeout(deliver,1000);
  };
  status.textContent='Starting microphone… Allow access if your browser asks.';
  try{mic.start();}catch{fail('Microphone could not start. Check browser permissions.');}
 };
});
