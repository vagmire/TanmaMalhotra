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

// The four-pair build 28 and build 29 traces in the 2.8.3 audit both
// started the wave seven ticks after Volcanic Hit. Reconstruct the final
// exchange using only the observed starting HP and input ticks.
for (const [hp,shot,wind,expected] of [
  [[88,82],[523,521],[574,581],[88,46]],
  [[84,76],[524,531],[578,585],[84,40]]
]){
  const game=duel([0,1],false,0,0)
  game.t=Math.min(...shot)-1
  game.players.forEach((p,i)=>p.hp=hp[i])
  const released=[]
  for(let t=game.t+1;t<wind[1]+110;t++){
    step(game,[0,1].map(i=>({x:0,z:0,key:t===shot[i]?1:t===wind[i]?5:-1,aim:0,held:false})))
    for(const e of game.events)if(e.t===t&&e.k===5)released.push([e.i,t])
  }
  assert.deepEqual(game.stats.map(p=>p.heavy),[1,1])
  assert.deepEqual(released,[[0,wind[0]+16]])
  assert.deepEqual(game.players.map(p=>p.hp),expected)
  console.log('PASS interrupted seven-tick start gap',wind,'final HP',expected)
}
