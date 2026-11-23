import {resolve4} from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
export function publicIPv4(ip){
 const p=ip.split('.').map(Number);if(p.length!==4||p.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
 const [a,b,c]=p;return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0&&c===0||b===0&&c===2||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
export async function pageTarget(raw,lookup=resolve4){
 const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||(url.port&&!['80','443'].includes(url.port)))throw Error('Use a public HTTP or HTTPS page.');
 const addresses=await lookup(url.hostname);if(!addresses.length||addresses.some(ip=>!publicIPv4(ip)))throw Error('Private or reserved network addresses cannot be read.');
 return {url,address:addresses[0]};
}
function fetchPinned(url,address,signal){return new Promise((resolve,reject)=>{
 const request=(url.protocol==='https:'?https:http).get(url,{signal,headers:{'User-Agent':'SPECTR/1.8 public-page-reader','Accept':'text/html,text/plain,application/json','Accept-Encoding':'identity'},lookup:(_h,options,cb)=>options?.all?cb(null,[{address,family:4}]):cb(null,address,4)},res=>{
 const chunks=[];let size=0;res.on('error',reject);res.on('data',c=>{size+=c.length;if(size>1000000){res.destroy();reject(Error('Page exceeds 1 MB reading limit.'));}else chunks.push(c);});
 res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString('utf8')}));
 });request.on('error',reject);
});}
export async function readWeb(raw,{signal,lookup=resolve4,transport=fetchPinned}={}){
 let current=raw;for(let hop=0;hop<4;hop++){
 const {url,address}=await pageTarget(current,lookup);const r=await transport(url,address,signal);
 if([301,302,303,307,308].includes(r.status)&&r.headers.location){current=new URL(r.headers.location,url).href;continue;}
 if(r.status!==200)throw Error('Website returned HTTP '+r.status+'. Sign-in and browser-only sites are not supported.');
 if(!/text\/html|text\/plain|application\/json/.test(r.headers['content-type']||''))throw Error('This reader supports HTML, text and JSON pages only.');
 const title=r.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||url.hostname;
 const text=r.text.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
 return {url:url.href,title:title.slice(0,200),text:text.slice(0,16000),truncated:text.length>16000,checkedAt:new Date().toISOString()};
 }throw Error('Too many website redirects.');
}
export function searchConfig(env=process.env){
 const provider=env.WEB_SEARCH_PROVIDER||'searxng';
 const hosted=env.RENDER==='true';
 const key=String(env.TAVILY_API_KEY||'').trim();
 const supported=['searxng','tavily'].includes(provider);
 return {provider,key,enabled:env.WEB_SEARCH==='1'&&supported&&(provider==='tavily'?!!key:!hosted),hosted};
}
export async function searchWeb(query,{signal,request=fetch,env=process.env}={}){
 if(typeof query!=='string'||!query.trim()||query.length>400)throw Error('Search query must contain 1–400 characters.');
 const config=searchConfig(env),remote=config.provider==='tavily';
 if(!['searxng','tavily'].includes(config.provider))throw Error('Unknown web search provider.');
 if(remote&&!config.key)throw Error('Cloud search needs TAVILY_API_KEY in the server environment.');
 if(!remote&&config.hosted)throw Error('Local search is unavailable on Render. Configure the cloud search provider.');
 const url=new URL(remote?'https://api.tavily.com/search':'http://127.0.0.1:8870/search');
 if(!remote){url.searchParams.set('q',query);url.searchParams.set('format','json');}
 const timeout=AbortSignal.timeout(20000),combined=signal?AbortSignal.any([signal,timeout]):timeout;
 const options={signal:combined,redirect:'error',...(remote?{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.key},body:JSON.stringify({query,search_depth:'basic',auto_parameters:false,max_results:6,include_answer:false,include_raw_content:false,include_images:false})}:{})};
 let r;try{r=await request(url,options);}catch(e){if(signal?.aborted)throw e;throw Error(remote?'Cloud search is unavailable or timed out. Try again later.':'Local web search is unavailable. Start spectr-search with Setup-Web-Search.cmd.');}
 if(!r.ok){await r.body?.cancel();throw Error(remote?(r.status===401?'Cloud search key was rejected. Check TAVILY_API_KEY.':[429,432,433].includes(r.status)?'Cloud search quota or rate limit reached. Saved research is unchanged.':'Cloud search returned HTTP '+r.status+'.'):'Search returned HTTP '+r.status+'. Check SearXNG JSON search configuration.');}
 if(!r.body)throw Error('Search returned no response.');
 const reader=r.body.getReader();let size=0,chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1000000)throw Error('Search response too large.');chunks.push(value);}}finally{await reader.cancel();}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('Search returned invalid JSON.');}
 if(!Array.isArray(data?.results))throw Error('Search returned an invalid result list.');
 return {checkedAt:new Date().toISOString(),records:data.results.filter(r=>{try{const u=new URL(r?.url);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}).slice(0,6).map(r=>({title:String(r.title||'').slice(0,200),url:r.url,snippet:String(r.content||'').slice(0,1200)})),note:'Search snippets are leads, not full-page verification. Read relevant pages before strong claims.'};
}

const schema=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const RESEARCH_TOOLS=[
 {type:'function',function:{name:'search_web',description:'Search the live public web using the configured search provider. Returns sources and snippets, not full pages.',parameters:schema({query:{type:'string'}})}},
 {type:'function',function:{name:'read_web',description:'Read a public HTML/text page. No sign-in, JavaScript interaction, private addresses, or website writes.',parameters:schema({url:{type:'string'}})}}
];
