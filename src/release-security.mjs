import {validPasswordHash} from './owner-auth.mjs';
export function validateDeployment(env){
 if(env.NODE_ENV!=='production')return;
 if(!validPasswordHash(env.SPECTR_PASSWORD_HASH)&&(!env.SPECTR_PASSWORD||env.SPECTR_PASSWORD.length<16))throw Error('Production requires SPECTR_PASSWORD of at least 16 characters.');
 if(env.COOKIE_SECURE!=='1')throw Error('Production requires COOKIE_SECURE=1 and HTTPS.');
 let url;try{url=new URL(env.PUBLIC_ORIGIN);}catch{throw Error('Production requires PUBLIC_ORIGIN.');}
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('PUBLIC_ORIGIN must be an HTTPS origin without credentials, path or query.');
}
export function safeOrigin(headers,configured){
 if(headers['sec-fetch-site']==='cross-site')return false;
 if(!headers.origin)return true;
 try{const origin=new URL(headers.origin);return configured?origin.origin===new URL(configured).origin:origin.host===headers.host;}catch{return false;}
}
export function securityHeaders(res,env){
 res.setHeader('Permissions-Policy','camera=(), geolocation=(), microphone=(self)');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
 if(env.NODE_ENV==='production')res.setHeader('Strict-Transport-Security','max-age=31536000');
}
