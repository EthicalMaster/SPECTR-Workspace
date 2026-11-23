import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDeployment,safeOrigin,securityHeaders} from '../src/release-security.mjs';
test('production refuses missing credentials, insecure cookies and malformed origins',()=>{
 const e={NODE_ENV:'production',SPECTR_PASSWORD:'a-long-test-password',COOKIE_SECURE:'1',PUBLIC_ORIGIN:'https://spectr.example'};
 assert.doesNotThrow(()=>validateDeployment(e));
 for(const change of [{SPECTR_PASSWORD:''},{COOKIE_SECURE:'0'},{PUBLIC_ORIGIN:'http://spectr.example'},{PUBLIC_ORIGIN:'https://spectr.example/path'}])assert.throws(()=>validateDeployment({...e,...change}));
});
test('origin checks reject cross-site, malformed and wrong scheme requests',()=>{
 assert.equal(safeOrigin({origin:'https://spectr.example'},'https://spectr.example'),true);
 for(const headers of [{origin:'null'},{origin:'http://spectr.example'},{origin:'https://evil.example'},{'sec-fetch-site':'cross-site'}])assert.equal(safeOrigin(headers,'https://spectr.example'),false);
});
test('private deployment headers exclude indexing and embedding',()=>{const h={};securityHeaders({setHeader:(k,v)=>h[k]=v},{NODE_ENV:'production'});assert.match(h['Content-Security-Policy'],/frame-ancestors 'none'/);assert.equal(h['X-Robots-Tag'],'noindex, nofollow');assert.ok(h['Strict-Transport-Security']);});
