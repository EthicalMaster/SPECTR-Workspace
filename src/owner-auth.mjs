import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export function validPasswordHash(value){
 return typeof value==='string' && /^s1:[0-9a-f]{32}:[0-9a-f]{128}$/.test(value);
}
export async function hashPassword(password){
 const salt=randomBytes(16).toString('hex');
 const key=await derive(password,salt,64,{N:32768,r:8,p:2,maxmem:64*1024*1024});
 return 's1:'+salt+':'+key.toString('hex');
}
export async function matchesPassword(input,encoded){
 if(typeof input!=='string'||Buffer.byteLength(input)>8192||!validPasswordHash(encoded))return false;
 const [,salt,key]=encoded.split(':');
 const actual=await derive(input,salt,64,{N:32768,r:8,p:2,maxmem:64*1024*1024});
 return timingSafeEqual(actual,Buffer.from(key,'hex'));
}
