export const GAME_KEYS=Object.freeze(['spectr.mindrooms.v1','spectr.blackout.v1','spectr.duel.v1','spectr.uno.config.v1','spectr.uno.match.v1','spectr.uno.preferences.v1','spectr.uno.stats.v1']);
const LIMIT=2*1024*1024;
export function parseGameBackup(text){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('Choose a game backup smaller than 2 MB.');
 const doc=JSON.parse(text);
 if(doc?.format!=='spectr-games-1'||!doc.entries||typeof doc.entries!=='object'||Array.isArray(doc.entries))throw Error('This is not a SPECTR game backup.');
 for(const [key,value] of Object.entries(doc.entries)){
 if(!GAME_KEYS.includes(key)||typeof value!=='string')throw Error('Unexpected backup entry.');
 const parsed=JSON.parse(value);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Invalid saved game.');
 }
 return doc.entries;
}
export function exportGames(storage){const entries={};for(const key of GAME_KEYS){const value=storage.getItem(key);if(value!==null)entries[key]=value;}const text=JSON.stringify({format:'spectr-games-1',created:new Date().toISOString(),entries});parseGameBackup(text);return text;}
export function importGames(storage,text){
 const entries=parseGameBackup(text),previous=new Map();
 for(const key of Object.keys(entries))previous.set(key,storage.getItem(key));
 try{for(const [key,value] of Object.entries(entries))storage.setItem(key,value);}catch{
 let failed=false;for(const [key,value] of previous)try{value===null?storage.removeItem(key):storage.setItem(key,value);}catch{failed=true;}
 throw Error(failed?'Import failed and rollback was incomplete. Keep your exported backup for recovery.':'Import failed; previous saves were restored. Free some browser storage and try again.');
 }
 return Object.keys(entries).length;
}
export function downloadGameBackup(text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SPECTR-game-saves-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
