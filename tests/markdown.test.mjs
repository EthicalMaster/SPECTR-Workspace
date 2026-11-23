import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markdown} from '../public/markdown.js';
test('reply formatting renders structure and keeps executable content inert',()=>{
 const result=markdown('# Plan\n\n**Start here**\n\n- One\n- Two\n\n```js\n<script>alert(1)</script>\n```');
 assert.match(result,/<h3>Plan<\/h3>/);assert.match(result,/<strong>Start here<\/strong>/);assert.match(result,/<ul><li>One<\/li><li>Two<\/li><\/ul>/);assert.ok(!result.includes('<script>'));
 assert.ok(!markdown('<img src=x onerror=alert(1)>').includes('<img'));
 assert.match(markdown('`**literal**`'),/<code>\*\*literal\*\*<\/code>/);
});
