const assert = require('node:assert/strict')
const fs = require('node:fs')
const {duel,step,botInput,dist} = Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step,botInput,dist}')()
const input = (key=-1,x=0) => ({x,z:0,key,held:false})

// Reversing the player slots reverses projectile insertion order. When
// Ember reaches a column on the same tick Tsunami destroys it, cover still
// applies. The first shot on the following tick must be able to pass.
for(const map of [0,1])for(const sign of [-1,1])for(const fire of [14,15])for(const seat of [0,1]){
 const g=duel([seat,1-seat],false,0,map),p=g.players[seat],q=g.players[1-seat]
 const [x,z]=g.pillars[0]
 p.x=(x-1.9)*sign;q.x=(x+3)*sign;p.z=q.z=z*sign
 for(let t=0;t<22;t++){
   const pair=[input(t===fire?1:-1),input(t===0?5:-1)]
   step(g,seat?pair.reverse():pair)
   if(t===14)assert.equal(g.pillars.length,3)
 }
 assert.deepEqual([p.hp,q.hp],[70,fire===14?100:88],JSON.stringify({map,sign,fire,seat}))
 assert.equal(g.stats[seat].hits,fire===14?0:1)
}
console.log('PASS 16 simultaneous/next-tick Tsunami and Ember cover cases on both maps, both sides, both seats')

// Walk into the crater of the bot's own Volcanic Hit after the rival
// backs up. The bot must pursue normally, as if there were no lava here.
// An enemy eruption at that position should still trigger an escape.
for(const level of [0,1,2]){
 const g=duel([0,0],false),[p,b]=g.players
 p.x=-2.35;b.x=2.35
 for(let t=0;t<23;t++)step(g,[input(-1,t?-1:0),input(t?-1:5,-1)])
 const lava=g.zones.find(z=>z.type==='lava')
 assert(lava&&dist(b,lava)<lava.r&&lava.owner===1)
 const choose=()=>botInput(g,level,{next:0},()=>.9)
 const friendly=choose()
 lava.owner=0;const enemy=choose()
 g.zones.splice(g.zones.indexOf(lava),1)
 assert.deepEqual(friendly,choose(),'the bot fled its own eruption')
 assert.equal(enemy.key,3,'the bot ignored hostile lava')
}
console.log('PASS bot distinguishes self and rival eruptions at all difficulties')
