// Production 30 Hz gameplay logic. No client animation or wall-clock timing.
const fs=require('node:fs'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/arena.js','utf8')
const {duel,step,beamLimit,beamRecovery}=Function(src+';return {duel,step,beamLimit,beamRecovery}')()
assert.equal(beamLimit,5);assert.equal(beamRecovery,66)
const idle={x:0,z:0,held:false,key:-1}
const cmd=(held=true,key=-1)=>({...idle,held,key})
function cast(g,i,u){
 const pair=[idle,idle]
 pair[i]=u;step(g,pair)
}
for(const arena of [0,1])for(const i of [0,1])for(const kind of [0,1]){
 const types=i?[1-kind,kind]:[kind,1-kind]
 const game=()=>duel(types,false,0,arena)
 {
  const g=game(),p=g.players[i],q=g.players[1-i],ticks=[]
  for(let t=1;t<=130;t++){
   cast(g,i,cmd())
   if(g.events.some(e=>e.i===i&&e.k===0&&e.t===t))ticks.push(t)
   assert.equal(p.jet,t<=25?5-(t-1)%5:0)
   assert.equal(p.channel,t<=25)
   assert.equal(p.lowPower,false)
   assert.equal(p.beamRelease,t>=21)
   assert.equal(p.beamHeat,t<92?Math.min(5,Math.ceil(t/5)):0)
   assert.equal(p.cd[0],t>=21?Math.max(0,92-t):5-(t-1)%5)
   if(t>=21)assert.equal(p.beamCool,p.cd[0])
   assert.equal(q.hp,100-4*Math.min(5,Math.ceil(t/5))-(t>=42&&!kind?2:0))
  }
  assert.deepEqual(ticks,[1,6,11,16,21])
  assert.equal(g.stats[i].uses,1);assert.equal(g.stats[i].hits,1)
  cast(g,i,{...idle,beamStale:true});cast(g,i,cmd());assert.equal(p.jet,0)
  cast(g,i,idle);assert.equal(p.beamRelease,false)
  cast(g,i,cmd());assert.equal(p.jet,5);assert.equal(g.stats[i].uses,2)
 }
 {
  // A fresh tap every other tick never resets accumulated heat.
  const g=game(),p=g.players[i]
  let fifth
  for(let t=1;t<300;t++){
   cast(g,i,t%2?cmd(false,0):idle)
   if(p.beamHeat===5&&!fifth)fifth=t
   if(fifth&&t>=fifth+70)break
  }
  assert.equal(fifth,25)
  assert.equal(g.stats[i].uses,5)
  assert.equal(p.beamCool,1)
  cast(g,i,idle);cast(g,i,cmd());assert.equal(p.beamHeat,1)
 }
 {
  const g=game(),p=g.players[i]
  cast(g,i,cmd());cast(g,i,idle)
  assert.equal(p.jet,0);assert.equal(p.beamCool,66)
  for(let j=0;j<65;j++)cast(g,i,idle)
  assert.equal(p.beamHeat,1);cast(g,i,idle);assert.equal(p.beamHeat,0)
 }
 {
  const g=game(),p=g.players[i]
  for(let j=0;j<21;j++)cast(g,i,cmd())
  cast(g,i,cmd(true,7));assert(p.dash);assert.equal(p.beamHeat,5)
  for(let j=0;j<8;j++)cast(g,i,cmd())
  cast(g,i,cmd(true,1));assert(p.cd[1]>0);assert.equal(p.beamHeat,5)
  assert.equal(p.jet,0);assert.equal(p.cd[0],92-g.t)
  cast(g,i,idle);assert(!p.beamRelease)
  while(g.t<91)cast(g,i,idle)
  cast(g,i,cmd());assert.equal(p.jet,5)
 }
}
for(const kinds of [[0,1],[1,0]]){
 const g=duel(kinds,true)
 for(let t=1;t<=125;t++){
  step(g,[cmd(),cmd()]);assert.equal(g.clash,t<=25)
 }
 assert(g.players.every(p=>p.hp===100&&p.beamRelease&&!p.jet))
 g.left=1;g.t=2249;step(g,[idle,idle])
 while(g.rest)step(g,[idle,idle])
 assert(g.players.every(p=>!p.beamHeat&&!p.beamRelease&&!p.beamCool&&!p.jet))
}
console.log('PASS 5 pulses, 25 active ticks, 66 recovery ticks, release, stale connection, tap heat, dodge, secondary attack, reload, clash and round reset')
