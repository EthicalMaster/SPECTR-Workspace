export const WEAPONS={sword:{name:'Sword',reach:84,damage:14,windup:.16,cooldown:.48,force:210},staff:{name:'Staff',reach:112,damage:10,windup:.23,cooldown:.6,force:260},hammer:{name:'Hammer',reach:72,damage:24,windup:.4,cooldown:.95,force:400}};
export const ARENAS={dojo:{name:'The Dojo',floor:360,left:32,right:868,platforms:[]},rooftops:{name:'Rooftops',floor:360,left:32,right:868,platforms:[{x:290,y:264,w:125},{x:490,y:264,w:125}]},reactor:{name:'The Reactor',floor:360,left:32,right:868,platforms:[{x:380,y:260,w:140}]}};
export function normalizeDuel(c={}){c=c&&typeof c==='object'?c:{};return {mode:['duel','mayhem','survival'].includes(c.mode)?c.mode:'duel',weapon:['sword','staff','hammer'].includes(c.weapon)?c.weapon:'sword',arena:['dojo','rooftops','reactor'].includes(c.arena)?c.arena:'dojo',difficulty:['easy','normal','hard'].includes(c.difficulty)?c.difficulty:'normal',rounds:[1,3,5].includes(+c.rounds)?+c.rounds:3,effects:c.effects!==false};}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function fighter(x,face,weapon){return {x,y:360,vx:0,vy:0,face,hp:100,stamina:100,weapon,ground:true,block:false,swing:0,windup:0,cooldown:0,dodge:0,dodgeCooldown:0,hit:0,jumpHeld:false,attackHeld:false,dodgeHeld:false};}
export function createDuel(config={},scores=[0,0],round=1,wave=1){const c=normalizeDuel(config);return {config:c,a:fighter(230,1,c.weapon),b:fighter(670,-1,['sword','staff','hammer'][(round+wave-2)%3]),scores:[...scores],round,wave,time:0,phase:'playing',winner:null,events:[],aiClock:0,ai:{},hazardClock:0};}
export function botInput(s){const b=s.b,a=s.a,dist=Math.abs(a.x-b.x),toward=Math.sign(a.x-b.x),level=s.config.difficulty,reach=WEAPONS[b.weapon].reach,threat=a.windup>0&&dist<WEAPONS[a.weapon].reach+24;return {left:dist>reach*.78&&toward<0,right:dist>reach*.78&&toward>0,attack:dist<reach+5&&b.cooldown<=0,block:threat&&level!=='easy'&&b.stamina>20,dodge:threat&&level==='hard'&&a.weapon==='hammer'&&b.dodgeCooldown<=0,jump:(a.y<b.y-35&&dist<200)||(s.config.mode==='mayhem'&&s.config.arena==='reactor'&&s.time%6>4.7&&b.x>330&&b.x<570)};}
export function stepDuel(s,input={},dt=1/60){
 if(s.phase!=='playing')return s;dt=clamp(dt,0,1/30);s.time+=dt;s.events=[];s.aiClock-=dt;if(s.aiClock<=0){s.ai=botInput(s);s.aiClock=({easy:.28,normal:.14,hard:.07})[s.config.difficulty];}
 const arena=ARENAS[s.config.arena],fighters=[s.a,s.b],controls=[input,s.ai];
 for(let i=0;i<2;i++){const f=fighters[i],other=fighters[1-i],c=controls[i],weapon=WEAPONS[f.weapon];for(const k of ['cooldown','dodge','dodgeCooldown','hit','swing'])f[k]=Math.max(0,f[k]-dt);
  const dx=(c.right?1:0)-(c.left?1:0);if(dx)f.face=dx;else if(!f.windup)f.face=Math.sign(other.x-f.x)||f.face;
  f.block=!!c.block&&f.stamina>1&&f.ground&&!f.dodge&&!f.windup;
  if(c.dodge&&!f.dodgeHeld&&!f.dodgeCooldown&&f.stamina>=30){f.dodge=.22;f.dodgeCooldown=.85;f.stamina-=30;f.vx=(dx||-f.face)*540;f.block=false;}
  if(c.jump&&!f.jumpHeld&&f.ground){f.vy=-460;f.ground=false;}
  if(c.attack&&!f.attackHeld&&!f.cooldown&&!f.block&&!f.dodge){f.windup=weapon.windup;f.cooldown=weapon.cooldown;}
  f.jumpHeld=!!c.jump;f.attackHeld=!!c.attack;f.dodgeHeld=!!c.dodge;f.stamina=clamp(f.stamina+(f.block?-13:24)*dt,0,100);
  if(!f.dodge)f.vx+=(dx*(f.block?72:210)-f.vx)*Math.min(1,dt*(f.hit?3:15));
  const oldY=f.y;f.x+=f.vx*dt;f.vy+=1100*dt;f.y+=f.vy*dt;f.ground=false;let floor=arena.floor;
  if(f.vy>=0)for(const p of arena.platforms)if(f.x>p.x-10&&f.x<p.x+p.w+10&&oldY<=p.y+1&&f.y>=p.y)floor=Math.min(floor,p.y);
  if(f.y>=floor){f.y=floor;f.vy=0;f.ground=true;}if(f.x<arena.left||f.x>arena.right){f.x=clamp(f.x,arena.left,arena.right);f.vx=s.config.mode==='mayhem'?-f.vx*.65:0;}
 }
 for(let i=0;i<2;i++){const f=fighters[i],target=fighters[1-i],w=WEAPONS[f.weapon];if(f.windup>0){f.windup=Math.max(0,f.windup-dt);if(!f.windup){f.swing=.12;const dx=target.x-f.x;if(Math.abs(dx)<w.reach&&Math.abs(target.y-f.y)<65&&(Math.sign(dx)===f.face||Math.abs(dx)<12)&&!target.dodge){const blocked=target.block&&target.face===-f.face&&target.stamina>=14;target.hp=Math.max(0,target.hp-w.damage*(blocked?.16:1));target.stamina=Math.max(0,target.stamina-(blocked?14:0));target.hit=.17;const force=w.force*(s.config.mode==='mayhem'?1.9:1)*(blocked?.2:1);target.vx=f.face*force;if(!blocked){target.vy=-force*.38;target.ground=false;}s.events.push({type:blocked?'block':'hit',x:target.x,y:target.y-42});}}}}
 if(s.config.mode==='mayhem'&&s.config.arena==='reactor'&&Math.floor(s.time/6)>s.hazardClock){s.hazardClock=Math.floor(s.time/6);for(const f of fighters)if(f.x>=330&&f.x<=570&&f.y>300){f.hp=Math.max(0,f.hp-12);f.vy=-620;f.ground=false;s.events.push({type:'pulse',x:f.x,y:f.y});}}
 if(s.a.hp<=0||s.b.hp<=0||s.time>=90){s.winner=s.a.hp===s.b.hp?-1:s.a.hp>s.b.hp?0:1;if(s.winner>=0)s.scores[s.winner]++;s.phase='round-over';s.ai={};}return s;
}
export function nextDuel(s){if(s.phase!=='round-over')return null;if(s.config.mode==='survival')return s.winner===0?createDuel(s.config,s.scores,s.round+1,s.wave+1):null;if(s.scores.some(n=>n>=Math.ceil(s.config.rounds/2)))return null;return createDuel(s.config,s.scores,s.round+1,s.wave);}
export function restoreDuelBookmark(v){if(!v||!Array.isArray(v.scores)||v.scores.length!==2||v.scores.some(n=>!Number.isInteger(n)||n<0||n>10000)||!Number.isInteger(v.round)||v.round<1||v.round>20000||!Number.isInteger(v.wave)||v.wave<1||v.wave>20000)return null;return createDuel(v.config,v.scores,v.round,v.wave);}
