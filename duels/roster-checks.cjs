// Run with Node 22.13+ using its in-memory SQLite database and a test clock.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){
 const stmt=db.prepare(sql);
 let args=[];
 return {
  bind(...values){args=values;return this},
  async first(){return stmt.get(...args)},
  async run(){return {meta:stmt.run(...args)}}
 }
}};
let now=1_000_000;
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const {rpc,step,duel,botInput,dist}=Function('Date',read('arena.js')+'\n'+read('service.js').split('export default')[0]+'\nreturn {rpc,step,duel,botInput,dist}')({now:()=>now});
const idle=(key=-1,extra={})=>({key,x:0,z:0,held:key===0,...extra});
for(const kind of [2,3])for(const seat of [0,1]){
 const fresh=arena=>duel(seat?[0,kind]:[kind,0],false,0,arena);
 const go=(g,cmd=idle())=>step(g,seat?[idle(),cmd]:[cmd,idle()]);
 for(const [move,damage] of [[1,kind===2?9:12],[2,kind===2?17:21],[5,kind===2?29:28],[0,20]]){
  const g=fresh(0),p=g.players[seat],q=g.players[1-seat];
  if(move===2){q.x*=.5;p.x*=.5}
  go(g,idle(move));
  for(let t=0;t<150;t++)go(g,idle(-1,{held:move===0}));
  assert.equal(100-q.hp,damage,'damage for kind '+kind+' move '+move);
  assert.equal(g.stats[seat].uses,1);
  assert.equal(g.stats[seat].hits,1);
  if(move===0){
   assert(p.beamRelease);
   assert.equal(p.jet,0);
   if(kind===3)assert(dist(p,q)<10);
   go(g);go(g,idle(0));assert.equal(p.beamHeat,1)
  }
  if(move===5)assert(!g.zones.some(z=>z.type==='water'))
 }
 for(const arena of [0,1]){
  const g=fresh(arena),p=g.players[seat],pool=g.zones[seat];
  p.x=pool.x;p.z=pool.z;
  const dir=Math.sign(-p.x),cmd=idle(3,{x:dir,lift:1});
  go(g,cmd);
  assert.equal(p.stride,kind===2?3:30);assert.equal(p.cd[3],kind===2?51:60);
  assert.equal(p.energy,kind===2?85:88);assert(!p.inv);
  for(let t=1;t<=30;t++){
   go(g,cmd);
   assert(!p.flight&&!p.dive&&!p.swim&&!p.afloat&&p.y<=0);
   assert.equal(p.cd[3],(kind===2?51:60)-t);
   assert(Math.hypot(p.x,p.z)<=15.001);
   assert(g.pillars.every(([x,z])=>Math.hypot(p.x-x,p.z-z)>1.81))
  }
  assert.equal(p.stride,0)
 }
 const sky=fresh(0),target=sky.players[1-seat];
 target.flight=true;target.y=target.height=7;
 go(sky,idle(5));
 for(let i=0;i<50;i++)go(sky);
 assert(target.hp<80)
}
for(const left of [0,1,2,3])for(const right of [0,1,2,3]){
 for(const key of [0,1]){
  const g=duel([left,right],false);
  for(let t=0;t<14;t++){const cmd=t&&key===1?idle():idle(key);step(g,[cmd,cmd])}
  assert(g.players.every(p=>left===right?p.hp<100:p.hp===100));
  assert.equal(g.zones.some(z=>z.type==='steam'),left!==right)
 }
}
console.log('PASS eight new moves, both seats, pulse ceilings, ground mobility on both maps, aerial counters and 32 clash cases');
for(const kind of [2,3]){
 const chosen=new Set();
 for(let seed=0;seed<24;seed++){
  const g=duel([seed%4,kind],false,seed,seed%2),brain={next:55};
  let r=seed+1;
  const random=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
  for(let j=0;j<2250&&g.winner===null;j++){
   const cmd=botInput(g,seed%3,brain,random);
   chosen.add(cmd.key);step(g,[idle(-1,{x:seed%2&&j<60?-.52:0}),cmd]);
   const b=g.players[1];assert(!b.flight&&!b.swim&&!b.dive&&Number.isFinite(b.x))
  }
  assert.equal(g.winner,1)
 }
 for(const key of [0,1,2,3,5])assert(chosen.has(key),'AI kind '+kind+' missed move '+key);
 console.log('PASS kind '+kind+' AI chose all four attacks and mobility over 24 seeded matches')
}
const send=m=>rpc({DB},m);
(async()=>{
 const legacy=await send({op:'find',kind:0});
 const forged=await send({op:'select',code:legacy.code,token:legacy.token,seq:1,kind:3});
 assert.equal(forged.people[0].kind,0);
 const a=await send({op:'find',kind:3,roster:4});
 const b=await send({op:'find',kind:3,roster:4});
 assert.notEqual(legacy.code,a.code);assert.equal(b.code,a.code);
 assert.deepEqual(b.people.map(p=>p.kind),[3,3]);
 const h=await send({op:'create',kind:2,roster:4,best:false});
 const old=await send({op:'join',code:h.code,kind:1});
 assert.match(old.error,/versions/);
 const q=await send({op:'join',code:h.code,kind:3,roster:4});
 assert.deepEqual(q.people.map(p=>p.kind),[2,3]);
 const [host,guest]=[h,q].map(({code,token})=>{
  let seq=0;
  return (op='input',fields={})=>send({op,code,token,seq:++seq,...fields})
 });
 assert.equal((await host('select',{kind:4})).people[0].kind,2);
 let id,action=0;
 for(const kinds of [[2,3],[3,2],[2,2],[3,3]]){
  await host('ready',{kind:kinds[0]});
  const intro=await guest('ready',{kind:kinds[1]});
  assert.equal(intro.phase,'intro');
  assert.notEqual(intro.matchId,id);id=intro.matchId;
  assert.deepEqual(intro.game.players.map(p=>p.kind),kinds);
  assert(intro.game.players.every(p=>p.hp===100&&p.cd.every(c=>!c)&&!p.stride));
  await host('input',{skip:true});await guest('input',{skip:true});now+=410;
  let end;
  for(let i=0;i<200;i++){
   now+=90;
   await host('input',{kind:0,key:i%6===0?1:-1,action:++action});
   end=await guest();if(end.phase==='over')break
  }
  assert.equal(end.phase,'over');
  assert.equal(end.game.winner,0);assert.deepEqual(end.game,(await host()).game);
  assert.deepEqual(end.game.players.map(p=>p.kind),kinds)
 }
 console.log('PASS queue isolation, invalid picks, four private matches with reselection and same-kind rematches, matching final snapshots')
})().catch(e=>{console.error(e);process.exitCode=1})
