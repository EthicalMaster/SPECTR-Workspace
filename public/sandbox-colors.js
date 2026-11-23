// Tokenize for display only. The editor keeps the original source as plain text.
export function coloredSource(source, language, escape) {
 const html = language === 'html';
 const pattern = html
  ? /<!--[\s\S]*?(?:-->|$)|<\/?[\w:-]+|\/?>|"[^"]*(?:"|$)|'[^']*(?:'|$)|[\w:-]+(?=\s*=)/g
  : /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\.|[^`\\])*`?|\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b|\b[A-Za-z_]\w*\b/g;
 const python = language === 'python';
 const tokens = python ? /#[^\n]*|"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g : pattern;
 const keywords = new Set('if else elif for while do in of return break continue switch case default class struct public private protected void int char float double long short unsigned bool auto const let var def function import from as try except catch throw raise new delete using namespace static template typename async await yield range print True False None true false null nullptr include'.split(' '));
 let out = '', end = 0;
 for (const match of source.matchAll(tokens)) {
  const word = match[0];
  let kind;
  if (word.startsWith('<!--') || (!html && (word.startsWith('//') || word.startsWith('/*') || python && word.startsWith('#')))) kind = 'comment';
  else if (/^["'`]/.test(word)) kind = 'string';
  else if (/^\d/.test(word)) kind = 'number';
  else if (html || word.startsWith('#') || keywords.has(word)) kind = 'keyword';
  out += escape(source.slice(end, match.index)) + (kind ? '<span class="syn-' + kind + '">' + escape(word) + '</span>' : escape(word));
  end = match.index + word.length;
 }
 return out + escape(source.slice(end));
}
