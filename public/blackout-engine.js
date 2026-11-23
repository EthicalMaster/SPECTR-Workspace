// Pure turn-based rules; shared by play, save replay and solvability tests.
export const ROOMS=[
 {name:'Wake the station',story:'A distress signal reaches an abandoned station. Restore its power before following the voice.',hint:'Stand to the left of the cell and push it right onto the hollow socket. Then reach the exit.',map:['#########','#.......#','#.P.C.o.#','#.......#','#......E#','#########'],patrol:[]},
 {name:'Two sides of a door',story:'Two power feeds guard the inner door. Leave room to walk around each cell: you can push, but cannot pull.',hint:'Push the upper cell right first. Reach the left side of the lower cell through the central passage.',map:['#########','#P......#','#.C..o..#','#...#...#','#.C..o.E#','#.......#','#########'],patrol:[]},
 {name:'The watchkeeper',story:'The security system still walks its route. It moves whenever you do. Watch its next tile, or wait for it to pass.',hint:'Push the cell right, then circle toward the exit. Wait changes patrol timing without moving you.',map:['#########','#P......#','#..C.o..#','#.......#','#......E#','#########'],patrol:[[5,3],[6,3],[7,3],[6,3]]},
 {name:'Crossed wires',story:'A collapsed divider splits the control room. Restore both feeds while keeping clear of the watchkeeper.',hint:'Both sockets are two pushes to the right of their cells. Use the passage on the left to reach the lower cell.',map:['#########','#P......#','#.C.o...#','#...#...#','#.C.o..E#','#.......#','#########'],patrol:[[5,3],[6,3],[7,3],[6,3]]},
 {name:'Someone left the light on',story:'The voice is a recording, left for anyone who returned. Light the final room. This place can be a beginning again.',hint:'Restore both cells, then wait for a clear crossing near the exit. You can approach the door from above.',map:['#########','#P......#','#.C.o...#','#...#...#','#.C.o...#','#......E#','#########'],patrol:[[5,5],[6,5],[7,5],[6,5]]}
];
export const DIRECTIONS={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0],wait:[0,0]};
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
export function initialRoom(index=0){const room=ROOMS[index];if(!room)throw Error('Unknown room');let player,exit;const boxes=[],targets=[];room.map.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='P')player=[x,y];if(c==='E')exit=[x,y];if(c==='C')boxes.push([x,y]);if(c==='o')targets.push([x,y]);}));return {index,player,exit,boxes,targets,turn:0,won:false};}
export const powered=s=>s.targets.every(t=>s.boxes.some(b=>same(t,b)));
export function moveRoom(s,dir){
 const delta=DIRECTIONS[dir];if(!delta||s.won)return {state:s,event:'blocked'};const room=ROOMS[s.index],next=structuredClone(s),p=[s.player[0]+delta[0],s.player[1]+delta[1]];
 const wall=p=>!room.map[p[1]]||!room.map[p[1]][p[0]]||room.map[p[1]][p[0]]==='#';
 if(wall(p))return {state:s,event:'wall'};const box=s.boxes.findIndex(b=>same(b,p));
 if(box>=0&&dir!=='wait'){const dest=[p[0]+delta[0],p[1]+delta[1]];if(wall(dest)||s.boxes.some(b=>same(b,dest)))return {state:s,event:'wall'};next.boxes[box]=dest;}
 next.player=p;next.turn++;const patrol=room.patrol;
 if(patrol.length&&(same(p,patrol[next.turn%patrol.length])||same(p,patrol[s.turn%patrol.length])))return {state:s,event:'caught'};
 next.won=same(p,next.exit)&&powered(next);return {state:next,event:next.won?'win':box>=0?'push':dir==='wait'?'wait':'move'};
}
export function replayRoom(index,actions=[]){let s=initialRoom(index);if(!Array.isArray(actions)||actions.length>100000)throw Error('Invalid room save');for(const a of actions){const n=moveRoom(s,a).state;if(n===s)throw Error('Invalid saved move');s=n;}return s;}
export function solveRoom(start,maxNodes=70000){
 const period=ROOMS[start.index].patrol.length||1,key=s=>s.player.join(',')+'|'+s.boxes.map(b=>b.join(',')).sort().join(';')+'|'+s.turn%period;
 const nodes=[{s:start,parent:-1}],seen=new Set([key(start)]);
 for(let i=0;i<nodes.length&&i<maxNodes;i++){const {s}=nodes[i];if(s.won){const path=[];for(let j=i;nodes[j].parent!==-1;j=nodes[j].parent)path.unshift(nodes[j].action);return path;}for(const action of Object.keys(DIRECTIONS)){const n=moveRoom(s,action).state;if(n===s)continue;const k=key(n);if(seen.has(k))continue;seen.add(k);nodes.push({s:n,parent:i,action});}}
 return null;
}
