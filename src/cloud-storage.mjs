// Server-side only. Uses an ordinary dedicated Auth user; never a service-role key.
export function cloudConfig(env=process.env){
 const get=k=>String(env['SPECTR_SUPABASE_'+k]||'').trim();
 const url=get('URL'),key=get('PUBLISHABLE_KEY'),email=get('EMAIL'),password=env.SPECTR_SUPABASE_PASSWORD,userId=get('USER_ID'),bucket=get('BUCKET');
 if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url))throw Error('Set a valid HTTPS SPECTR_SUPABASE_URL without a trailing slash.');
 if(!key.startsWith('sb_publishable_'))throw Error('Use the project publishable key (sb_publishable_), not a secret or service-role key.');
 if(!email||!password||! /^[a-f0-9-]{36}$/.test(userId)||bucket!=='spectr-private')throw Error('Complete the dedicated SPECTR Supabase user settings and spectr-private bucket.');
 return {url,key,email,password,userId,bucket};
}
export function cloudStorage(config,{fetcher=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 let token,expires=0,login;
 async function request(path,options={}){
  const loginRequest=path==='/auth/v1/token?grant_type=password';
  const attempts=loginRequest||(options.method||'GET')==='GET'?3:1;
  const hints={
   ENOTFOUND:'DNS could not resolve the configured Supabase hostname.',
   EAI_AGAIN:'The DNS lookup temporarily failed.',
   ECONNRESET:'The connection was reset.',
   ENETUNREACH:'The network is unreachable.',
   ETIMEDOUT:'The connection timed out.',
   UND_ERR_CONNECT_TIMEOUT:'The connection timed out.',
   TIMEOUT:'The request exceeded 20 seconds.'
  };
  for(let attempt=1;attempt<=attempts;attempt++){
   try{return await fetcher(config.url+path,{...options,redirect:'error',signal:AbortSignal.timeout(20000)});}
   catch(error){
    const cause=error?.cause;
    const codes=[cause?.code,...(Array.isArray(cause?.errors)?cause.errors.map(e=>e?.code):[])];
    const code=error?.name==='TimeoutError'?'TIMEOUT':codes.find(c=>Object.hasOwn(hints,c));
    if(code&&attempt<attempts){await wait(1000*attempt);continue;}
    const detail=code?hints[code]+' ('+code+')':'No HTTP response was received. Check network, proxy and TLS settings.';
    throw Error('Supabase '+(loginRequest?'sign-in':'storage request')+' failed after '+attempt+' attempt(s). '+detail);
   }
  }
 }
 async function authenticate(){
  if(token&&Date.now()<expires)return;
  if(login)return login;
  login=(async()=>{
   const r=await request('/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},body:JSON.stringify({email:config.email,password:config.password})});
   if(!r.ok)throw Error('Cloud login failed (HTTP '+r.status+'). Check the dedicated user credentials and confirmation status.');
   const s=await r.json();if(s.user?.id!==config.userId||typeof s.access_token!=='string')throw Error('Cloud identity mismatch. No storage operations performed.');
   token=s.access_token;expires=Date.now()+Math.max(0,(Number(s.expires_in)||3600)-60)*1000;
  })();try{await login;}finally{login=null;}
 }
 function objectPath(name){if(!/^(checks\/[a-f0-9-]{36}|artifacts\/[a-f0-9]{32})\.json$/.test(name))throw Error('Invalid cloud object path; temporary checks or artifacts only.');return '/storage/v1/object/'+config.bucket+'/'+name;}
 async function operation(name,method,body,{anonymous=false,update=false}={}){
  const path=objectPath(name);if(!anonymous)await authenticate();
  const headers={apikey:config.key,...(!anonymous?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json','Cache-Control':'no-cache'};
  if(method==='POST')headers['x-upsert']='false';
  return request(path,{method:update?'PUT':method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
 }
 async function checked(r){if(!r.ok)throw Error('Cloud storage operation failed (HTTP '+r.status+'). Check bucket policies and quotas.');return r;}
 return {
  authenticate,
  async records(query='',method='GET',body){
   if(!/^[a-zA-Z0-9_.,=&%*-]*$/.test(query))throw Error('Invalid record query.');
   await authenticate();
   const r=await checked(await request('/rest/v1/spectr_records?'+query,{method,headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation','Cache-Control':'no-cache'},...(body!==undefined?{body:JSON.stringify(body)}:{})}));
   return r.json();
  },
  async put(name,value,update=false){await checked(await operation(name,'POST',value,{update}));},
  async get(name){return (await checked(await operation(name,'GET'))).json();},
  async anonymousDenied(name){const r=await operation(name,'GET',undefined,{anonymous:true});await r.arrayBuffer();return [400,401,403,404].includes(r.status);},
  async remove(name){objectPath(name);await authenticate();await checked(await request('/storage/v1/object/'+config.bucket,{method:'DELETE',headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[name]})}));}
 };
}
