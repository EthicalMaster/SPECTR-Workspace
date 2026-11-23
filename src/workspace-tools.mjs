import {validCollectionRecord} from './collections.mjs';
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const string={type:'string'};
export const TOOL_DEFINITIONS=[
 {type:'function',function:{name:'search_workspace',description:'Search saved Projects (creations), AI Directory (aiDirectory), Learning (learningTopics), Connections (serviceLinks), games or separately enabled Knowledge. Returns up to 8 brief records. Not a web search.',parameters:schema({query:string,collection:{type:'string',enum:['creations','games','knowledge','aiDirectory','learningTopics','serviceLinks']}},['query','collection'])}},
 {type:'function',function:{name:'propose_creation',description:'Propose a new creation library entry using user-provided facts. Does not save; user must review and click Save creation. Never invent URLs or projects.',parameters:schema({title:string,description:string,url:string,repository:string,tags:string},['title','description','url','repository','tags'])}}
];
export function runTool(name,args,{state,knowledge=false,propose}){
 if(!args||typeof args!=='object'||Array.isArray(args))throw Error('Tool arguments must be an object.');
 if(name==='search_workspace'){
 if(Object.keys(args).some(k=>!['query','collection'].includes(k))||typeof args.query!=='string'||args.query.length>200||!['creations','games','knowledge','aiDirectory','learningTopics','serviceLinks'].includes(args.collection))throw Error('Invalid search arguments.');
 if(args.collection==='knowledge'&&!knowledge)throw Error('Knowledge access is not enabled.');
 const rows=args.collection==='knowledge'?state.resources:(state[args.collection]||[]),q=args.query.toLowerCase();
 return {records:rows.filter(p=>`${p.title} ${p.description||p.notes||''} ${p.tags||''}`.toLowerCase().includes(q)).slice(0,8).map(p=>({id:p.id,title:p.title,description:(p.description||p.notes||'').slice(0,1000),url:p.url,repository:p.repository||'',tags:p.tags||'',status:p.status||''}))};
 }
 if(name==='propose_creation'){
 if(Object.keys(args).some(k=>!['title','description','url','repository','tags'].includes(k)))throw Error('Unexpected creation fields.');
 const record={...args,id:'pending',cover:'',links:'',status:'ongoing'};
 if(!validCollectionRecord(record))throw Error('Invalid creation fields or URL.');
 return {status:'awaiting_user_review',...propose(record)};
 }
 throw Error('Tool is not available.');
}
