import {execFileSync} from 'node:child_process';
const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024});
const patterns=[['provider-token',/(?:gsk_|sk-proj-|ghp_|github_pat_)[A-Za-z0-9_-]{24,}/],['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/]];
let count=0,findings=[];
for(const row of git(['rev-list','--objects','HEAD']).trim().split('\n')){const split=row.indexOf(' ');if(split<0)continue;const oid=row.slice(0,split),path=row.slice(split+1);if(git(['cat-file','-t',oid]).trim()!=='blob')continue;const data=git(['cat-file','blob',oid]);count++;for(const [kind,pattern] of patterns)if(pattern.test(data))findings.push({path,object:oid,kind});}
console.log(JSON.stringify({scope:'HEAD history only; limited known token patterns, not a comprehensive secret audit',blobs:count,findings},null,2));if(findings.length)process.exitCode=1;
