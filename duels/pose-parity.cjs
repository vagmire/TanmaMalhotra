// Compare client prediction against the original five-pass solver, including
// player contacts, pillars, arena rim, dashes, dives and sparse snapshots.
// Usage: node pose-parity.cjs /path/to/earlier/duels
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
assert(process.argv[2],'Supply a reference duels directory')
const arena=fs.readFileSync(path.join(__dirname,'arena.js'),'utf8')
const {duel}=Function(arena+';return {duel}')()
function prepare(dir) {
 const src=fs.readFileSync(path.join(dir,'client.js'),'utf8')
 const solver=src.slice(src.indexOf('function sampleLocations('),src.indexOf('let animClock='))
 return Function(arena+`
 const clampView=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
 const V=(x,y,z)=>({x,y,z,lerp(v,w){
  this.x+=(v.x-this.x)*w;this.y+=(v.y-this.y)*w;this.z+=(v.z-this.z)*w;return this
 }})
 const playing=true,solo=false,state={phase:'fight'},latest=0
 return function solve(round,actors,seatNo,rtt,dt,now,snap,cmd){
  const input=()=>cmd
  ${solver}
  return sampleLocations(round.players,now,dt).map(({x,y,z})=>[x,y,z])
 }`)()
}
const reference=prepare(process.argv[2]),current=prepare(__dirname)
let seed=687
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const spread=r=>(random()-.5)*2*r
for(let i=0;i<10000;i++){
 const match=duel([i%2,(i>>1)%2],false,i,(i>>2)%2)
 const actors=[]
 for(const p of match.players) {
  Object.assign(p,{x:spread(18),z:spread(18),y:0,vx:spread(12),vz:spread(12)})
  if(i%7===0){p.x=8+spread(2);p.z=-4+spread(2)}
  else if(i%5===0){p.x=p.z=0}
  if(i%9===0){p.y=p.kind?-1.6:3;p.dive=p.kind?28:0;p.flight=!p.kind}
  if(i%11===0)p.dash=3
  actors.push({pos:{x:p.x+spread(2),z:p.z+spread(2),y:p.y}})
 }
 const args=[match,actors,(i>>3)%2,random()*810,random()*.08,random()*350,i%3===0,{x:spread(1),z:spread(1)}]
 assert.deepEqual(current(...args),reference(...args),'pose drift at '+i)
}
console.log('PASS 10000 identical pose pairs including body, pillar, water, dash and rim contacts')
