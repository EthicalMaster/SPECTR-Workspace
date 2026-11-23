import {seedCatalog} from '../public/tool-catalog.js';
/** Additive migration: legacy workbenches are never reinterpreted as creations. */
export function migrateState(input){
 if(input.workspaceSchema!==undefined&&input.workspaceSchema!==2)throw Error('Unsupported workspace schema');
 const s=structuredClone(input);
 s.workspaceSchema=2;
 s.learningTopics??=[];s.aiDirectory??=[];
 s.creations??=[];s.games??=[];s.serviceLinks??=[];
 s.preferences.moduleOrder??=[];s.preferences.disabledModules??=[];s.preferences.hiddenWidgets??=[];
 return seedCatalog(s);
}
