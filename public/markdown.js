import katex from './vendor/katex/katex.js';
// Raw HTML is escaped; math is rendered by bundled KaTeX with trust disabled.
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Extract before Markdown so matrix ampersands and row breaks remain intact.
// Never process code or link destinations, and never guess incomplete streaming TeX.
function prepareMath(source){
 let prefix='SPECTRMATHPLACEHOLDER';while(source.includes(prefix))prefix+='X';
 const items=new Map();let text='',i=0;
 const escaped=at=>{let n=0;while(at>0&&source[--at]==='\\')n++;return n%2===1;};
 const findEnd=(delimiter,from)=>{let end=source.indexOf(delimiter,from);while(end>=0&&escaped(end))end=source.indexOf(delimiter,end+delimiter.length);return end;};
 while(i<source.length){
  if(source[i]==='`'){
   const run=source.slice(i).match(/^`+/)[0],end=source.indexOf(run,i+run.length);
   if(end<0){text+=source.slice(i);break;}
   text+=source.slice(i,end+run.length);i=end+run.length;continue;
  }
  if(source[i]==='['&&!escaped(i)){
   const link=source.slice(i).match(/^\[[^\]\n]+\]\([^\s)]+\)/);
   if(link){text+=link[0];i+=link[0].length;continue;}
  }
  let open='',close='',display=false;
  if(!escaped(i)){
   if(source.startsWith('\\[',i)){open='\\[';close='\\]';display=true;}
   else if(source.startsWith('\\(',i)){open='\\(';close='\\)';}
   else if(source.startsWith('$$',i)){open=close='$$';display=true;}
   else if(source[i]==='$'){open=close='$';}
  }
  if(open&&items.size<200){
   const end=findEnd(close,i+open.length),tex=end<0?'':source.slice(i+open.length,end);
   const dollarMath=open!=='$'||(tex===tex.trim()&&!tex.includes('\n')&&/\\[a-zA-Z]|[a-zA-Z_^=+*/{}<>-]/.test(tex)&&!/^\d+[.,]?\d*\s/.test(tex));
   if(end>=0&&tex.trim()&&tex.length<=8000&&dollarMath){
    let html;try{html=katex.renderToString(tex,{displayMode:display,throwOnError:false,trust:false,strict:'ignore',output:'htmlAndMathml',maxExpand:1000,maxSize:20,errorColor:'#b9b9b9',macros:{}});}catch{html='<code>'+escape(source.slice(i,end+close.length))+'</code>';}
    const token=prefix+items.size+'END';
    html=display?'<div class="math-block" role="region" aria-label="Mathematical expression" tabindex="0">'+html+'</div>':'<span class="math-inline">'+html+'</span>';
    items.set(token,{html,display});text+=(display?'\n\n':'')+token+(display?'\n\n':'');i=end+close.length;continue;
   }
  }
  text+=source[i++];
 }
 return {text,items,pattern:new RegExp(prefix+'\\d+END','g')};
}
function inline(s,math){
 const emphasis=value=>escape(value).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');
 return s.split(/(`[^`]+`|\[[^\]\n]+\]\([^\s)]+\))/g).map(part=>{
  if(part.startsWith('`')&&part.endsWith('`'))return '<code>'+escape(part.slice(1,-1))+'</code>';
  const link=part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
  if(link){const [,label,url]=link;const artifact=/^\/api\/artifacts\/[a-f0-9]{32}$/.test(url);let external=false;try{const u=new URL(url);external=['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{}
   if(artifact||external)return '<a href="'+escape(url)+'" '+(artifact?'download':'target="_blank" rel="noopener noreferrer"')+'>'+emphasis(label)+'</a>';
  }
  return emphasis(part);
 }).join('').replace(math.pattern,token=>math.items.get(token)?.html||token);
}
export function markdown(text){
 const math=prepareMath(String(text??'').replace(/\r\n/g,'\n'));
 const lines=math.text.split('\n');let out='',list='',code=null,paragraph=[];
 const flush=()=>{if(paragraph.length){out+='<p>'+paragraph.map(line=>inline(line,math)).join('<br>')+'</p>';paragraph=[];}if(list){out+='</'+list+'>';list='';}};
 const cells=line=>line.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'').split(/(?<!\\)\|/).map(v=>v.trim().replace(/\\\|/g,'|'));
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^\s*```/.test(line)){flush();if(code!==null){out+='<pre><code>'+escape(code.join('\n'))+'</code></pre>';code=null;}else code=[];continue;}
  if(code!==null){code.push(line);continue;}
  const equation=math.items.get(line.trim());if(equation?.display){flush();out+=equation.html;continue;}
  if(line.includes('|')&&i+1<lines.length){
   const head=cells(line),sep=cells(lines[i+1]);
   if(head.length>1&&sep.length===head.length&&sep.every(v=>/^:?-{3,}:?$/.test(v))){
    flush();out+='<div class="markdown-table" role="region" aria-label="Response table" tabindex="0"><table><thead><tr>'+head.map(v=>'<th scope="col">'+inline(v,math)+'</th>').join('')+'</tr></thead><tbody>';i++;
    while(i+1<lines.length&&lines[i+1].trim()&&lines[i+1].includes('|')){const row=cells(lines[++i]);out+='<tr>'+head.map((_,j)=>'<td>'+inline(row[j]||'',math)+'</td>').join('')+'</tr>';}
    out+='</tbody></table></div>';continue;
   }
  }
  const heading=line.match(/^#{1,6}\s+(.+)$/),item=line.match(/^\s*(?:([-*+])|\d+[.)])\s+(.+)$/);
  if(!line.trim()){flush();continue;}
  if(heading){flush();out+='<h3>'+inline(heading[1],math)+'</h3>';continue;}
  if(item){const kind=item[1]?'ul':'ol';if(list!==kind){flush();out+='<'+kind+'>';list=kind;}out+='<li>'+inline(item[2],math)+'</li>';continue;}
  if(list)flush();paragraph.push(line);
 }
 flush();if(code!==null)out+='<pre><code>'+escape(code.join('\n'))+'</code></pre>';return out;
}
