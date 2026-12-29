const assert=require('node:assert/strict'),fs=require('fs')
const {duel,step,lake}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step,lake}')()
let g,p,q;
function start(i=0,best=true){g=duel([i,1-i],best);[p,q]=g.players}
function run(count,k=-1,x=0,z=0,held=false,k2=-1,lift=0){
for(let j=0;j<count;j++)step(g,[{x,z,held,lift,key:j?-1:k},{x:0,z:0,key:j?-1:k2}])}
for(let i of [0,1])for(let k of [0,1,2,5]){
 start(i);if(k===2)p.x=1;run(1,k);assert(p.cd[k]>0);run(40);console.log(i,k,100-q.hp);assert(q.hp<100)
}
start();run(10,0,0,0,true);assert(p.jet>0);run(1);assert.equal(p.jet,0)
start();run(10,1,0,0,false,1);assert(g.zones.some(a=>a.type==='steam'));assert.equal(p.hp+q.hp,200)
start();run(60,3,0,0,false,-1,1);assert(p.y>5);run(40,3);assert(p.y<.01)
start(1);run(1,3);assert(!p.dive);p.z=-7;run(1,3);assert(p.dive);for(let j=0;j<48;j++){run(1,j%11===0?7:-1,1,1);assert(lake(g,p));assert(p.y<=0)}run(40);assert(!p.dive)
start();run(1,7,0,1);run(6);assert(p.z>3);run(5,7,0,-1);assert(p.stamina<60)
start();run(50,-1,1,0);assert(Math.hypot(p.x-q.x,p.z-q.z)>=3.54)
for(let b of [true,false]){
 start(0,b);for(let n=1;n<=(b?3:1);n++){g.players[n%2].hp=0;run(1);if(b&&n<3){run(54);assert(g.players.every(p=>p.hp===100&&p.cd.every(t=>!t)));assert.equal(g.number,n+1)}}assert.equal(g.winner,0)}
for(let kind of [0,1]){
 start(kind);p.x=1;run(1,2);assert.equal(q.hp,100);run(1,-1,0,0,false,7);run(3);assert.equal(q.hp,100);
 start(kind);run(1,5);run(1,7);run(34);assert.equal(q.hp,100);assert.equal(p.wind,0);
}
console.log('PASS')
