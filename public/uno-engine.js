/** Spectrum Cards — original local shedding game, using the familiar 108-card rules.
 * No stacking or jumping in. +4 requires no card of the active color. Draw one,
 * then play only that card or pass (optional draw-until-playable house rule).
 * An unannounced one-card hand can be caught for +2 until the next play/draw/pass.
 * Action-card finishing penalties apply before scoring. First to target wins a
 * championship. A fully blocked round awards the lowest-point hand the round.
 */
export const COLORS = ['red', 'yellow', 'green', 'blue'];
export const BOT_NAMES = ['Nova', 'Atlas', 'Echo', 'Juno', 'Orion', 'Vega'];
export const DEFAULT_CONFIG = { players: 4, mode: 'quick', difficulty: 'normal', startingHand: 7, drawUntilPlayable: false, target: 300 };
export function normalizeConfig(config = {}) {
  return { players: [4,5,6,7].includes(+config.players) ? +config.players : 4,
    mode: config.mode === 'championship' ? 'championship' : 'quick',
    difficulty: ['easy','normal','hard'].includes(config.difficulty) ? config.difficulty : 'normal',
    startingHand: [5,7,10].includes(+config.startingHand) ? +config.startingHand : 7,
    drawUntilPlayable: config.drawUntilPlayable === true, target: [100,300,500].includes(+config.target) ? +config.target : 300 };
}
export function makeDeck() {
  let serial = 0; const deck = [];
  const add = (color, value) => deck.push({ id: `c${serial++}`, color, value: String(value) });
  for (const color of COLORS) { add(color, 0); for (let n=1;n<=9;n++) { add(color,n); add(color,n); } for (const v of ['skip','reverse','draw2']) { add(color,v); add(color,v); } }
  for(let n=0;n<4;n++) { add('wild','wild'); add('wild','wild4'); }
  return deck;
}
export function shuffle(cards, random = Math.random) { const copy = [...cards]; for(let i=copy.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; } return copy; }
export const cardPoints = card => card.color === 'wild' ? 50 : /^\d$/.test(card.value) ? +card.value : 20;
export const handPoints = hand => hand.reduce((sum,c)=>sum+cardPoints(c),0);
export const cardLabel = card => `${card.color === 'wild' ? '' : card.color + ' '}${({draw2:'draw two',wild4:'wild draw four',wild:'wild',skip:'skip',reverse:'reverse'})[card.value] || card.value}`.trim();
export function createMatch(config = {}, random = Math.random) {
  const cfg=normalizeConfig(config);
  const state={version:1,config:cfg,players:Array.from({length:cfg.players},(_,id)=>({id,name:id===0?'You':BOT_NAMES[id-1],hand:[],score:0})),round:0,log:[]};
  return startRound(state,random);
}
export function startRound(state, random = Math.random) {
  state.round++; state.deck=shuffle(makeDeck(),random); state.discard=[];
  for(const player of state.players) { player.hand=[]; for(let i=0;i<state.config.startingHand;i++) player.hand.push(state.deck.pop()); }
  // A numeric starting card avoids surprising opening-turn action penalties.
  const numeric=state.deck.findIndex(c=>/^\d$/.test(c.value));
  state.discard.push(state.deck.splice(numeric,1)[0]); state.activeColor=state.discard[0].color;
  state.turn=(state.round-1)%state.players.length; state.direction=1; state.phase='playing'; state.winner=null; state.champion=null;
  state.drawnId=null; state.hasDrawn=false; state.pendingUno=null; state.blocked=0; state.roundPoints=0;
  state.log=[`Round ${state.round}. ${state.players[state.turn].name} starts.`]; return state;
}
function record(state,message) { state.log.unshift(message); state.log=state.log.slice(0,12); }
function next(state,steps=1) { state.turn=(state.turn+steps*state.direction+state.players.length*steps)%state.players.length; state.drawnId=null; state.hasDrawn=false; }
export function isPlayable(state, playerId, card) {
  if(!card || state.phase!=='playing' || state.turn!==playerId) return false;
  if(state.hasDrawn && card.id!==state.drawnId) return false;
  if(card.value==='wild4') return !state.players[playerId].hand.some(c=>c.color===state.activeColor);
  const top=state.discard.at(-1);
  return card.color==='wild' || card.color===state.activeColor || card.value===top.value;
}
export function legalCards(state, playerId=state.turn) { return state.players[playerId].hand.filter(card=>isPlayable(state,playerId,card)); }
function take(state, playerId, count, random) {
  const drawn=[];
  for(let i=0;i<count;i++) {
    if(!state.deck.length && state.discard.length>1) { const top=state.discard.pop(); state.deck=shuffle(state.discard,random); state.discard=[top]; }
    if(!state.deck.length) break;
    const card=state.deck.pop(); state.players[playerId].hand.push(card); drawn.push(card);
  }
  return drawn;
}
function finish(state,winner,blocked=false) {
  state.winner=winner; state.roundPoints=state.players.reduce((sum,p)=>sum+(p.id===winner?0:handPoints(p.hand)),0);
  state.players[winner].score+=state.roundPoints; state.phase='round-over';
  if(state.config.mode==='quick' || state.players[winner].score>=state.config.target) { state.phase='match-over'; state.champion=winner; }
  record(state,`${state.players[winner].name} wins ${blocked?'the blocked round':'the round'} · +${state.roundPoints} points.`);
}
function checkBlocked(state) {
  if(state.blocked>=state.players.length) { const best=[...state.players].sort((a,b)=>handPoints(a.hand)-handPoints(b.hand)||a.id-b.id)[0]; finish(state,best.id,true); }
}
/** Mutates state only for valid actions. Invalid actions throw readable errors. */
export function act(state, action, random = Math.random) {
  const playerId=action.player ?? state.turn;
  if(state.phase!=='playing') throw new Error('This round has ended.');
  if(action.type==='uno') {
    if(state.pendingUno!==playerId || state.players[playerId].hand.length!==1) throw new Error('Call UNO when you have one card.');
    state.pendingUno=null; record(state,`${state.players[playerId].name} calls UNO!`); return state;
  }
  if(action.type==='catch') {
    if(state.pendingUno===null || state.pendingUno===playerId) throw new Error('There is no opponent to catch.');
    const caught=state.pendingUno; state.pendingUno=null; const drawn=take(state,caught,2,random); record(state,`${state.players[playerId].name} catches ${state.players[caught].name} · +${drawn.length} cards.`); return state;
  }
  if(playerId!==state.turn) throw new Error('Wait for your turn.');
  const player=state.players[playerId];
  if(action.type==='play') {
    const index=player.hand.findIndex(c=>c.id===action.cardId), card=player.hand[index];
    if(!isPlayable(state,playerId,card)) throw new Error('Match the color or symbol, or play a legal wild.');
    if(card.color==='wild' && !COLORS.includes(action.color)) throw new Error('Choose a color for your wild card.');
    state.pendingUno=null; player.hand.splice(index,1); state.discard.push(card); state.activeColor=card.color==='wild'?action.color:card.color; state.blocked=0;
    record(state,`${player.name} plays ${cardLabel(card)}${card.color==='wild'?` → ${state.activeColor}`:''}.`);
    if(player.hand.length===1) { if(action.uno) record(state,`${player.name} calls UNO!`); else state.pendingUno=playerId; }
    if(card.value==='reverse') state.direction*=-1;
    next(state);
    if(['draw2','wild4'].includes(card.value)) { const victim=state.players[state.turn]; const drawn=take(state,victim.id,card.value==='draw2'?2:4,random); record(state,`${victim.name} draws ${drawn.length} and misses a turn.`); next(state); }
    else if(card.value==='skip') { record(state,`${state.players[state.turn].name} is skipped.`); next(state); }
    if(!player.hand.length) { state.pendingUno=null; finish(state,playerId); }
    return state;
  }
  if(action.type==='draw') {
    if(state.hasDrawn) throw new Error('Play the drawn card or pass.');
    state.pendingUno=null; const drawn=[];
    do { const cards=take(state,playerId,1,random); if(!cards.length) break; drawn.push(cards[0]); if(!state.config.drawUntilPlayable || isPlayable(state,playerId,cards[0])) break; } while(state.deck.length || state.discard.length>1);
    state.hasDrawn=true; state.drawnId=drawn.at(-1)?.id ?? null;
    state.blocked=drawn.length?0:state.blocked+1;
    record(state,`${player.name} draws ${drawn.length || 'no'} card${drawn.length===1?'':'s'}.`);
    // Passing remains explicit, even when the drawn card cannot be played.
    return state;
  }
  if(action.type==='pass') {
    if(!state.hasDrawn) throw new Error('Draw before passing.');
    state.pendingUno=null; record(state,`${player.name} passes.`); next(state); checkBlocked(state); return state;
  }
  throw new Error('Unknown action.');
}
export function chooseBotAction(state, random = Math.random) {
  const player=state.players[state.turn], difficulty=state.config.difficulty;
  const cards=legalCards(state);
  if(!cards.length) return {type:state.hasDrawn?'pass':'draw',player:player.id};
  const counts=Object.fromEntries(COLORS.map(color=>[color,player.hand.filter(c=>c.color===color).length]));
  const color=[...COLORS].sort((a,b)=>counts[b]-counts[a])[0];
  let card;
  if(difficulty==='easy') card=cards[Math.floor(random()*cards.length)];
  else card=[...cards].sort((a,b)=>{
    const rank=c=>cardPoints(c)+(difficulty==='hard'?counts[c.color]*3:0)-(c.color==='wild' && player.hand.length>3?45:0);
    return rank(b)-rank(a);
  })[0];
  return {type:'play',player:player.id,cardId:card.id,color,uno:random()<(difficulty==='easy'?.65:difficulty==='normal'?.88:1)};
}
export function validSavedMatch(state) {
  if(!state || state.version!==1 || !state.config || !Array.isArray(state.players) || ![4,5,6,7].includes(state.players.length)) return false;
  if(!['playing','round-over','match-over'].includes(state.phase) || !Number.isInteger(state.turn) || state.turn<0 || state.turn>=state.players.length || ![-1,1].includes(state.direction) || !COLORS.includes(state.activeColor)) return false;
  if(!Array.isArray(state.deck)||!Array.isArray(state.discard)||!state.discard.length||!Array.isArray(state.log)||!state.log.every(x=>typeof x==='string')) return false;
  if(!state.players.every((p,i)=>p && p.id===i && p.name===(i===0?'You':BOT_NAMES[i-1]) && Array.isArray(p.hand) && Number.isSafeInteger(p.score) && p.score>=0)) return false;
  const cfg=normalizeConfig(state.config);
  if(cfg.players!==state.players.length || Object.keys(cfg).some(key=>cfg[key]!==state.config[key])) return false;
  if(typeof state.hasDrawn!=='boolean' || !Number.isInteger(state.blocked) || state.blocked<0 || !Number.isSafeInteger(state.roundPoints) || state.roundPoints<0) return false;
  if(state.hasDrawn ? (state.drawnId!==null && !state.players[state.turn].hand.some(c=>c?.id===state.drawnId)) : state.drawnId!==null) return false;
  const seat=id=>Number.isInteger(id)&&id>=0&&id<state.players.length;
  if(state.phase==='playing' ? state.winner!==null||state.champion!==null : !seat(state.winner)) return false;
  if(state.phase==='match-over' ? state.champion!==state.winner : state.champion!==null) return false;
  if(state.pendingUno!==null && (!seat(state.pendingUno)||state.players[state.pendingUno].hand.length!==1)) return false;
  const cards=[...state.deck,...state.discard,...state.players.flatMap(p=>p.hand)], expected=new Map(makeDeck().map(c=>[c.id,c]));
  if(cards.length!==108 || new Set(cards.map(c=>c?.id)).size!==108 || !cards.every(c=>c && expected.get(c.id)?.color===c.color && expected.get(c.id)?.value===c.value)) return false;
  return Number.isInteger(state.round)&&state.round>0 && (state.pendingUno===null || Number.isInteger(state.pendingUno)&&state.pendingUno>=0&&state.pendingUno<state.players.length);
}
