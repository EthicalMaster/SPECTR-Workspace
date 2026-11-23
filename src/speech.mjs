export function speechConfig(env=process.env){
 const provider=env.TTS_PROVIDER||(env.RENDER==='true'?'browser':'kokoro');
 if(provider==='browser'||(env.RENDER==='true'&&provider==='kokoro'))return {provider:'browser',configured:false};
 if(!['kokoro','elevenlabs'].includes(provider))throw Error('TTS_PROVIDER must be browser, kokoro or elevenlabs.');
 if(provider==='kokoro')return {provider:'kokoro',configured:true,voice:'af_bella',model:'kokoro'};
 const key=env.ELEVENLABS_API_KEY||'',voice=env.ELEVENLABS_VOICE_ID||'';
 return {provider:'elevenlabs',key,voice,configured:!!(key&&/^[a-zA-Z0-9_-]{1,100}$/.test(voice)),model:env.ELEVENLABS_MODEL||'eleven_multilingual_v2'};
}
export async function generateSpeech(text,config,{signal,request=fetch,voice:chosenVoice}={}){
 if(!config.configured)throw Error(config.provider==='browser'?'Voice is handled by your device.':'ElevenLabs is not configured. Check the API key and voice ID in .env and restart.');
 if(typeof text!=='string'||!text.trim()||text.length>2500)throw Error('Voice replies must contain 1–2,500 characters. Read longer replies in Assistant.');
 const local=config.provider==='kokoro';
 const selected=chosenVoice||'af_bella';
 if(local&&!['af_bella','am_onyx'].includes(selected))throw Error('Choose Bella or Onyx.');
 const endpoint=local?'http://127.0.0.1:8880/v1/audio/speech':'https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(config.voice)+'?output_format=mp3_44100_128';
 const payload=local?{model:'kokoro',input:text,voice:selected,response_format:'mp3',speed:1}: {text,model_id:config.model};
 let r;try{r=await request(endpoint,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json',...(!local?{'xi-api-key':config.key}:{})},body:JSON.stringify(payload)});}catch(e){if(signal?.aborted)throw e;throw Error(local?'Local voice service is unavailable. Start the spectr-kokoro Docker container.':'Could not reach ElevenLabs.');}
 if(!r.ok){await r.body?.cancel();if(local)throw Error('Kokoro returned HTTP '+r.status+'. Check docker logs spectr-kokoro.');throw Error(r.status===401?'ElevenLabs rejected the API key.':r.status===403?'ElevenLabs denied access. Check Text to Speech permission and voice availability for your plan.':r.status===429?'ElevenLabs usage or rate limit reached.':`ElevenLabs returned HTTP ${r.status}. Check voice access and account allowance.`);}
 if(!r.headers.get('content-type')?.includes('audio/')){await r.body?.cancel();throw Error('Speech service returned no audio.');}
 const chunks=[];let size=0;
 for await(const chunk of r.body){size+=chunk.length;if(size>8e6)throw Error('Speech audio exceeded the size limit.');chunks.push(chunk);}
 if(!size)throw Error('Speech service returned empty audio.');
 return Buffer.concat(chunks);
}
