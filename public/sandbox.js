import {coloredSource} from './sandbox-colors.js';
import {casePanel} from './sandbox-cases.js';
export function sandboxUI({esc,list,commit,explain}){
 let runtime='python',code='',stdin='',runs=[],availability='Check availability to connect to Docker.',busy=false,controller,error='';
 const extensions={python:'py',science:'py',javascript:'js',c:'c',cpp:'cpp',html:'html'};
 let filename='solution';
 const refresh=()=>{const h=document.querySelector('.sandbox-space');if(h)h.outerHTML=screen();};
 const openCases=casePanel({esc,list,commit,explain,source:()=>({runtime,code,name:filename.trim()||'solution'}),load:p=>{runtime=p.runtime;code=p.code;filename=p.name;refresh();}});
 function screen(){return `<div class="sandbox-space"><header class="career-heading"><div><span class="eyebrow">SHARED SANDBOX / SPECTR AGENTS</span><h1>A place to try things.</h1><p>Python, JavaScript, C and C++ execution for SPECTR, Career Studio and Coding Studio.</p></div><span>${busy?'Running':'Idle'}</span></header><div class="career-toolbar"><button data-sandbox="status">Check availability</button><button data-sandbox="history">Refresh run history</button></div><p role="status">${esc(availability)}</p><p class="career-muted">Each run starts fresh: offline Linux container, no host folders or credentials, standard runtimes have 15 seconds and 256 MB. Science has 30 seconds and 512 MB and exports plots and Turtle drawings as PNG files. Output files are downloadable; they are never executed automatically. Agents need sandbox access enabled and a tool-capable model.</p><section class="career-assistant"><label>Runtime<select id="sandbox-runtime"><option value="python" ${runtime==='python'?'selected':''}>Python</option><option value="science" ${runtime==='science'?'selected':''}>Python · data science and Turtle</option><option value="javascript" ${runtime==='javascript'?'selected':''}>JavaScript (Node)</option>${[['c','C (C17)'],['cpp','C++ (C++17)'],['html','HTML preview']].map(([v,label])=>`<option value="${v}" ${runtime===v?'selected':''}>${label}</option>`).join('')}</select></label><label for="sandbox-code">Code</label><div class="sandbox-editor"><pre aria-hidden="true">${coloredSource(code,runtime==='science'?'python':runtime,esc)}\n</pre><textarea wrap="off" id="sandbox-code" rows="12" maxlength="12000" spellcheck="false" placeholder="Write a small program. Save output files under /work.">${esc(code)}</textarea></div><div class="career-toolbar"><label>Source filename<input id="sandbox-filename" value="${esc(filename)}" maxlength="100"></label><button data-sandbox="download">Download source</button><label>Open source file<input type="file" id="sandbox-open" accept=".cpp,.cc,.cxx,.c,.py,.js,.html,.htm"></label></div><label>Program input (optional)<textarea id="sandbox-stdin" rows="3" maxlength="64000" placeholder="One answer per line for Python input(). JavaScript can read the input string.">${esc(stdin)}</textarea></label><div class="career-toolbar"><button data-sandbox="example">Load input + loop example</button></div><p>JavaScript supports require() and await. Python standard library is available. Installing packages or accessing the network is disabled.</p><div class="career-toolbar"><button data-sandbox="run" class="primary" ${busy?'disabled':''}>${runtime==='html'?'Preview HTML':'Run in sandbox'}</button>${busy?'<button data-sandbox="stop">Stop</button>':''}</div>${runtime==='python'?'<button type="button" data-live-python>Live Python terminal</button>':''}${runtime!=='html'?'<button type="button" data-sandbox="cases">Test cases</button>':''}<div data-html-preview></div><p role="alert">${esc(error)}</p></section><section class="sandbox-history"><h2>Shared run history</h2><p>Last 30 runs. Refresh to see runs started by another assistant.</p>${runs.slice().reverse().map(r=>`<details class="sandbox-run"><summary>${esc(r.agent)} · ${esc(r.runtime)} · ${esc(r.status)} · ${Math.round(r.durationMs/100)/10}s</summary><p>${esc(new Date(r.at).toLocaleString())}</p>${r.error?`<p role="alert">${esc(r.error)}</p>`:''}${r.warning?`<p>${esc(r.warning)}</p>`:''}<pre>${esc(r.stdout||'No printed output.')}</pre>${(r.artifacts||[]).filter(a=>/^\/api\/artifacts\/[a-f0-9]{32}$/.test(a.url)).map(a=>`${/\.(png|gif)$/i.test(a.path||a.filename)?`<img loading="lazy" class="sandbox-plot" src="${a.url}?preview=image" alt="Output from ${esc(a.path||a.filename)}">`:''}<a class="sandbox-download" href="${a.url}">Download ${esc(a.path||a.filename)}</a>`).join('')}</details>`).join('')||'<p>No runs loaded. Refresh history or run a small program.</p>'}</section></div>`;}
 document.addEventListener('scroll',e=>{
  if(e.target.id==='sandbox-code'){
   const layer=e.target.previousElementSibling;
   layer.scrollTop=e.target.scrollTop;layer.scrollLeft=e.target.scrollLeft;
  }
 },true);
 document.addEventListener('input',e=>{if(e.target.id==='sandbox-filename')filename=e.target.value;if(e.target.id==='sandbox-code'){
  code=e.target.value;
  const layer=e.target.previousElementSibling;
  layer.innerHTML=coloredSource(code,runtime==='science'?'python':runtime,esc)+'\n';
  layer.scrollTop=e.target.scrollTop;layer.scrollLeft=e.target.scrollLeft;
 }if(e.target.id==='sandbox-stdin')stdin=e.target.value;});document.addEventListener('change',e=>{if(e.target.id==='sandbox-runtime'){runtime=e.target.value;refresh();}});
 document.addEventListener('change',async e=>{
  if(e.target.id!=='sandbox-open')return;
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const ext=file.name.split('.').pop().toLowerCase();
  const language=({cpp:'cpp',cc:'cpp',cxx:'cpp',c:'c',py:'python',js:'javascript',html:'html',htm:'html'})[ext];
  try{
   if(typeof language!=='string'||file.size>48000)throw Error('Choose a supported source file up to 12,000 characters.');
   const previous=code,content=await file.text();
   if(content.length>12000||content.includes('\0'))throw Error('This source exceeds the editor limit or contains binary data.');
   if(code!==previous||code.trim()&&!confirm('Replace the code in this editor?'))return;
   runtime=language==='python'&&runtime==='science'?'science':language;code=content;filename=file.name.replace(/\.[^.]+$/,'');error='';refresh();
  }catch(err){error=err.message;refresh();}
 });
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-sandbox]');if(!b)return;error='';try{if(b.dataset.sandbox==='cases'){openCases();return;}if(b.dataset.sandbox==='download'){
  if(!code.trim())throw Error('Enter code before downloading.');
  const ext=extensions[runtime],stem=filename.trim().replace(/[<>:"/\\|?*]/g,'_')||'solution';
  const link=document.createElement('a');link.download=stem.toLowerCase().endsWith('.'+ext)?stem:stem+'.'+ext;
  const url=URL.createObjectURL(new Blob([code],{type:'text/plain;charset=utf-8'}));link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
 }if(b.dataset.sandbox==='example'){if(code.trim()&&!confirm('Replace the current code with an example?'))return;code=runtime==='python'?'count = int(input())\nfor i in range(count):\n    print(f"Step {i + 1}")':'const count = Number(input.trim());\nfor (let i = 0; i < count; i++) console.log(`Step ${i + 1}`);';if(runtime==='c')code='#include <stdio.h>\nint main(void){int n;if(scanf("%d",&n)==1)for(int i=1;i<=n;i++)printf("%d\\n",i);}';
 if(runtime==='cpp')code='#include <iostream>\nint main(){int n;if(std::cin>>n)for(int i=1;i<=n;i++)std::cout<<i<<"\\n";}';
 if(runtime==='science')code='import turtle\nfor i in range(5):\n    turtle.forward(100)\n    turtle.right(144)\nturtle.done()';
 if(runtime==='html')code='<h1>Study planner</h1><p>Next topic: matrices</p>';
 stdin=runtime==='html'?'':'5';refresh();return;}if(b.dataset.sandbox==='stop'){controller?.abort();return;}if(b.dataset.sandbox==='status'){b.disabled=true;const r=await fetch('/api/sandbox/status'),v=await r.json();if(!r.ok)throw Error(v.error);availability=v.message;refresh();}if(b.dataset.sandbox==='history'){const r=await fetch('/api/sandbox/history'),v=await r.json();if(!r.ok)throw Error(v.error);runs=v.runs;refresh();}if(b.dataset.sandbox==='run'){if(busy)return;if(!code.trim())throw Error('Enter code first.');if(runtime==='html'){
 const frame=document.createElement('iframe');frame.title='Static HTML preview';frame.setAttribute('sandbox','');
 const template=document.createElement('template');template.innerHTML=code;
 const allowed=new Set('h1 h2 h3 h4 p div span strong em b i pre code ul ol li table tr th td thead tbody section article hr br details summary blockquote style'.split(' '));
 for(const el of template.content.querySelectorAll('*')){
 if(!allowed.has(el.localName)||el.namespaceURI!=='http://www.w3.org/1999/xhtml'){el.remove();continue;}
 for(const attr of [...el.attributes])if(!['class','style','id'].includes(attr.name))el.removeAttribute(attr.name);
 }
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;">'+template.innerHTML;
 document.querySelector('[data-html-preview]').replaceChildren(frame);return;
 }busy=true;controller=new AbortController();refresh();try{const r=await fetch('/api/sandbox/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runtime,code,stdin}),signal:controller.signal}),v=await r.json();if(!r.ok)throw Error(v.error);runs.push(v);}finally{busy=false;}refresh();}}catch(err){busy=false;error=err.name==='AbortError'?'Stopped. Refresh history for the final run status.':err.message;refresh();}finally{b.disabled=false;}});
 return {screen};
}
