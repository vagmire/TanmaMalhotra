// Reproduce a stationary player tapping only the quick shot after cooldown.
// An occasional success is fine on Easy, but this must not win every match.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {duel,step,botInput}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step,botInput}')();
const rng=s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
const idle={x:0,z:0,key:-1,held:false};
let total=0;
for(const map of [0,1])for(const pick of [0,1]){
 let wins=0;
 for(let i=0;i<12;i++){
   const g=duel([pick,1-pick],false,i,map),b={next:55},r=rng(234+i);
   while(g.winner===null){
     const ai=botInput(g,0,b,r);
     if(g.stats[0].uses<3)assert(!(b.volley?.count>=3));
     step(g,[{...idle,key:g.players[0].cd[1]?-1:1},ai])
   }
   wins+=g.winner===0
 }
 assert(wins<12);total+=wins;
 console.log('Easy, map',map,'pick',pick,'player wins',wins,'/12')
}
assert(total<36);
for(const change of ['move','switch','pause','smoke','round']){
 const g=duel([0,1],true),b={next:55},r=rng(234);
 for(let i=0;i<=31;i++){
  const ai=botInput(g,0,b,r);
  step(g,[{...idle,key:g.players[0].cd[1]?-1:1},ai])
 }
 assert.equal(b.volley.count,3);
 if(change==='move')g.players[0].z+=2;
 if(change==='switch'){step(g,[{...idle,key:5},idle]);while(g.players[0].lock)step(g,[idle,idle]);assert(g.players[0].wind)}
 if(change==='pause')g.t+=27;
 if(change==='smoke')g.zones.push({x:-5,z:0,r:2,type:'steam',life:20});
 if(change==='round')g.rest=5;
 botInput(g,0,b,r);
 assert(!b.volley,change)
}
console.log('PASS stationary quick shots and five independent pattern resets');
