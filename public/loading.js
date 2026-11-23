// Track this workspace's API requests. Keep fast navigation and background prefetches quiet.
(() => {
 const panel=document.getElementById('workspace-wait'), description=panel.querySelector('span');
 const entrances={
  desk:['translateY(6px)','none'],assistant:['translateY(4px)','none'],
  learning:['translateX(-6px)','none'],knowledge:['translateX(-6px)','none'],
  career:['translateY(8px)','none'],coding:['translateX(5px)','none'],
  sandbox:['translateX(5px)','none'],games:['scale(.985)','none'],
  'ai-directory':['translateY(5px)','none'],projects:['translateY(5px)','none']
 };
 window.addEventListener('hashchange',()=>requestAnimationFrame(()=>{
  const main=document.getElementById('workspace-content');
  if(!main?.animate||document.body.classList.contains('reduce')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const frames=entrances[location.hash.slice(1).split('/')[0]]||['translateY(3px)','none'];
  main.animate(frames.map((transform,i)=>({transform,opacity:i?1:.85})),{duration:170,easing:'ease-out'});
 }));
 const pending=new Map(), nativeFetch=window.fetch.bind(window);
 let timer;
 function describe(path,method){
  const page=location.hash.slice(1).split(/[/?]/)[0];
  if(path.includes('/conversations'))return ['conversation',method==='GET'?'Loading conversations':'Updating conversation'];
  if(path.includes('/tasks/'))return ['document',method==='GET'?'Loading saved tasks':'Updating saved task'];
  if(path.includes('/speech'))return ['voice','Preparing audio'];
  if(path.includes('/sandbox/'))return ['terminal',path.endsWith('/run')?'Running your program':'Checking sandbox'];
  if(path.includes('/coding/'))return ['terminal',path.endsWith('/assist')?'Reading selected code':'Loading project files'];
  if(path.includes('/career/')||path.includes('/attachments/'))return ['document','Preparing document'];
  if(path.includes('/chat'))return ['conversation','Connecting to assistant'];
  if(path.includes('/login'))return ['workspace','Unlocking workspace'];
  if(method!=='GET')return ['save','Saving workspace changes'];
  if(page==='learning'||page==='knowledge')return ['document','Loading references'];
  return ['workspace','Loading workspace'];
 }
 function draw(){
  clearTimeout(timer);
  const next=[...pending.values()].at(-1);
  if(!next){panel.hidden=true;return;}
  const show=()=>{panel.dataset.kind=next[0];description.textContent=next[1];panel.hidden=false;};
  if(panel.hidden)timer=setTimeout(show,220);else show();
 }
 window.fetch=async function(input,init){
  const url=new URL(input instanceof Request?input.url:input,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return nativeFetch(input,init);
  const key=Symbol(), method=(init?.method||(input instanceof Request?input.method:'GET')).toUpperCase();
  pending.set(key,describe(url.pathname,method));draw();
  try{return await nativeFetch(input,init);}finally{pending.delete(key);draw();}
 };
})();
