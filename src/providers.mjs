import {paceRequest} from './request-pacing.mjs';
import {budgetRequest} from './request-budget.mjs';
import {setTimeout as delay} from 'node:timers/promises';
/** Provider-neutral stream adapter. Credentials never leave the server response boundary. */
export function providerConfig(env=process.env){
 const provider=env.AI_PROVIDER||'ollama';
 if(!['ollama','openai-compatible'].includes(provider))throw Error('AI_PROVIDER must be ollama or openai-compatible.');
 const model=env.AI_MODEL|| (provider==='ollama'?env.OLLAMA_MODEL:'')||'';
 const base=env.AI_BASE_URL||(provider==='ollama'?(env.OLLAMA_URL||'http://127.0.0.1:11434'):'');
 if(base){const u=new URL(base);if(u.username||u.password||u.search||u.hash||!['https:','http:'].includes(u.protocol))throw Error('Invalid AI_BASE_URL.');if(u.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Use HTTPS for a remote AI endpoint.');}
 const maxTokens=Number(env.AI_MAX_OUTPUT_TOKENS||2048);
 if(!Number.isInteger(maxTokens)||maxTokens<256||maxTokens>16384)throw Error('AI_MAX_OUTPUT_TOKENS must be an integer from 256 to 16384.');
 const requestBudget=Number(env.AI_REQUEST_TOKEN_BUDGET||7000);
 if(!Number.isInteger(requestBudget)||requestBudget<1024||requestBudget>131072)throw Error('AI_REQUEST_TOKEN_BUDGET must be between 1024 and 131072.');
 const minRequestIntervalMs=Number(env.AI_MIN_REQUEST_INTERVAL_MS||0);
 if(!Number.isInteger(minRequestIntervalMs)||minRequestIntervalMs<0||minRequestIntervalMs>120000)throw Error('AI_MIN_REQUEST_INTERVAL_MS must be between 0 and 120000.');
 const result={minRequestIntervalMs,requestBudget,maxTokens,provider,model,base:base.replace(/\/$/,''),key:env.AI_API_KEY||'',tools:env.AI_TOOLS==='1',vision:env.AI_VISION==='1',configured:!!(model&&base)};
 if(env.AI_DIRECT_PROVIDERS==='1'){
  const routes=[];
  const direct={...result,provider:'openai-compatible',configured:true,minRequestIntervalMs:0,vision:false};
  if(env.AI_DIRECT_GROQ_KEY?.trim())routes.push({...direct,label:'Groq',base:'https://api.groq.com/openai/v1',model:env.AI_DIRECT_GROQ_MODEL||'openai/gpt-oss-120b',key:env.AI_DIRECT_GROQ_KEY.trim()});
  if(env.AI_DIRECT_CF_TOKEN?.trim()){
   if(!/^[a-f0-9]{32}$/i.test(env.AI_DIRECT_CF_ACCOUNT_ID||''))throw Error('AI_DIRECT_CF_ACCOUNT_ID must be your 32-character Cloudflare account ID.');
   routes.push({...direct,label:'Cloudflare',base:`https://api.cloudflare.com/client/v4/accounts/${env.AI_DIRECT_CF_ACCOUNT_ID}/ai/v1`,model:env.AI_DIRECT_CF_MODEL||'@cf/openai/gpt-oss-120b',key:env.AI_DIRECT_CF_TOKEN.trim()});
  }
  if(!routes.length)throw Error('Direct providers enabled but no Groq key or Cloudflare token is configured.');
  const primary={...routes[0],...(routes[1]?{fallback:routes[1]}:{})};
  const visionBase=routes.find(r=>r.label===(env.AI_VISION_ROUTE||'groq').replace(/^groq$/i,'Groq').replace(/^cloudflare$/i,'Cloudflare'));
  if(env.AI_VISION==='1'&&visionBase&&(visionBase.label==='Groq'||env.AI_VISION_MODEL)){primary.visionReader={...visionBase,model:env.AI_VISION_MODEL||'qwen/qwen3.8-27b',vision:true,tools:false,fallback:undefined};}
  if(env.AI_MULTI_MODEL!=='0'){const groq=routes.find(r=>r.label==='Groq');primary.alternatives=[...routes.slice(1),...(groq?(env.AI_EXTRA_GROQ_MODELS||'qwen/qwen3.8-27b,openai/gpt-oss-20b').split(',').map(x=>x.trim()).filter(Boolean).slice(0,4).map(model=>({...groq,model})):[])];}
  return primary;
 }
 return result;
}
export function publicProvider(c){return {provider:c.provider,model:c.model,configured:c.configured,tools:c.tools,vision:!!(c.vision||c.visionReader),visionModel:c.visionReader?.model||(c.vision?c.model:null)};}
export async function* lines(body){
 if(!body)throw Error('Provider returned no stream.');
 const decoder=new TextDecoder();let pending='',bytes=0;
 for await(const chunk of body){bytes+=chunk.length;if(bytes>2e6)throw Error('Provider response exceeded the safety limit.');pending+=decoder.decode(chunk,{stream:true});let i;while((i=pending.indexOf('\n'))>=0){yield pending.slice(0,i).replace(/\r$/,'');pending=pending.slice(i+1);}if(pending.length>300000)throw Error('Provider frame is too large.');}
 pending+=decoder.decode();if(pending)yield pending.replace(/\r$/,'');
}
async function* sse(body){let data=[];for await(const line of lines(body)){if(line===''){if(data.length){yield data.join('\n');data=[];}}else if(line.startsWith('data:'))data.push(line.slice(5).replace(/^ /,''));}if(data.length)yield data.join('\n');}
function compatibleMessages(messages){return messages.map(m=>{const {images,...rest}=m;if(!images?.length)return rest;return {...rest,content:[{type:'text',text:m.content},...images.map(base64=>({type:'image_url',image_url:{url:`data:image/${base64.startsWith('iVBOR')?'png':base64.startsWith('/9j/')?'jpeg':'webp'};base64,${base64}`}}))]};});}
async function* singleTurn(c,messages,tools,signal,fetcher=fetch){
 const budget=budgetRequest(c,messages,tools);messages=budget.messages;c={...c,maxTokens:budget.maxTokens};
 console.info(`[SPECTR request] estimated_input=${budget.input} max_output=${budget.maxTokens} budget=${budget.limit} tools=${tools.length} omitted_history=${budget.removed}`);
 const ollama=c.provider==='ollama';
 let wireMessages=ollama?messages.map(m=>m.role==='tool'?{role:'tool',tool_name:m.name,content:m.content}:m.tool_calls?{...m,tool_calls:m.tool_calls.map(t=>({...t,function:{...t.function,arguments:JSON.parse(t.function.arguments)}}))}:m):compatibleMessages(messages);
 if(c.base==='https://api.groq.com/openai/v1')wireMessages=wireMessages.map(({name,...m})=>m);
 const response=await fetcher(c.base+(ollama?'/api/chat':'/chat/completions'),{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',...(c.key?{Authorization:`Bearer ${c.key}`}:{})},body:JSON.stringify({model:c.model,messages:wireMessages,stream:true,...(tools.length?{tools,...(!ollama?{tool_choice:'auto'}:{})}:(!ollama?{tool_choice:'none'}:{})),...(ollama?{options:{num_predict:c.maxTokens??2048}}:{max_tokens:c.maxTokens??2048})})});
 if(!response.ok){
 const retry=response.headers.get('retry-after');await response.body?.cancel();
 const hint={429:'The router or provider is temporarily limiting requests or has no available route. Check router cooldowns and quota.',502:'The router could not complete an upstream request. Check its logs for tool-call rejection or provider failure.',503:'The provider is unavailable. Try again later.',401:'Provider authentication failed. Check the credential for the selected route.',403:'The provider denied this request. Check model access and permissions.'}[response.status]||'Check the selected model and router logs.';
 const error=Error(`${c.label||'AI provider'} HTTP ${response.status}. ${hint}${retry&&/^\d{1,6}$/.test(retry)?' Retry after '+retry+' seconds.':''}`);
 error.status=response.status;
 const seconds=retry&&/^\d{1,6}$/.test(retry)?Number(retry):retry?Math.ceil((Date.parse(retry)-Date.now())/1000):NaN;
 error.retryMs=Number.isFinite(seconds)?Math.max(1000,seconds*1000):65000;
 throw error;
 }
 let ended=false,text='',calls=new Map();
 const frames=ollama?lines(response.body):sse(response.body);
 for await(const frame of frames){
 signal?.throwIfAborted();if(!frame)continue;if(frame==='[DONE]'){ended=true;break;}
 let data;try{data=JSON.parse(frame);}catch{throw Error('Provider sent malformed stream data.');}
 if(data.error)throw Error('The provider reported an error during generation.');
 const choice=data.choices?.[0],delta=ollama?data.message:choice?.delta;
 if(choice?.finish_reason==='length'||data.done_reason==='length')throw Error('Model reached its output limit. Partial response retained.');
 if(choice?.finish_reason==='error')throw Error('Provider interrupted generation.');
 if((ollama&&data.done)||(!ollama&&choice?.finish_reason))ended=true;
 if(delta?.content){if(typeof delta.content!=='string')throw Error('Unsupported provider content.');text+=delta.content;if(text.length>100000)throw Error('Reply is too large.');yield {type:'text',delta:delta.content};}
 for(const [i,t] of (delta?.tool_calls||[]).entries()){
 const index=t.index??i;if(!Number.isInteger(index)||index<0||index>7)throw Error('Too many tool calls.');
 const prev=calls.get(index)||{id:'',name:'',args:''};
 if(ollama){prev.id=t.id||`call_${index}`;prev.name=t.function?.name||'';prev.args=JSON.stringify(t.function?.arguments||{});}
 else{prev.id+=t.id||'';prev.name+=t.function?.name||'';prev.args+=t.function?.arguments||'';}
 if(prev.args.length>24000||prev.name.length>100||prev.id.length>200)throw Error('Tool call is too large.');calls.set(index,prev);
 }
 }
 if(!ended)throw Error('Provider stream ended before completion.');
 yield {type:'turn',text,calls:[...calls.values()].map((t,i)=>({id:t.id||`call_${i}`,type:'function',function:{name:t.name,arguments:t.args||'{}'}}))};
}

const recoveryRoutes=new WeakMap();
// Retry only a rejected HTTP request, never a partially received stream or a tool.
export async function* providerTurn(c,messages,tools,signal,fetcher=fetch,{onRetry=()=>{},budget={remaining:1},wait=delay}={}){
 const original=c;
 const hasImages=messages.some(m=>m.images?.length||Array.isArray(m.content)&&m.content.some(p=>p.type==='image_url'));
 const candidates=hasImages?[]:(c.alternatives||[c.fallback]).filter(Boolean).filter(r=>!tools.length||r.tools!==false);
 const routes=[c,...candidates].filter((r,i,all)=>all.findIndex(x=>x.base===r.base&&x.model===r.model)===i);let index=0;
 const fallback=routes[1];
 const remembered=recoveryRoutes.get(original);
 if(fallback&&remembered?.until>Date.now()){const at=routes.findIndex(r=>r.base===remembered.base&&r.model===remembered.model);if(at>0)routes.unshift(routes.splice(at,1)[0]);c=routes[0];}
 const preview=budgetRequest(c,messages,tools);
 if(preview.compacted)onRetry({type:'status',message:'Condensing older tool evidence to fit this model; full activity stays visible.'});
 if(preview.removed)onRetry({type:'status',message:`Using recent context (${preview.removed} older messages omitted). Your full conversation remains saved.`});
 for(;;){
  let emitted=false;
  try{await paceRequest(c,{signal,onStatus:onRetry});for await(const event of singleTurn(c,messages,tools,signal,fetcher)){emitted=true;yield event;}return;}
  catch(error){
   if(!emitted&&!signal?.aborted&&index+1<routes.length&&([408,429,502,503,504,404].includes(error.status)||error.message==='fetch failed')){
    const failed=c;c=routes[++index];recoveryRoutes.set(original,{base:c.base,model:c.model,until:Date.now()+60000});
    onRetry({type:'status',message:`${failed.label||'Provider'} unavailable (${error.status?'HTTP '+error.status:'connection failure'}). Continuing this step with ${c.label||'backup provider'} (${c.model}); completed tools are retained.`});
    continue;
   }
   if(emitted||error.status!==429||budget.remaining<=0||error.retryMs>65000||signal?.aborted)throw error;
   budget.remaining--;
   onRetry({type:'status',message:`Rate limit reached. Waiting ${Math.ceil(error.retryMs/1000)} seconds before retrying this model step; completed tools are kept. You can press Stop.`});
   await wait(error.retryMs,undefined,{signal});
   signal?.throwIfAborted();
  }
 }
}
