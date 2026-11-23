/** Controlled built-in registry. No downloaded code is executed. */
export const MODULES=Object.freeze([
 {id:'desk',label:'Home',required:true}, {id:'assistant',label:'Assistant',required:true},
 {id:'learning',label:'Learning'}, {id:'ai-directory',label:'AI Directory'}, {id:'knowledge',label:'Knowledge'}, {id:'projects',label:'Projects'},
 {id:'career',label:'Career Studio'}, {id:'coding',label:'Coding Studio'}, {id:'sandbox',label:'Sandbox'}, {id:'games',label:'Games'}, {id:'connections',label:'Connections'},
]);
export function moduleOrder(preferences={}){
 const order=preferences.moduleOrder||[];
 return [...new Set([...order,...MODULES.map(m=>m.id)])].map(id=>MODULES.find(m=>m.id===id)).filter(Boolean);
}
export function enabledModules(preferences={}){return moduleOrder(preferences).filter(m=>m.required||!(preferences.disabledModules||[]).includes(m.id));}
export function homeModules(preferences={}){return enabledModules(preferences).filter(m=>m.id!=='desk'&&!(preferences.hiddenWidgets||[]).includes(m.id));}
