import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markdown} from '../public/markdown.js';
import {personality} from '../src/personality.mjs';
test('matrices and aligned derivations render before Markdown line processing',()=>{
 const result=markdown(String.raw`M₁
\[
\begin{bmatrix}
1 & 4 & 3 & 2\\
2 & 3 & 1 & 4\\
3 & 4 & 2 & 1
\end{bmatrix}
\]

$$\begin{aligned}x+2&=5\\x&=3\end{aligned}$$`);
 assert.equal((result.match(/class="math-block"/g)||[]).length,2);
 assert.match(result,/<mtable/);assert.match(result,/application\/x-tex/);
 assert.ok(!result.includes('katex-error'));assert.ok(!result.includes('SPECTRMATHPLACEHOLDER'));
});
test('inline formula delimiters work without interpreting currency, code or links',()=>{
 const result=markdown(String.raw`A fraction \(\frac{1}{2}\) and $x^2$.
Cost $5 and $10. Literal \$x$.
\`$a+b$\` [source](https://example.com/$x$)

\`\`\`tex
\[x^2\]
\`\`\``.replace(/\\`/g,'`'));
 assert.equal((result.match(/class="math-inline"/g)||[]).length,2);
 assert.match(result,/Cost \$5 and \$10/);assert.match(result,/<code>\$a\+b\$<\/code>/);
 assert.match(result,/href="https:\/\/example.com\/\$x\$"/);
 assert.match(result,/<pre><code>\\\[x\^2\\\]<\/code><\/pre>/);
});
test('partial and invalid expressions are readable and never crash a stream render',()=>{
 const partial=String.raw`\[\begin{bmatrix}1 & 2\\`;
 assert.doesNotThrow(()=>markdown(partial));assert.ok(!markdown(partial).includes('class="katex"'));
 const invalid=markdown(String.raw`\[\frac{1}{\]`);assert.match(invalid,/katex-error/);
 assert.doesNotThrow(()=>markdown(String.raw`\(\def\x{\x}\x\)`));
});
test('math cannot create trusted URLs or HTML and raw input stays escaped',()=>{
 const result=markdown(String.raw`\(\href{javascript:alert(1)}{click}\)
\(\includegraphics{https://example.com/track.png}\)
\(\htmlClass{injected}{x}\)
\[<script>alert(1)</script>\]`);
 assert.ok(!result.includes('<script>'));assert.ok(!result.includes('<img'));
 assert.ok(!result.includes('href="javascript:'));assert.ok(!result.includes('class="injected"'));
});
test('teaching instructions preserve real math delimiters and remain context-sensitive',()=>{
 const prompt=personality();assert.match(prompt,/Use \\\( \.\.\. \\\)/);
 assert.match(prompt,/Do not turn casual or work requests into lessons/);
 assert.match(prompt,/unclear/);assert.match(prompt,/never claim a check was run/);
});
