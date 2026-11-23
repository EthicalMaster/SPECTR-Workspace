import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDeck, createMatch, startRound, act, isPlayable, chooseBotAction, validSavedMatch, handPoints, normalizeConfig } from '../public/uno-engine.js';
const rng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
function fixture(hands, top = ['red','5']) {
  const s=createMatch({},rng(1));const deck=makeDeck();
  const take=([color,value])=>{const index=deck.findIndex(c=>c.color===color&&c.value===value);assert.ok(index>=0);return deck.splice(index,1)[0];};
  s.players.forEach((p,i)=>p.hand=(hands[i]||[['blue',String(6+i)]]).map(take));s.discard=[take(top)];s.deck=deck;s.activeColor=top[0];return s;
}
const play=(s,card=s.players[s.turn].hand[0],extra={})=>act(s,{type:'play',cardId:card.id,...extra},rng(5));
test('108 unique cards, supported player counts, and configurable starting hands',()=>{
  assert.equal(makeDeck().length,108);assert.equal(new Set(makeDeck().map(c=>c.id)).size,108);
  for(const players of [4,5,6,7])for(const startingHand of [5,7,10]){const s=createMatch({players,startingHand},rng(44));assert.equal(s.players.length,players);assert.ok(s.players.every(p=>p.hand.length===startingHand));assert.ok(validSavedMatch(s));}
  assert.equal(normalizeConfig({players:99}).players,4);
});
test('matching, illegal wild four, and invalid actions preserve state',()=>{
  const s=fixture([[['red','1'],['wild','wild4'],['blue','5'],['green','3']]]);
  assert.equal(isPlayable(s,0,s.players[0].hand[0]),true);assert.equal(isPlayable(s,0,s.players[0].hand[1]),false);assert.equal(isPlayable(s,0,s.players[0].hand[2]),true);assert.equal(isPlayable(s,0,s.players[0].hand[3]),false);
  const before=JSON.stringify(s);assert.throws(()=>play(s,s.players[0].hand[1],{color:'blue'}));assert.throws(()=>act(s,{type:'pass'}));assert.equal(JSON.stringify(s),before);
});
test('reverse, skip, and draw penalties advance the correct seats',()=>{
  for(const [value,turn,direction,penalty] of [['reverse',3,-1,0],['skip',2,1,0],['draw2',2,1,2]]){const s=fixture([[['red',value],['yellow','9']]]);play(s);assert.equal(s.turn,turn);assert.equal(s.direction,direction);assert.equal(s.players[1].hand.length,1+penalty);}
  const s=fixture([[['wild','wild4'],['blue','1']]]);play(s,s.players[0].hand[0],{color:'green'});assert.equal(s.turn,2);assert.equal(s.activeColor,'green');assert.equal(s.players[1].hand.length,5);
});
test('after drawing only the drawn card is playable, and passing is explicit',()=>{
  const s=fixture([[['red','1']]]);const old=s.players[0].hand[0];act(s,{type:'draw'});assert.equal(s.turn,0);assert.equal(isPlayable(s,0,old),false);assert.throws(()=>act(s,{type:'draw'}));act(s,{type:'pass'});assert.equal(s.turn,1);assert.equal(s.drawnId,null);
});
test('UNO catch window closes on the next action; announcing avoids penalty',()=>{
  let s=fixture([[['red','1'],['yellow','9']]]);play(s);assert.equal(s.pendingUno,0);act(s,{type:'catch',player:2});assert.equal(s.players[0].hand.length,3);assert.equal(s.pendingUno,null);
  s=fixture([[['red','1'],['yellow','9']]]);play(s);act(s,{type:'uno',player:0});assert.equal(s.pendingUno,null);
  s=fixture([[['red','1'],['yellow','9']]]);play(s,s.players[0].hand[0],{uno:true});assert.equal(s.pendingUno,null);
  s=fixture([[['red','1'],['yellow','9']]]);play(s);act(s,{type:'draw'});assert.throws(()=>act(s,{type:'catch',player:2}));
});
test('final draw penalty is included in score and championships preserve scores',()=>{
  const s=fixture([[['red','draw2']]]);s.config.mode='championship';s.config.target=500;play(s);assert.equal(s.phase,'round-over');assert.equal(s.players[1].hand.length,3);assert.equal(s.roundPoints,s.players.slice(1).reduce((n,p)=>n+handPoints(p.hand),0));const score=s.players[0].score;startRound(s,rng(2));assert.equal(s.players[0].score,score);assert.equal(s.round,2);assert.equal(s.turn,1);assert.ok(validSavedMatch(s));
});
test('recycling preserves the top discard and draw-until-playable stops correctly',()=>{
  const s=fixture([[['green','1']]]);s.config.drawUntilPlayable=true;s.deck=[{id:'x',color:'red',value:'2'},{id:'y',color:'blue',value:'3'}];act(s,{type:'draw'});assert.equal(s.players[0].hand.length,3);assert.equal(s.drawnId,'x');assert.equal(isPlayable(s,0,s.players[0].hand.at(-1)),true);
  const r=fixture([[['green','1']]]);const top=r.discard[0];r.discard.unshift(...r.deck);r.deck=[];act(r,{type:'draw'});assert.deepEqual(r.discard,[top]);assert.equal(r.players[0].hand.length,2);
});
test('corrupt saves are rejected safely',()=>{
  const s=createMatch({},rng(3));for(const mutate of [x=>x.players[0]=null,x=>x.deck[0]=null,x=>x.config.players=7,x=>x.turn=-1,x=>x.hasDrawn='yes',x=>x.drawnId='missing',x=>x.phase='match-over',x=>x.pendingUno=0,x=>x.players[1].name='<img>']){const copy=structuredClone(s);mutate(copy);assert.equal(validSavedMatch(copy),false);}assert.ok(validSavedMatch(JSON.parse(JSON.stringify(s))));
});
test('seeded full games conserve cards and reach a winner for 4–7 players',()=>{
  for(let seed=1;seed<=32;seed++){const random=rng(seed);const s=createMatch({players:4+seed%4,difficulty:['easy','normal','hard'][seed%3],drawUntilPlayable:seed%2===0},random);let turns=0;while(s.phase==='playing'&&turns++<10000){act(s,chooseBotAction(s,random),random);assert.ok(validSavedMatch(s),`seed ${seed}, action ${turns}`);}assert.equal(s.phase,'match-over');assert.ok(s.players[s.winner].hand.length===0||s.blocked>=s.players.length);}
});
test('a depleted, blocked table ends and a championship target selects champion',()=>{
  const s=fixture([[['green','0']],[['blue','1']],[['green','2']],[['blue','3']]]);s.players[3].hand.push(...s.deck);s.deck=[];
  for(let i=0;i<4;i++){act(s,{type:'draw'});act(s,{type:'pass'});}assert.equal(s.phase,'match-over');assert.equal(s.winner,0);assert.ok(validSavedMatch(s));
  const c=fixture([[['red','1']]]);c.config.mode='championship';c.config.target=100;c.players[0].score=99;play(c);assert.equal(c.phase,'match-over');assert.equal(c.champion,0);assert.ok(validSavedMatch(c));
});
