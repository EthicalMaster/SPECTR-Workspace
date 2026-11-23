import {readFile,writeFile,copyFile,rename} from 'node:fs/promises';
import {providerConfig,providerTurn} from '../src/providers.mjs';
const envPath=new URL('../.env',import.meta.url);
try {
 const config=providerConfig(process.env);
 if(process.env.AI_DIRECT_PROVIDERS!=='1')throw Error('Use Setup-Direct-AI.ps1 to configure direct providers.');
 const routes=[config,...(config.fallback?[config.fallback]:[])];
 for(const route of routes){
  const {fallback,...single}=route;
  console.log(`Checking ${single.label}: authenticated streaming and tool calls...`);
  let valid=false;
  const tool={type:'function',function:{name:'spectr_connection_check',description:'Verify the connection. Call this with ok true.',parameters:{type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false}}};
  try {
   for await(const event of providerTurn({...single,maxTokens:1024},[{role:'user',content:'Call spectr_connection_check with ok=true now. Do not write a text response.'}],[tool],AbortSignal.timeout(45000),fetch,{budget:{remaining:0}})){
    if(event.type==='turn')valid=event.calls.some(call=>call.function.name==='spectr_connection_check'&&JSON.parse(call.function.arguments).ok===true);
   }
  }catch(error){throw Error(`${single.label}: ${error.message}`);}
  if(!valid)throw Error(`${single.label} responded but did not return the required tool call. Configuration was not saved.`);
  console.log(`${single.label}: PASS`);
 }
 const original=await readFile(envPath,'utf8');
 const settings={AI_DIRECT_PROVIDERS:'1',AI_DIRECT_GROQ_KEY:process.env.AI_DIRECT_GROQ_KEY||'',AI_DIRECT_CF_ACCOUNT_ID:process.env.AI_DIRECT_CF_ACCOUNT_ID||'',AI_DIRECT_CF_TOKEN:process.env.AI_DIRECT_CF_TOKEN||''};
 let updated=original;
 for(const [key,value] of Object.entries(settings)){
  if(/[\r\n"'\s]/.test(value))throw Error(`Invalid whitespace or quoting in ${key}.`);
  updated=updated.replace(new RegExp('^\\s*'+key+'\\s*=.*(?:\\r?\\n|$)','gm'),'');
  updated=updated.trimEnd()+`\n${key}=${value}\n`;
 }
 await copyFile(envPath,new URL('../.env.before-direct-ai',import.meta.url));
 const temporary=new URL('../.env.direct-tmp',import.meta.url);
 await writeFile(temporary,updated,{mode:0o600});
 await rename(temporary,envPath);
 console.log('Saved. Restart SPECTR. Direct Groq is primary; configured Cloudflare is the backup. Existing router settings remain available by setting AI_DIRECT_PROVIDERS=0.');
}catch(error){console.error(error.message);process.exitCode=1;}
