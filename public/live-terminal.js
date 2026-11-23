async function call(action,body){
 const r=await fetch('/api/sandbox/terminal/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Terminal unavailable.');return data;
}
document.addEventListener('click',async e=>{
 if(!e.target.closest('[data-live-python]')||document.querySelector('#live-python'))return;
 const code=document.querySelector('#sandbox-code')?.value;
 const d=document.createElement('dialog');d.id='live-python';
 d.innerHTML='<h2>Python terminal</h2><p role="status">Starting Python…</p><pre aria-label="Program output"></pre><form><label>Your input <input maxlength="4096" autocomplete="off"></label><button disabled>Send line</button></form><button data-close>Close terminal</button>';
 document.body.append(d);d.showModal();
 const status=d.querySelector('[role=status]'),out=d.querySelector('pre'),form=d.querySelector('form'),input=form.querySelector('input'),send=form.querySelector('button');
 let id,offset=0,timer,done=false,sending=false;
 function end(msg){done=true;send.disabled=true;input.disabled=true;status.textContent=msg;}
 async function poll(){
  try{const data=await call('poll',{id,offset});if(!d.open)return;
   offset=data.offset;out.append(document.createTextNode(data.text));out.scrollTop=out.scrollHeight;
   if(data.done)end(data.reason);else timer=setTimeout(poll,300);
  }catch(err){end(err.message);}
 }
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.onclose=()=>{clearTimeout(timer);if(id)void call('stop',{id}).catch(()=>{});d.remove();};
 form.onsubmit=async event=>{event.preventDefault();if(!id||done||sending)return;
  sending=true;send.disabled=true;const line=input.value;
  try{await call('input',{id,line});out.append(document.createTextNode('› '+line+'\n'));if(input.value===line)input.value='';}
  catch(err){status.textContent=err.message;}finally{sending=false;send.disabled=done;input.focus();}
 };
 try{({id}=await call('start',{code}));if(!d.open){await call('stop',{id});return;}
  status.textContent='Running · enter each answer below';send.disabled=false;input.focus();await poll();
 }catch(err){end(err.message);}
});
