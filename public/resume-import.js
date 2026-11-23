import {RESUME_FIELDS,validResume} from './resume-model.js';
const headings={summary:/^(about me|profile|summary|professional summary|objective)$/i,skills:/^(core skills|technical skills|skills|competencies)$/i,projects:/^(featured projects|academic projects|personal projects|projects)$/i,experience:/^(professional experience|work experience|employment|experience|internships)$/i,education:/^(education|academic qualifications)$/i,achievements:/^(achievements|certifications|additional information|awards|workshops.*hackathons)$/i};
export function mapDocument(text){
 const blocks=[];let current;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();if(/^\[(Page \d+|Document extraction:.*)\]$/.test(line))continue;
  const field=Object.keys(headings).find(k=>headings[k].test(line.replace(/:$/,'')));
  if(field){current={field,text:''};blocks.push(current);continue;}
  if(!current&&!line)continue;
  if(!current){current={field:'',text:''};blocks.push(current);}
  current.text+=(current.text?'\n':'')+line;
 }
 return blocks.flatMap(b=>{
  if(b.field)return [{...b,text:b.text.trim()}];
  return b.text.split('\n').map(t=>t.trim()).filter(Boolean).map((text,i)=>({
   field:/@|https?:|linkedin\.com|github\.com|\+\d[\d ()-]{7,}/i.test(text)?'contact':i===0&&text.split(/\s+/).length<=5?'name':'',text
  }));
 }).filter(b=>b.text);
}
export function mergeImport(draft,blocks){
 const next={...draft};
 for(const {field,text,action} of blocks){
  if(action==='skip'||!text.trim())continue;
  if(!Object.hasOwn(RESUME_FIELDS,field))throw Error('Choose a destination for each selected block.');
  const value=text.trim();
  if(action==='replace')next[field]=value;
  else if(!next[field].split('\n\n').includes(value)&&next[field]!==value)next[field]=[next[field],value].filter(Boolean).join('\n\n');
 }
 if(!validResume(next))throw Error('A destination field is too long. Shorten the selected text before applying.');
 return next;
}
