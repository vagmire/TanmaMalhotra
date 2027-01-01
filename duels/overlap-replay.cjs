// Reproduce the build 28 private duel timeout with the authoritative simulation.
// Use the observed attack ticks and pre-projectile health from both clients.
// Isolate the timing at normal stationary spawns, without prior displacement.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {duel,step} = Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step}')()
for(const offset of [6,5,0]) {
  const g = duel([0,1],false,0,0)
  g.t=760
  g.players[0].hp=80
  g.players[1].hp=70
  const actions=[]
  for(let t=761;t<899;t++){
    const input=[0,1].map(i=>({x:0,z:0,aim:0,key:t===(i?761:763)?1:t===812+i*offset?5:-1,held:false}))
    step(g,input)
    for(const e of g.events)if(e.t===t&&[1,11,5].includes(e.k))actions.push([e.t,e.i,e.k])
    if(t===827)assert.equal(g.players[1].wind,Math.max(0,offset-1))
    if(t===828)assert.equal(g.players[1].wind,offset===5?3:0)
  }
  const times=actions.filter(a=>a[2]===5).map(a=>a[0]).sort((a,b)=>a-b)
  assert.deepEqual(times,offset===6?[828]:offset===5?[828,831]:[826,828])
  assert.equal(g.stats[1].heavy,1)
  assert.equal(g.stats[0].heavy,1)
  if(offset===6)assert.deepEqual(g.players.map(p=>p.hp),[80,34])
  console.log('Heavy start gap',offset,'ticks, releases',times,'HP',g.players.map(p=>p.hp))
}
