// Compare a fixed combat corpus against the previous release.
// AI and simultaneous pillar destruction have separate targeted tests.
// Use a clear lane here so neither intentional change affects the result.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
if(!process.argv[2])throw Error('Supply the 2.8.3 duels directory')
const load=dir=>Function(fs.readFileSync(path.join(dir,'arena.js'),'utf8')+';return {duel,step}')()
const before=load(process.argv[2]),after=load(__dirname)
let seed=7341
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
let ticks=0,games=0,interrupts=0
const counts=[0,0,0,0,0,0,0,0]
for(const map of [0,1])for(const kind of [[0,0],[0,1],[1,0],[1,1]])for(let r=0;r<12;r++){
 const a=before.duel(kind,false,r,map),b=after.duel(kind,false,r,map)
 a.pillars=[];b.pillars=[]
 while(a.winner===null){
  const inputs=kind.map((_,i)=>{
   const key=random()<.15?[1,2,5,3,7][Math.floor(random()*5)]:-1
   if(key>=0)counts[key]++
   return {x:random()-.5,z:random()-.5,held:(a.t+13*i)%84<20,aim:random()*.08-.04,lift:random()-.5,key}
  })
  before.step(a,inputs);after.step(b,inputs);ticks++
  for(const e of b.events)if(e.interrupted){interrupts++;delete e.interrupted}
  if(JSON.stringify(a)!==JSON.stringify(b))assert.deepEqual(b,a)
 }
 games++
}
assert(interrupts>0)
console.log('PASS clear-lane combat parity',JSON.stringify({games,ticks,interrupts,counts}))
