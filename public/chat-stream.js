export async function streamChat(payload,{signal,onEvent}){
 const response=await fetch('/api/chat/stream',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
 if(!response.ok){let data;try{data=await response.json();}catch{}throw Error(data?.error||`Chat request failed (${response.status}).`);}
 if(!response.body)throw Error('Streaming is unavailable in this browser.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',complete=false;
 try{while(true){const {done,value}=await reader.read();if(done)break;pending+=decoder.decode(value,{stream:true});let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);if(!line)continue;const event=JSON.parse(line);if(event.type==='error')throw Error(event.message);if(event.type==='done')complete=true;onEvent(event);}}if(!complete)throw Error('Connection ended before the response completed.');}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
