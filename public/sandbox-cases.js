const runtimes=['python','science','javascript','c','cpp'];
export function validExercises(list=[]){
 if(!Array.isArray(list)||list.length>100||JSON.stringify(list).length>500000)return false;
 const names=new Set();
 return list.every(p=>{
  if(!p||!runtimes.includes(p.runtime)||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||typeof p.code!=='string'||p.code.length>12000||!Array.isArray(p.cases)||p.cases.length>20)return false;
  const key=JSON.stringify([p.runtime,p.name]);if(names.has(key))return false;names.add(key);
  return p.cases.every(c=>c&&typeof c.name==='string'&&c.name.trim()&&c.name.length<=80&&typeof c.input==='string'&&c.input.length<=8000&&typeof c.expected==='string'&&c.expected.length<=8000);
 });
}
export function difference(expected,actual){
 const lines=s=>s.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
 const a=lines(expected),b=lines(actual);
 for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])return i+1;
 return 0;
}
export function casePanel({esc,source,load,list,commit,explain}){
 let active=false;
 return function open(){
  if(active)return;
  let p=structuredClone(source()), baseline=list().find(x=>x.name===p.name&&x.runtime===p.runtime);
  p.cases=structuredClone(baseline?.cases||[]);
  const dialog=document.createElement('dialog');dialog.className='test-workbench';
  dialog.setAttribute('aria-label','Saved test cases');
  let results=[],running=false,saving=false,dirty=false,controller,message='';
  const draw=()=>{
   const disabled=running||saving?'disabled':'';
   dialog.innerHTML=`<header><h2>Test cases</h2><button data-act="close" aria-label="Close test cases">Close</button></header>
   <label>Saved programs<select data-library ${disabled}><option value="">Choose a saved program…</option>${list().map((x,i)=>`<option value="${i}">${esc(x.name)} · ${esc(x.runtime)}</option>`).join('')}</select></label>
   <p><strong>${esc(p.name)}</strong> · ${esc(p.runtime)}</p>
   ${p.cases.map((c,i)=>{const r=results[i];return `<section data-i="${i}"><header><input aria-label="Case name" data-field="name" maxlength="80" value="${esc(c.name)}" ${disabled}><button data-act="remove" ${disabled}>Remove</button></header><div class="case-pair"><label>Input<textarea data-field="input" maxlength="8000" ${disabled}>${esc(c.input)}</textarea></label><label>Expected output<textarea data-field="expected" maxlength="8000" ${disabled}>${esc(c.expected)}</textarea></label></div>${r?`<strong>${esc(r.label)}</strong>${r.failed?`<div class="case-pair">${['Expected','Actual'].map((title,k)=>`<div>${title}<pre>${(k?r.actual:c.expected).replace(/\r\n/g,'\n').split('\n').map((l,j)=>r.line===j+1?`<mark>${esc(l)||' '}</mark>`:esc(l)).join('\n')||'(empty)'}</pre></div>`).join('')}</div><button data-act="explain" ${disabled}>Ask Coding Studio</button>`:''}`:''}</section>`;}).join('')}
   <footer><button data-act="add" ${disabled}>Add case</button><button data-act="save" ${disabled}>Save program &amp; cases</button><button data-act="run" class="primary" ${disabled}>Run all</button>${running?'<button data-act="stop">Stop</button>':''}${baseline?`<button data-act="delete" ${disabled}>Delete saved program</button>`:''}</footer><p role="status">${esc(message)}</p>`;
  };
  const close=()=>{if(saving)return;if(dirty&&!confirm('Close without saving these test edits?'))return;controller?.abort();dialog.close();};
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onclose=()=>{controller?.abort();active=false;dialog.remove();};
  dialog.oninput=e=>{
   if(!e.target.dataset.field)return;
   const i=Number(e.target.closest('section').dataset.i);
   p.cases[i][e.target.dataset.field]=e.target.value;dirty=true;
   if(results.length){results=[];const field=e.target.dataset.field,pos=e.target.selectionStart;draw();const el=dialog.querySelector(`[data-i="${i}"] [data-field="${field}"]`);el.focus();el.setSelectionRange(pos,pos);}
  };
  dialog.onchange=e=>{
   if(!e.target.matches('[data-library]')||e.target.value==='')return;
   const next=list()[Number(e.target.value)];if(!next)return;
   if((dirty||p.code.trim()&&p.code!==next.code)&&!confirm('Load this saved program and replace the current editor contents?')){e.target.value='';return;}
   p=structuredClone(next);baseline=next;dirty=false;results=[];message='Loaded into the sandbox editor.';load(p);draw();
  };
  dialog.onclick=async e=>{
   const action=e.target.closest('[data-act]')?.dataset.act;if(!action)return;
   if(action==='close')return close();if(action==='stop')return controller?.abort();
   if(running||saving)return;
   const i=Number(e.target.closest('section')?.dataset.i);
   try{
    if(action==='add'){if(p.cases.length>=20)throw Error('A program holds up to 20 cases.');p.cases.push({name:'Case '+(p.cases.length+1),input:'',expected:''});dirty=true;}
    if(action==='remove'){p.cases.splice(i,1);results=[];dirty=true;}
    if(action==='save'||action==='delete'){
     if(action==='delete'&&!confirm('Delete this saved program and its test cases?'))return;
     const current=list(),previous=current.find(x=>x.name===p.name&&x.runtime===p.runtime);
     if(JSON.stringify(previous)!==JSON.stringify(baseline))throw Error('This saved program changed. Reopen it before saving.');
     let next=current.filter(x=>x!==previous);if(action==='save')next.push(structuredClone(p));
     if(!validExercises(next))throw Error('Check program and case names, or reduce the saved collection size.');
     saving=true;draw();await commit(next);baseline=action==='save'?structuredClone(p):undefined;dirty=false;message=baseline?'Program and cases saved.':'Saved copy deleted.';
    }
    if(action==='run'){
     if(!p.code.trim()||!p.cases.length)throw Error('Enter a program and add at least one case.');
     running=true;controller=new AbortController();results=[];
     for(const c of p.cases){
      message='Running '+c.name+'…';draw();
      const res=await fetch('/api/sandbox/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runtime:p.runtime,code:p.code,stdin:c.input}),signal:controller.signal});
      const run=await res.json();if(!res.ok)throw Error(run.error||'Sandbox unavailable.');
      const actual=run.stdout||'',line=difference(c.expected,actual),failed=run.status!=='completed'||!!line;
      results.push({actual,line,failed,label:run.status!=='completed'?run.error||'Run failed':line?'Different on line '+line:'Passed'});
     }
     message=results.filter(r=>!r.failed).length+' of '+results.length+' passed.';
    }
    if(action==='explain'){
     const c=p.cases[i],r=results[i];const clip=(s,n)=>s.length>n?s.slice(0,n)+'…':s;
     const prompt=['Explain this failing '+p.runtime+' case in '+p.name+'.',r.label,'Input:',clip(c.input,350),'Expected:',clip(c.expected,350),'Actual:',clip(r.actual,350),'Source:',clip(p.code,2450)].join('\n').slice(0,4000);
     if(dirty&&!confirm('Leave these unsaved test edits to open Coding Studio?'))return;
     if(explain(prompt)){dialog.close();return;}
    }
   }catch(err){message=err.name==='AbortError'?'Stopped. Completed results are shown.':err.message;}
   finally{running=false;saving=false;if(dialog.open)draw();}
  };
  active=true;draw();document.body.append(dialog);dialog.showModal();
 };
}
