import {test} from 'node:test';
import assert from 'node:assert/strict';
import {win32,posix} from 'node:path';
import {staticPath} from '../src/static-path.mjs';
for(const [label,paths,root] of [['Windows',win32,'C:\\Users\\Example\\spectr'],['Linux',posix,'/workspace/spectr']]){
 test(label+' serves homepage and nested assets',()=>{assert.equal(staticPath(root,'/',paths),paths.join(root,'public','index.html'));assert.equal(staticPath(root,'/app.js',paths),paths.join(root,'public','app.js'));assert.equal(staticPath(root,'/assets/icon.svg',paths),paths.join(root,'public','assets','icon.svg'));});
 test(label+' rejects traversal and sibling-directory escapes',()=>{for(const url of ['/../server.mjs','/%2e%2e/server.mjs','/../public-other/file.txt'])assert.equal(staticPath(root,url,paths),null);});
}
test('Windows rejects encoded backslash traversal',()=>assert.equal(staticPath('C:\\app','/%5c..%5cserver.mjs',win32),null));
