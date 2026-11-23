import path from 'node:path';
/** Resolve only files below the public directory using the host's path rules. */
export function staticPath(root, pathname, paths=path){
 const publicRoot=paths.resolve(root,'public');
 const file=paths.resolve(publicRoot,'.'+(pathname==='/'?'/index.html':decodeURIComponent(pathname)));
 const relative=paths.relative(publicRoot,file);
 if(!relative||relative==='..'||relative.startsWith('..'+paths.sep)||paths.isAbsolute(relative))return null;
 return file;
}
