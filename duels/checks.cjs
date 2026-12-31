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
// Version 2.4 regressions. Exercise the same simulation used by both seats.
const cmd=(key=-1,extra={})=>({key,x:0,z:0,...extra});
function tick(a,b){step(g,[a||cmd(),b||cmd()])}
for(const kind of [0,1]){
 // Beam hit width is in world units, including beside a pillar. A glancing
 // ray that skirts the rock cannot tap a player behind it.
 start(kind);p.x=-6.9;q.x=6.9;tick(cmd(0,{aim:.082}));assert.equal(q.hp,100);
 start(kind);p.x=-6.9;q.x=6.9;tick(cmd(0,{aim:.02}));assert.equal(q.hp,96);
 for(const aim of [0,.082]){
  start(kind);p.x=-12;q.x=-2;p.z=q.z=4;tick(cmd(0,{aim}));assert.equal(q.hp,100)
 }
 start(kind);run(12,0,0,0,true);assert.equal(g.stats[0].uses,1);assert.equal(g.stats[0].hits,1);
 assert.equal(g.stats[0].damage,12);run(6);run(1,0);assert.equal(g.stats[0].uses,2);
 // Followups on the exact windup release tick and during recovery.
 start(kind);const charge=kind?14:16;
 run(charge,5);run(1,1);run(1,2);assert.deepEqual(p.chain,[1,2]);
 run(10);assert.equal(g.stats[0].uses,3);assert.deepEqual(p.chain,[]);
 assert.deepEqual(g.events.filter(e=>e.i===0&&[11,5,1,12].includes(e.k)).map(e=>e.k),[11,5,1,12]);
 start(kind);run(1,5);run(1,1);run(1,2);run(1,7);run(30);assert.equal(g.stats[0].uses,1);
 assert.equal(q.hp,100);assert.deepEqual(p.chain,[]);
 // A released stream must not fire following a long recovery.
 start(kind);run(1,5);run(1,0);run(26);assert.equal(g.stats[0].uses,1);assert(!p.jet);
 // Dodge direction survives a cooldown buffer, even if the controls turn.
 start(kind);tick(cmd(7,{dx:1,dz:0,z:1}));assert.equal(p.dx,1);assert.equal(p.dz,0);
 run(5);tick(cmd(7,{dx:0,dz:-1,x:1}));run(4,-1,-1,0);
 assert.equal(p.dx,0);assert.equal(p.dz,-1);assert(p.dash&&p.vz<0)
}
// All four aquatic attacks work at depth, break immunity at release and
// enforce the same resurfacing lockout as manual or automatic surfacing.
for(const k of [0,1,2,5]){
 start(1);p.z=q.z=-7.55;q.x=.3;run(12,3);assert(p.dive&&!p.exposed&&p.y<-1);
 run(1,k);assert(p.dive&&p.exposed&&p.y<-1&&!p.flight);assert.equal(g.stats[0].uses,1);
 run(17);assert(p.dive&&p.exposed);run(1);assert(!p.dive&&!p.exposed&&!p.flight);
 assert.equal(p.cd[3],46);run(8);assert(q.hp<100,'underwater hit '+k)
}
// Firing on a cut's contact tick exposes either seat identically.
for(const seat of [0,1])for(const expose of [false,true]){
 g=duel(seat?[0,1]:[1,0]);p=g.players[seat];q=g.players[1-seat];
 p.x=-5;q.x=.3;p.z=q.z=-7.55;
 const pair=(a,b)=>tick(...(seat?[cmd(b),cmd(a)]:[cmd(a),cmd(b)]));
 tick();pair(3,-1);run(12);pair(-1,2);run(2);pair(expose?1:-1,-1);
 assert.equal(p.hp,expose?80:100)
}
// An elevated wave can punish hovering. Ground waves remain avoidable by
// climbing after the warning. Either wave can be avoided by sidestepping.
for(const evade of [false,true]){
 start(1);q.y=q.height=7;q.flight=true;run(1,5);assert(p.crest);run(14);
 assert(g.shots[0].crest);for(let i=0;i<20;i++)tick(cmd(),cmd(-1,{z:+evade}));
 assert.equal(q.hp,evade?100:76)
}
start(1);run(1,5);assert(!p.crest);tick(cmd(),cmd(3));run(40);assert.equal(q.hp,100);
start();q.z=7.55;run(17,5);assert(g.events.some(e=>e.k===13&&e.i===0));
assert(g.zones.some(z=>z.type==='stone'));assert.equal(q.hp,100);
// A mutual stream lock cannot deadlock a match. The clock freezes during
// the rest, resets per round, and never converts a draw into a seat win.
for(const types of [[0,1],[1,1]]){
 g=duel(types,false);for(let i=0;i<2249;i++)tick(cmd(-1,{held:true}),cmd(-1,{held:true}));
 assert.equal(g.left,1);assert.equal(g.winner,null);tick(cmd(-1,{held:true}),cmd(-1,{held:true}));
 assert.equal(g.left,0);assert.equal(g.winner,2);assert(g.timedOut);
 assert(g.stats.every(s=>s.uses===1));assert.equal(g.players[0].hp,g.players[1].hp)
}
start();run(1,1);run(2249);assert(g.timedOut&&g.rest&&g.score[0]===1);
run(53);assert.equal(g.left,0);run(1);assert.equal(g.left,2250);assert(!g.timedOut);
run(1,1);run(2249);assert.equal(g.winner,0);assert.deepEqual(g.history,[0,0]);
start(0,false);run(2249);q.hp=4;run(1,0);assert(!g.timedOut);assert.equal(g.winner,0);
console.log('PASS combat, input queue, dodge vector, beam width, diving attacks, tall wave, clock and scoring')
// A deep landing is a buoyant contact, never a walk on the lake bed.
// Mirror seats and both lagoons, including a full height aerial approach.
for(const seat of [0,1])for(const sign of [1,-1]){
 g=duel(seat?[1,0]:[0,1],false);
 p=g.players[seat];q=g.players[1-seat];
 Object.assign(p,{x:sign*5,z:sign*7.55,height:7,y:7,flight:true});q.x=-p.x;
 const frame=(k=-1,x=0,z=0)=>{let u=[cmd(),cmd()];u[seat]=cmd(k,{x,z});step(g,u)};
 frame();assert(!p.afloat&&p.y===7);
 frame(3);assert(!p.flight&&!p.afloat&&p.y>5);
 for(let i=0;i<29;i++)frame();
 assert(p.afloat&&!p.dive&&!p.swim&&p.y<-.95&&p.y>=-1.03&&p.splash===2);
 const stamp=p.touch;frame(1);assert(g.shots.length===1&&p.touch===stamp);
 frame(3);for(let i=0;i<24;i++)frame();
 assert(p.flight&&!p.afloat&&p.y>6.8&&p.splash===3);
 frame(3);for(let i=0;i<28;i++)frame();
 for(let i=0;i<58;i++)frame(-1,0,-sign);
 assert(!p.afloat&&!lake(g,p)&&Math.abs(p.y)<.02);
}
start();p.z=-2.5;run(1,7,0,-1);
assert(p.afloat&&!p.flight&&p.splash===1);run(22);assert(p.y<-.95);
console.log('PASS high landings, takeoff, firing afloat, banks and directional water entry in both seats')
// Knockback follows the trajectory at impact even after the shooter moves.
// Two equal masses running into each other cannot keep pushing into contact.
for(const i of [0,1]){
 g=duel([0,0],false)
 const target=g.players[1-i]
 g.shots.push({i,k:0,x:target.x,z:target.z-1.04,y:1.8,a:0,life:4})
 run(1);assert.equal(target.hp,88)
 assert(Math.abs(target.vx)<.001&&target.vz>2.9,'side impact deflects along travel')
}
start();p.x=-2.35;q.x=2.35;p.vx=7;q.vx=-7;p.vz=q.vz=2;
run(1);assert(Math.abs(p.vx-q.vx)<.001&&p.vz>1&&q.vz>1,'normal impulse retains lateral travel')
console.log('PASS glancing projectile recoil and sliding fighter contact')
// Both published fights had a volcanic strike inside Tsunami's final
// 100 ms. Preserve the charge then, with full damage and no protection
// against a knockout. A well-timed earlier hit still interrupts.
for(const seed of [0,1,2])for(const delay of [3,4,5,6])for(const lethal of [false,true]){
 g=duel([0,1],false,seed);[p,q]=g.players
 q.hp=lethal?24:100
 for(let i=0;i<24;i++)run(1,i===0?5:-1,0,0,false,i===delay?5:-1)
 const sent=g.events.some(e=>e.i===1&&e.k===5)
 assert.equal(sent,!lethal&&delay<=5,'late heavy commitment at offset '+delay)
 assert.equal(q.hp,lethal?0:72)
 if(lethal)assert.equal(g.winner,0)
}
console.log('PASS late trade, earlier interrupt, full damage and lethal hit for all spawns')
