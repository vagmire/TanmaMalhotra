// Run with node balance.cjs. This measures scripted inputs, not human skill,
// wall clock performance, network quality or whether play feels enjoyable.
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(__dirname+'/arena.js','utf8');
const {duel,step,botInput,dist,lake}=Function(source+';return {duel,step,botInput,dist,lake}')();
const idle={x:0,z:0,key:-1,held:false};
function seedRandom(s){
 return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
}
function invariants(g){
 assert(g.shots.length<=12&&g.events.length<=18&&g.zones.length<=24);
 for(const p of g.players){
  assert(Number.isFinite(p.y)&&Math.hypot(p.x,p.z)<=15.0001);
  assert(p.hp>=0&&p.hp<=100&&p.stamina>=0&&p.stamina<=100&&p.energy>=0&&p.energy<=100);
  assert(!p.kind||!p.flight&&p.y<=0);
  if(p.dive)assert(p.kind&&lake(g,p));
  assert(p.cd.every(n=>n>=0&&Number.isInteger(n)))
 }
}
function command(mode,g){
 const p=g.players[0],u={...idle};
 if(mode==='beam')u.held=true;
 if(mode==='gun'||mode==='air'){
  if(!p.cd[1])u.key=1;
  if(mode==='air'&&!g.t&&!p.kind)u.key=3;
  u.lift=1
 }
 if(mode==='kite'){u.x=-Math.sin(p.angle);u.z=-Math.cos(p.angle)}
 return u
}
let matches=0,ticks=0,rounds=0;
const n=15,uses=[new Set(),new Set()];
const modes=['idle','beam','gun','air','kite','cover','water'];
for(const mode of modes)for(let human=0;human<2;human++){
 const wins=[],cuts=[],times=[];
 for(let level=0;level<3;level++){
  let won=0,melee=0,elapsed=0;
  for(let seed=0;seed<n;seed++){
   const g=duel([human,1-human],false,seed),brain={next:55},random=seedRandom(234+seed);
   const [p,b]=g.players;
   if(mode==='cover'){Object.assign(p,{x:-10,z:4});Object.assign(b,{x:-5,z:4})}
   if(mode==='water'){Object.assign(p,{x:-4,z:-7});Object.assign(b,{x:-6,z:4})}
   while(g.winner===null&&g.t<1800){
    const ai=botInput(g,level,brain,random);
    if(ai.key===2)melee++;
    if(mode==='water'&&!b.kind&&lake(g,p))assert.notEqual(ai.key,5);
    step(g,[command(mode,g),ai]);invariants(g);
    for(const event of g.events)if(event.i===1&&event.t===g.t)uses[b.kind].add(event.k)
   }
   assert.notEqual(g.winner,null,JSON.stringify([mode,human,level,seed]));
   assert(g.stats.every(s=>s.hits<=s.uses&&s.damage<=100));
   if(g.winner===1)won++;
   ticks+=g.t;rounds+=g.history.length;matches++;elapsed+=g.t
  }
  if(mode==='idle')assert(melee>0);
  if(['idle','cover','kite','water'].includes(mode))assert.equal(won,n);
  wins.push(won);cuts.push(melee);times.push((elapsed/(30*n)).toFixed(1))
 }
 if(mode==='gun')assert(wins[2]>wins[0]);
 console.log(mode,human?'Aquoro':'Vulkar', 'bot wins/15', wins, 'cut attempts',cuts,'mean seconds',times)
}
for(const moves of uses)for(const k of [0,1,2,5,3,7])assert(moves.has(k),'AI did not use action '+k);
// Best-of-three regression with both same-kind pairings and both mixed pairs.
// The human fires only periodically, allowing the bot to maneuver and finish.
for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let seed=0;seed<12;seed++){
 const g=duel([a,b],true,seed),brain={next:55},random=seedRandom(55+seed);
 while(g.winner===null&&g.t<5400){
  const ai=botInput(g,seed%3,brain,random);
  const between=g.rest>0;
  step(g,[{...idle,key:g.t%42? -1:1},ai]);invariants(g);
  if(between&&!g.rest){
   assert(g.players.every(p=>p.hp===100&&p.cd.every(c=>!c)&&!p.dive&&!p.flight&&!p.jet));
   assert(!g.shots.length&&!g.events.length&&g.zones.length===2&&g.pillars.length===4)
  }
 }
 assert.notEqual(g.winner,null);
 assert(g.history.length===2||g.history.length===3);
 ticks+=g.t;rounds+=g.history.length;matches++
}
// Reproduce the 2.3 exploit with 24 identical seeds per creature. The
// scripted opponent circles at full speed while firing only the quick shot.
for(const human of [0,1]){
 let wins=0;
 for(let seed=0;seed<24;seed++){
  const g=duel([human,1-human],false,seed),brain={next:55},random=seedRandom(234+seed);
  const p=g.players[0];
  while(g.winner===null&&g.t<1200){
   const ai=botInput(g,2,brain,random);
   step(g,[{...idle,x:Math.cos(p.angle),z:-Math.sin(p.angle),key:p.cd[1]?-1:1},ai]);
   invariants(g)
  }
  assert.notEqual(g.winner,null);assert(!g.timedOut);
  if(g.winner===1)wins++;
  ticks+=g.t;rounds+=g.history.length;matches++
 }
 assert(wins>=12);console.log('Hard vs circling',human?'Aquoro':'Vulkar','bot wins',wins,'of 24')
}
console.log('PASS',matches,'seeded matches',rounds,'rounds',ticks,'simulation ticks');
// Five minutes of simulated movement followed by a real KO. The fixed
// clock now resolves a draw at 75s, so use four successive quick plays.
let long=duel([0,1],false),periods=0;
for(let t=0;t<9000;t++){
 const u=[0,1].map(i=>({
  x:Math.cos(t/45+i*3),z:Math.sin(t/30+i*3),lift:Math.cos(t/120),
  key:t%89===0?3:t%52===0?7:-1
 }));
 step(long,u);invariants(long);
 if(long.winner!==null){
  assert.equal(long.t,2250);assert.equal(long.winner,2);assert(long.timedOut);
  periods++;long=duel([0,1],false,periods)
 }
}
assert.equal(periods,4);
for(let t=0;long.winner===null&&t<1800;t++){
 const p=long.players[0],key=!p.flight?3:!p.cd[5]?5:!p.cd[1]?1:-1;
 step(long,[{...idle,key,lift:1,held:true,x:Math.sin(p.angle),z:Math.cos(p.angle)},idle]);invariants(long)
}
assert.equal(long.winner,0);assert(!long.timedOut);
console.log('PASS 4 time decisions and a KO after',9000+long.t,'simulation ticks')
