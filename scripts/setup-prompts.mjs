import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';

export async function promptOwner(origin, code) {
 const {stdin,stdout}=process;
 let hidden=false;
 const output=new Writable({write(chunk,enc,done){if(!hidden)stdout.write(chunk);done();}});
 const rl=createInterface({input:stdin,output,terminal:true,historySize:0});
 async function ask(label,secret=false){
  stdout.write(label+' ');
  hidden=secret;
  try{return await rl.question('');}finally{hidden=false;if(secret)stdout.write('\n');}
 }
 try{
  console.log('First installation · press Enter for the defaults. Cloud setup instructions: setup/Getting-started.html');
  const name=(await ask('Workspace name [SPECTR]:')).trim()||'SPECTR';
  const password=await ask('Workspace password (16+ characters, hidden):',true);
  if(password!==await ask('Repeat password:',true))throw Error('Passwords differ.');
  const storage=(await ask('Storage [local] or supabase:')).trim().toLowerCase()||'local';
  const b={code,name,password,storage};
  if(storage==='supabase'){
   console.log('Prepare your own project using the guide first.');
   for(const [key,label] of Object.entries({url:'Project URL',publishable:'Publishable key',email:'Dedicated Auth user email',dbpass:'Auth user password',uid:'Auth user UUID'}))b[key]=await ask(label+':',key==='dbpass');
  }
  b.provider=(await ask('AI provider [skip], groq, cloudflare or ollama:')).trim().toLowerCase()||'skip';
  if(b.provider==='ollama')b.model=await ask('Installed Ollama model name:');
  if(b.provider==='cloudflare')b.account=await ask('Cloudflare account ID:');
  if(['groq','cloudflare'].includes(b.provider))b.key=await ask('Provider API credential (hidden):',true);
  const r=await fetch(origin+'/claim',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(b)});
  if(!r.ok)throw Error(await r.text());
  console.log('Workspace ready. Open '+origin);
 }finally{rl.close();}
}
