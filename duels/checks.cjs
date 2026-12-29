const assert=require('node:assert/strict'),fs=require('fs')
const {duel,step,lake,mobilityCooldown}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {duel,step,lake,mobilityCooldown}')()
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
start();run(50,-1,1,0);assert(Math.hypot(p.x-q.x,p.z-q.z)>=4.69)
for(let b of [true,false]){
 start(0,b);for(let n=1;n<=(b?3:1);n++){g.players[n%2].hp=0;run(1);if(b&&n<3){run(54);assert(g.players.every(p=>p.hp===100&&p.cd.every(t=>!t)));assert.equal(g.number,n+1)}}assert.equal(g.winner,0)}
for(let kind of [0,1]){
 start(kind);p.x=1;run(1,2);assert.equal(q.hp,100);run(1,-1,0,0,false,7);run(3);assert.equal(q.hp,100);
 start(kind);run(1,5);run(1,7);run(34);assert.equal(q.hp,100);assert.equal(p.wind,0);
}
// Ground cover blocks low attacks from either creature. Flight can shoot
// over the pillar and either heavy can destroy it for the rest of the round.
for(const kind of [0,1])for(const k of [0,1,2,5]){
 start(kind);p.z=q.z=4;p.x=-10;q.x=-5;
 run(1,k);if(k===0)assert(Math.abs(p.jetRange-1.02)<.01);
 run(22);assert.equal(g.pillars.length,k===5?3:4);
 if(k===5)assert(q.hp<100);else assert.equal(q.hp,100)
}
for(const k of [0,1]){
 start();p.z=q.z=4;p.x=-10;q.x=-5;p.y=3.7;p.flight=true;
 run(10,k);assert(q.hp<100)
}
// Crossing the shoreline, pounding against a wall and surfacing.
start(1);p.z=-2.5;run(1,7,0,-1);assert(p.swim&&lake(g,p));
start();p.x=-15;run(1,7,-1,0);assert.equal(p.x,-15);assert.equal(p.vx,0)
start();run(1,3);assert.equal(p.cd[3],mobilityCooldown(p));
for(const manual of [true,false]){
 start(1);p.z=-7;run(1,3);assert.equal(p.cd[3],mobilityCooldown(p));
 if(manual){run(8);run(1,3)}else while(p.dive&&g.t<80)run(1)
 assert(!p.dive);assert.equal(p.cd[3],mobilityCooldown(p));run(1,3);assert(!p.dive)
}
// Equal burn timing regardless of seat, and no second lava pulse on the
// tick immediately following the eruption.
const burns=[];
for(let seat=0;seat<2;seat++){
 g=duel([0,0]);let timeline=[];
 for(let i=0;i<26;i++){run(1,!i&&!seat?0:-1,0,0,false,!i&&seat?0:-1);timeline.push(g.players[1-seat].hp)}
 burns.push(timeline)
}
assert.equal(burns[0].at(-1),94);assert.deepEqual(burns[0],burns[1])
start();run(17,5);const initial=q.hp;run(14);assert.equal(q.hp,initial);run(1);assert.equal(q.hp,initial-2)
for(const kind of [0,1]){
 start(kind);p.x=1;run(1);assert(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-4.7)<.01)
 run(5,2);assert(q.hp<100)
 start(kind);p.x=-3;run(5,2);assert.equal(q.hp,100)
}
// A landing can pin players between the round boundary and a pillar. A
// purely radial separation never resolves an exactly collinear contact.
for(const seat of [0,1])for(const side of [-1,1]){
 g=duel([0,0]);[p,q]=[g.players[seat],g.players[1-seat]];
 p.x=q.x=0;p.z=11.82*side;q.z=15*side;p.y=p.height=7;p.flight=true;
 run(90,seat?-1:3,0,0,false,seat?3:-1);
 assert(Math.hypot(p.x-q.x,p.z-q.z)>4.69,'landed against a pillar');
 for(const b of [p,q]){
  assert(Math.hypot(b.x,b.z)<=15.0001);
  assert(g.pillars.every(([x,z])=>Math.hypot(b.x-x,b.z-z)>1.8199));
 }
}
// Water Gun passes beneath a descending Ember after the shooter lands.
// With no change of altitude, the same two attacks collide and make steam.
for(const land of [true,false]){
 start();p.flight=true;p.height=p.y=7;p.x=-11;q.x=11;
 run(1,1);run(1,-1,0,0,false,1);run(25,land?3:-1);
 assert.equal(g.zones.some(z=>z.type==='steam'),!land,'3D projectile contact');
 assert.deepEqual([p.hp,q.hp],land?[90,88]:[100,100])
}
console.log('PASS')
