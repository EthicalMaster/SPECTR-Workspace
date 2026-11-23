export function spokenText(text){return String(text).replace(/```[\s\S]*?```/g,' Code is available in the transcript. ').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'link in transcript').replace(/^[#>*+\-]+\s*/gm,'').replace(/[*_`]/g,'').trim();}
export function createVoice({synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,onState=()=>{}}={}){
 let generation=0,timer,active;
 const supported=!!(synth&&Utterance);
 function stop(){generation++;clearTimeout(timer);active=null;if(supported)synth.cancel();onState('idle');}
 function speak(text){
  stop();if(!supported){onState('unavailable');return;}
  const chunks=spokenText(text).match(/.{1,220}(?:\s|$)|.{1,220}/gs)||[];const id=generation;
  function next(){if(id!==generation)return;const chunk=chunks.shift();if(!chunk){active=null;onState('idle');return;}
   const u=active=new Utterance(chunk);u.rate=1;onState('starting');
   timer=setTimeout(()=>{if(id===generation){stop();onState('error');}},8000);
   u.onstart=()=>{if(id!==generation)return;clearTimeout(timer);onState('speaking');};
   u.onend=()=>{if(id!==generation)return;clearTimeout(timer);next();};
   u.onerror=()=>{if(id!==generation)return;stop();onState('error');};
   try{synth.speak(u);}catch{stop();onState('error');}
  }next();
 }
 return {supported,speak,stop};
}


export function createRemoteVoice({onState=()=>{},onError=()=>{},getVoice=()=> 'af_bella',request=fetch,AudioClass=globalThis.Audio,urls=URL}={}){
 let generation=0,controller,audio,cachedText='',cachedUrl='';
 function stop(){generation++;controller?.abort();controller=null;if(audio){audio.pause();audio.onended=null;audio.onerror=null;audio.onplaying=null;audio=null;}onState('idle');}
 async function speak(raw){
  stop();const id=generation,text=spokenText(raw),voice=getVoice(),cacheKey=voice+'|'+text;onState('starting');
  try{
   if(cacheKey!==cachedText||!cachedUrl){
    controller=new AbortController();
    const r=await request('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,voice}),signal:controller.signal});
    if(!r.ok){const e=await r.json();throw Error(e.error||'Speech request failed.');}
    const blob=await r.blob();if(id!==generation)return;
    if(cachedUrl)urls.revokeObjectURL(cachedUrl);
    cachedUrl=urls.createObjectURL(blob);cachedText=cacheKey;
   }
   if(id!==generation)return;
   audio=new AudioClass(cachedUrl);
   audio.onplaying=()=>{if(id===generation)onState('speaking');};
   audio.onended=()=>{if(id===generation)onState('idle');};
   audio.onerror=()=>{if(id===generation){onState('error');onError('Audio could not play. Try Replay reply.');}};
   await audio.play();
  }catch(e){if(id!==generation)return;onState('error');onError(e.name==='NotAllowedError'?'Browser blocked playback. Click Replay reply.':e.message);}
 }
 function dispose(){stop();if(cachedUrl)urls.revokeObjectURL(cachedUrl);cachedUrl='';cachedText='';}
 return {supported:!!AudioClass,stop,speak,dispose};
}

// Android exposes this only to the configured workspace's top-level origin.
export function createNativeVoice({bridge=globalThis.SpectrVoice,getVoice=()=> 'af_bella',onState=()=>{},onError=()=>{},timeoutMs=120000}={}){
 let generation=0,sequence=0,pending='',chunks=[],timer,disposed=false;
 const supported=typeof bridge?.postMessage==='function';
 function stop(){generation++;clearTimeout(timer);pending='';chunks=[];if(supported)bridge.postMessage(JSON.stringify({command:'stop'}));onState('idle');}
 function fail(){stop();onState('error');onError('Offline voice could not finish. Check phone storage and try Replay reply.');}
 function next(){
  if(disposed)return;
  const text=chunks.shift();if(!text){pending='';onState('idle');return;}
  pending=`${generation}:${++sequence}`;onState('starting');
  clearTimeout(timer);timer=setTimeout(fail,timeoutMs);
  bridge.postMessage(JSON.stringify({command:'speak',id:pending,text,voice:getVoice()==='am_onyx'?'am_onyx':'af_bella'}));
 }
 function receive(event){
  if(disposed)return;
  let data;try{data=JSON.parse(event.data);}catch{return;}
  if(!pending||data.id!==pending)return;
  if(data.state==='done'){clearTimeout(timer);next();}
  else if(data.state==='error')fail();
  else if(data.state==='starting'||data.state==='speaking')onState(data.state);
 }
 if(supported)bridge.onmessage=receive;
 function speak(raw){stop();if(!supported||disposed){onState('unavailable');return;}chunks=spokenText(raw).match(/.{1,220}(?:\s|$)|.{1,220}/gs)||[];next();}
 function dispose(){stop();disposed=true;if(supported&&bridge.onmessage===receive)bridge.onmessage=null;}
 return {supported,speak,stop,dispose};
}
