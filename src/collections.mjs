const text=(v,n=12000)=>typeof v==='string'&&v.length<=n;
export function webUrl(v){if(v==='')return true;try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
const image=v=>text(v,180000)&&(webUrl(v)||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v));
export function validCollectionRecord(p){return !!p&&text(p.id,100)&&text(p.title,200)&&p.title.trim().length>0&&text(p.description)&&text(p.url,2000)&&webUrl(p.url)&&text(p.repository,2000)&&webUrl(p.repository)&&image(p.cover)&&text(p.tags,1000)&&text(p.links,8000)&&p.links.split('\n').every(x=>!x.trim()||webUrl(x.trim()))&&['ongoing','complete','archived'].includes(p.status);}
export function validCollections(s){return ['creations','games','serviceLinks'].every(k=>s[k]===undefined||(Array.isArray(s[k])&&s[k].length<=500&&new Set(s[k].map(x=>x?.id)).size===s[k].length&&s[k].every(validCollectionRecord)));}
export function validModulePreferences(p){return ['moduleOrder','disabledModules','hiddenWidgets'].every(k=>p[k]===undefined||(Array.isArray(p[k])&&p[k].length<=30&&p[k].every(x=>text(x,50))&&new Set(p[k]).size===p[k].length));}
