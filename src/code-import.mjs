import {inflateRawSync} from 'node:zlib';
import {allowedCodePath,validFiles,MAX_FILE,MAX_PROJECT} from '../public/code-model.js';
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
export function importZip(buf){
 if(!Buffer.isBuffer(buf)||buf.length>10*1024*1024||buf.length<22)throw Error('ZIP must be at most 10 MB.');
 let end=-1;for(let i=buf.length-22;i>=Math.max(0,buf.length-65557);i--)if(buf.readUInt32LE(i)===0x06054b50&&i+22+buf.readUInt16LE(i+20)===buf.length){end=i;break;}
 if(end<0)throw Error('Invalid ZIP directory.');const n=buf.readUInt16LE(end+10),size=buf.readUInt32LE(end+12),start=buf.readUInt32LE(end+16);
 if(buf.readUInt16LE(end+4)||buf.readUInt16LE(end+6)||buf.readUInt16LE(end+8)!==n||n>500||start+size!==end)throw Error('Split, ZIP64, or oversized ZIP directories are unsupported.');
 const files=[],skipped=[];let at=start,total=0;
 for(let i=0;i<n;i++){
 if(at+46>end||buf.readUInt32LE(at)!==0x02014b50)throw Error('Invalid ZIP entry.');const flags=buf.readUInt16LE(at+8),method=buf.readUInt16LE(at+10),crc=buf.readUInt32LE(at+16),packed=buf.readUInt32LE(at+20),length=buf.readUInt32LE(at+24),nl=buf.readUInt16LE(at+28),ex=buf.readUInt16LE(at+30),cm=buf.readUInt16LE(at+32),mode=buf.readUInt32LE(at+38)>>>16,off=buf.readUInt32LE(at+42);
 if(at+46+nl+ex+cm>end)throw Error('Invalid ZIP name.');const name=buf.subarray(at+46,at+46+nl).toString('utf8');at+=46+nl+ex+cm;
 if(name.endsWith('/'))continue;
 if(!allowedCodePath(name)||(mode&0xf000)===0xa000){skipped.push({path:name,reason:'Unsupported, sensitive, generated or unsafe path'});continue;}
 if(flags&1||![0,8].includes(method)){skipped.push({path:name,reason:'Encrypted or unsupported compression'});continue;}
 if(length>MAX_FILE||total+length>MAX_PROJECT||files.length>=80){skipped.push({path:name,reason:'File or project size limit'});continue;}
 if(off+30>start||buf.readUInt32LE(off)!==0x04034b50)throw Error('Invalid ZIP file offset.');const lnl=buf.readUInt16LE(off+26),lex=buf.readUInt16LE(off+28),data=off+30+lnl+lex;
 if(data+packed>start||buf.subarray(off+30,off+30+lnl).toString('utf8')!==name||buf.readUInt16LE(off+8)!==method)throw Error('Mismatched ZIP entry.');
 let bytes;try{bytes=method===0?buf.subarray(data,data+packed):inflateRawSync(buf.subarray(data,data+packed),{maxOutputLength:MAX_FILE});}catch{throw Error('Invalid or oversized compressed file.');}
 if(bytes.length!==length||crc32(bytes)!==crc)throw Error('ZIP integrity check failed.');let content;try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{skipped.push({path:name,reason:'Not UTF-8 text'});continue;}
 if(content.includes('\0')){skipped.push({path:name,reason:'Binary content'});continue;}files.push({path:name,content});total+=length;
 }
 if(at!==end||!validFiles(files))throw Error('ZIP has duplicate paths or invalid source files.');return {files,skipped};
}
