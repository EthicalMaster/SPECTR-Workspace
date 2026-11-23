let recognition=null, watcher=null, retry, badge;
export function stopWake(){
 clearTimeout(retry);watcher?.disconnect();badge?.remove();
 const mic=recognition;recognition=null;if(mic){mic.onend=null;mic.abort();}
}
const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').trim().replace(/\s+/g,' ');
export function armWake(phrase,online,onWake){
 stopWake();
 const Engine=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Engine)throw Error('Speech recognition is unavailable in this browser.');
 const match=normalize(phrase);if(!match)throw Error('Enter a spoken word or phrase.');
 const mic=new Engine();
 if(!online){if(!('processLocally' in mic))throw Error('Choose online recognition or use a browser with local speech recognition.');mic.processLocally=true;}
 mic.lang=document.documentElement.lang||'en';mic.continuous=true;
 badge=document.createElement('button');badge.className='wake-indicator';badge.textContent='Listening for “'+phrase+'” · Stop';badge.onclick=stopWake;
 const available=()=>document.querySelector('[data-talk-open]')&&!document.hidden;
 recognition=mic;
 mic.onresult=e=>{for(const r of Array.from(e.results).slice(e.resultIndex)){if(r.isFinal&&normalize(r[0].transcript)===match&&available()){stopWake();onWake();return;}}};
 mic.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;stopWake();const msg=document.createElement('button');msg.className='wake-indicator';msg.textContent='Wake listening stopped · '+e.error+' · Dismiss';msg.onclick=()=>msg.remove();document.body.append(msg);};
 mic.onend=()=>{if(recognition===mic)retry=setTimeout(()=>{if(!available())return stopWake();try{mic.start();}catch{stopWake();}},400);};
 watcher=new MutationObserver(()=>{if(!available())stopWake();});watcher.observe(document.body,{childList:true,subtree:true});
 try{mic.start();document.body.append(badge);}catch(e){stopWake();throw e;}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWake();});
window.addEventListener('pagehide',stopWake);

window.workspaceWake={armWake,stopWake};
