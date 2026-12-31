const fs=require('node:fs'), assert=require('node:assert/strict')
const {duel,step}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step}')()
const command=(held,key=-1)=>({held,x:0,z:0,key})
const both=(held=true,key=-1)=>[command(held,key),command(held,key)]
for(const kinds of [[0,1],[1,0]]){
 const g=duel(kinds,false)
 for(let t=1;t<=360;t++){
   step(g,both())
   const active=t<=25
   assert.equal(g.clash,active)
   for(const p of g.players){
     assert.equal(!!p.channel,active)
     assert.equal(!!p.jet,active)
     assert.equal(p.hp,100)
     assert.equal(p.beamRelease,t>=21)
     assert.equal(p.beamHeat,t>=92?0:Math.min(5,Math.ceil(t/5)))
     if(t>=21)assert.equal(p.cd[0],Math.max(0,92-t))
     if(active)assert(Math.abs(p.energy-(96-3.53*Math.floor((t-1)/5)))<1e-6)
   }
   assert.deepEqual(g.stats.map(s=>s.uses),[1,1])
 }
 step(g,both(false))
 assert(g.players.every(p=>!p.beamRelease&&!p.jet&&!p.channel))
 step(g,both())
 assert.deepEqual(g.stats.map(s=>s.uses),[2,2])
 step(g,both(true,7))
 assert(g.players.every(p=>p.dash&&!p.channel&&!p.jet))
 for(const seat of [0,1]){
  const h=duel(kinds,false),p=h.players[seat]
  p.energy=4
  for(let tick=0;tick<6;tick++)step(h,both())
  assert(p.lowPower&&p.jet&&!h.clash&&p.hp<100,'a depleted attack blocked damage')
  assert.equal(h.players[1-seat].hp,100)
  step(h,both(false))
  assert(h.players.every(p=>!p.jet&&!p.lowPower&&!p.channel))
  const tap=duel(kinds,false)
  for(let tick=0;tick<91;tick++){
   const u=both(false)
   if(tick%5===0)u[seat]=command(true,0)
   step(tap,u)
  }
  assert.equal(tap.stats[seat].uses,5,'mashing exhausted shots bypassed recovery')
  assert(tap.players[1-seat].hp>=78)
  assert.equal(tap.players[seat].cd[0],1)
  const retry=both(false);retry[seat]=command(true,0);step(tap,retry)
  assert.equal(tap.stats[seat].uses,6,'legitimate first shot after recovery blocked')
 }
}
console.log('PASS 360 ticks both seat orders, five paid pulses, 25 active ticks, 66 recovery ticks, held lock, tap spam, energy, release, repress and dodge')
