import test from 'node:test';
import assert from 'node:assert/strict';
import {PassThrough} from 'node:stream';
import {EventEmitter} from 'node:events';
import {liveTerminal} from '../src/live-terminal.mjs';
test('live terminal retains one interpreter across inputs and scopes each handle to its login',async()=>{
 const proc=new EventEmitter();for(const key of ['stdin','stdout','stderr'])proc[key]=new PassThrough();
 proc.kill=()=>{};let removed,received='';proc.stdin.on('data',b=>received+=b);
 const handle=liveTerminal({hosted:false,launch:(cmd,args)=>{
  assert.equal(cmd,'docker');assert(args.includes('--network=none'));assert(args.includes('-u'));return proc;
 },remove:name=>{removed=name;}});
 const {id}=await handle('owner','start',{code:'print(input())'});
 try{
  await assert.rejects(handle('other','input',{id,line:'no'}));
  await assert.rejects(handle('other','start',{code:'print(1)'}));
  proc.stdout.write('Guess? ');
  const first=await handle('owner','poll',{id});assert.equal(first.text,'Guess? ');
  await handle('owner','input',{id,line:'3'});proc.stdout.write('Again? ');
  assert.equal((await handle('owner','poll',{id,offset:first.offset})).text,'Again? ');
  await handle('owner','input',{id,line:'5'});assert.equal(received,'3\n5\n');
 }finally{await handle('owner','stop',{id});}
 assert.match(removed,/^spectr-live-/);assert((await handle('owner','poll',{id})).done);
});
