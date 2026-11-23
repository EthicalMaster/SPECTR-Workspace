import test from 'node:test';
import assert from 'node:assert/strict';
import {chatTitle} from '../public/chat-title.js';
test('first reply titles use readable prose or a heading and fit the picker',()=>{
 assert.equal(chatTitle('Sure!\n\n## **Graph traversal with BFS**\nUse a queue.'),'Graph traversal with BFS');
 assert.equal(chatTitle('Use a queue. Then mark each node.'),'Use a queue.');
 assert.ok(Array.from(chatTitle('Graph traversal '.repeat(20))).length<=72);
 assert.equal(chatTitle('```cpp\nint main() {}\n```'),'Assistant reply');
});
