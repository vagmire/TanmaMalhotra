const fs=require('node:fs'), assert=require('node:assert/strict')
const {duel,step}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step}')()
const command=(held,key=-1)=>({held,x:0,z:0,key})
const both=()=>[command(true),command(true)]
for(const kinds of [[0,1],[1,0]]){
 const g=duel(kinds,false)
 let weak=0,paid=0
 for(let t=0;t<360;t++){
   step(g,both())
   assert(g.clash&&g.players.every(p=>p.channel&&p.jet>0&&p.hp===100))
   weak+=g.players[0].lowPower;paid+=g.players[0].cd[0]===5
   assert(g.players.every(p=>p.energy>=0&&(!p.lowPower||!p.pulse)))
 }
 assert.equal(weak,134)
 assert.equal(paid,46)
 assert.deepEqual(g.stats.map(s=>s.uses),[1,1])
 step(g,[command(false),command(false)])
 assert(g.players.every(p=>!p.channel&&!p.jet&&!p.lowPower))
 for(let t=0;t<25;t++)step(g,[command(false),command(false)])
 step(g,both())
 assert.deepEqual(g.stats.map(s=>s.uses),[2,2])
 step(g,[command(true,7),command(true,7)])
 assert(g.players.every(p=>p.dash&&!p.channel&&!p.jet))
 for(const seat of [0,1]){
  const h=duel(kinds,false),p=h.players[seat]
  p.energy=4
  for(let tick=0;tick<6;tick++)step(h,both())
  assert(p.lowPower&&p.jet&&!h.clash&&p.hp<100,'a depleted attack blocked damage')
  assert.equal(h.players[1-seat].hp,100)
  step(h,[command(false),command(false)])
  assert(h.players.every(p=>!p.jet&&!p.lowPower&&!p.channel))
 }
}
console.log('PASS 360 ticks in each seat order, energy, weaker streams, release, repress and dodge cancellation')
