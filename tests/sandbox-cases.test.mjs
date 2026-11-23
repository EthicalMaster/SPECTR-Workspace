import test from 'node:test';
import assert from 'node:assert/strict';
import {difference,validExercises} from '../public/sandbox-cases.js';
test('comparison tolerates Windows and final line endings while retaining blank lines and spaces',()=>{
 assert.equal(difference('1\r\n2\r\n','1\n2'),0);
 assert.equal(difference('1\n2','1\n3'),2);
 assert.equal(difference('4 ','4'),1);
 assert.equal(difference('x\n\n','x\n'),2);
});
test('saved exercises permit legacy workspaces and empty inputs and scope names by runtime',()=>{
 const p={runtime:'cpp',name:'solution',code:'int main(){}',cases:[{name:'Empty',input:'',expected:''}]};
 assert(validExercises());assert(validExercises([p,{...p,runtime:'python'}]));
 assert(!validExercises([p,p]));assert(!validExercises([{...p,cases:[{...p.cases[0],expected:1}]}]));
});
