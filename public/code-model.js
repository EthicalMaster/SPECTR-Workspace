export const MAX_FILE=100000,MAX_PROJECT=500000;
export function safeCodePath(p){return typeof p==='string'&&p.length<=200&&/^[a-zA-Z0-9_. /-]+$/.test(p)&&!p.startsWith('/')&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s));}
export function allowedCodePath(p){return safeCodePath(p)&&!/(^|\/)(node_modules|\.git|\.venv|venv|dist|build|__pycache__)(\/|$)/i.test(p)&&!/(^|\/)(\.env(?:\..*)?|.*\.(pem|key|p12|pfx)|id_rsa|credentials(?:\..*)?)$/i.test(p)&&(/\.(js|mjs|cjs|ts|tsx|jsx|py|json|md|txt|csv|html|css|sql|yaml|yml|toml|sh|ps1|rs|go|java|c|cpp|h)$/i.test(p)||/(^|\/)(Dockerfile|Makefile|requirements.txt|\.gitignore)$/.test(p));}
export function validFiles(files){return Array.isArray(files)&&files.length<=80&&new Set(files.map(f=>f?.path?.toLowerCase())).size===files.length&&files.every(f=>f&&allowedCodePath(f.path)&&typeof f.content==='string'&&!f.content.includes('\0')&&new TextEncoder().encode(f.content).length<=MAX_FILE)&&files.reduce((n,f)=>n+new TextEncoder().encode(f.content).length,0)<=MAX_PROJECT;}
export function validCoding(c){return c===undefined||!!c&&validFiles(c.files)&&validFiles(c.original);}
export function applyEdits(files,edits){
 if(!validFiles(files)||!Array.isArray(edits)||!edits.length||edits.length>8)throw Error('Invalid code edits.');const next=structuredClone(files);
 for(const e of edits){if(!e||!allowedCodePath(e.path)||typeof e.replace!=='string'||!(e.find===null||typeof e.find==='string'&&e.find.length))throw Error('Invalid edit path or replacement.');
 const f=next.find(f=>f.path===e.path);if(e.find===null){if(next.some(f=>f.path.toLowerCase()===e.path.toLowerCase()))throw Error('New file already exists: '+e.path);next.push({path:e.path,content:e.replace});}
 else{if(!f)throw Error('File not selected: '+e.path);const i=f.content.indexOf(e.find);if(i<0||f.content.indexOf(e.find,i+1)>=0)throw Error('Edit must match exactly once: '+e.path);f.content=f.content.slice(0,i)+e.replace+f.content.slice(i+e.find.length);}}
 if(!validFiles(next))throw Error('Edited project exceeds file limits.');return next;
}
export function unifiedPatch(original,files){
 let text='';for(const f of files){const old=original.find(x=>x.path===f.path);if(old?.content===f.content)continue;const lines=s=>s?s.replace(/\n$/,'').split('\n'):[];const a=lines(old?.content||''),b=lines(f.content),q=s=>JSON.stringify(s);
 text+=`diff --git ${q('a/'+f.path)} ${q('b/'+f.path)}\n`+(old?'':'new file mode 100644\n')+`--- ${old?q('a/'+f.path):'/dev/null'}\n+++ ${q('b/'+f.path)}\n@@ -${a.length?'1,'+a.length:'0,0'} +${b.length?'1,'+b.length:'0,0'} @@\n`;
 if(a.length)text+=a.map(l=>'-'+l+'\n').join('')+(!old.content.endsWith('\n')?'\\ No newline at end of file\n':'');
 if(b.length)text+=b.map(l=>'+'+l+'\n').join('')+(!f.content.endsWith('\n')?'\\ No newline at end of file\n':'');
 }return text;
}
