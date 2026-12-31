// Run with Node 22.13+ using its in-memory SQLite database and a test clock.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){
 const stmt=db.prepare(sql);
 let args=[];
 return {
  bind(...values){args=values;return this},
  async first(){return stmt.get(...args)},
  async run(){return {meta:stmt.run(...args)}}
 }
}};
let now=1_000_000;
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const rpc=Function('Date',read('arena.js')+'\n'+read('service.js').split('export default')[0]+'\nreturn rpc')({now:()=>now});
const send=m=>rpc({DB},m);
async function pair(op='create',best=true){
 const a=await send({op,kind:0,name:'Red',best});
 const b=await send({op:op==='find'?'find':'join',code:a.code,kind:1,name:'Blue'});
 assert.equal(b.code,a.code);
 assert.equal(b.me,1);
 return [a,b].map(({token,code})=>{
  let seq=0;
  return (op='input',fields={})=>send({op,code,token,seq:++seq,...fields})
 })
}
// Replay short streams and projectile taps to finish the lifecycle tests.
// A continuously held stream can no longer win against an idle opponent.
function pressure(j,match=0,x=.6){
 const phase=j%40;
 return {held:phase<11,x,key:phase>=12&&phase%8===4?1:-1,action:match*500+j+1}
}
async function battle(){
 const [a,b]=await pair('find');
 await a('ready',{kind:1});
 const intro=await b('ready',{kind:1});
 assert.equal(intro.phase,'intro');
 assert.deepEqual(intro.game.players.map(p=>p.kind),[1,1]);
 assert.equal((await a('input',{skip:true})).remaining,4800);
 assert.equal((await b('input',{skip:true})).remaining,350);
 now+=400;
 assert.equal((await a()).phase,'fight');
 return [a,b]
}
(async()=>{
 {
  // Three interleaved slow-path writes. Before this fix the older packet
  // could erase a newer input or a terminal leave while the host's
  // compare-and-swap was still committing the previous revision.
  const h=await send({op:'create',kind:0,best:false});
  const q=await send({op:'join',code:h.code,kind:1});
  const cmd=(p,seq,fields={})=>({code:p.code,token:p.token,op:'input',seq,...fields});
  await send(cmd(h,1,{op:'ready'}));
  await send(cmd(q,1,{op:'ready'}));
  await send(cmd(h,2,{skip:true}));
  await send(cmd(q,2,{skip:true}));
  now+=400;
  await send(cmd(h,3));await send(cmd(q,3));
  await Promise.all([send(cmd(h,4)),send(cmd(q,5,{key:1,action:1})),send(cmd(q,4))]);
  now+=170;
  await send(cmd(h,5));now+=150;
  const next=await send(cmd(h,6));
  assert.equal(next.game.stats[1].uses,1,'delayed older input cannot erase a newer cast');
  await Promise.all([send(cmd(h,7)),send(cmd(q,6,{op:'leave'})),send(cmd(q,5))]);
  const end=await send(cmd(h,8));
  assert.equal(end.phase,'over');assert.equal(end.reason,'Opponent left');assert.equal(end.game.winner,0);
  console.log('PASS out-of-order mailbox commands preserve newer casts and terminal leave')
 }

 {
  const host=await send({op:'create',kind:0,best:false,receipts:true});
  const guest=await send({op:'join',code:host.code,kind:1,receipts:true});
  let calls=0;
  const streams=[{},{}],measured={DB:{prepare(sql){calls++;return DB.prepare(sql)}}};
  const play=[host,guest].map(({token,code},i)=>{
    let d,seq=0;
    return async(fields={})=>{
     const req={op:'input',seq:++seq,receipt:d?.ack||0,token,code,matchId:d?.matchId,roundNo:d?.game?.number,...fields};
     d=await rpc(measured,req,0,streams[i]);assert(!d.error);return d
    }
  });
  const [a,b]=play;
  await a({op:'ready'});await b({op:'ready'});await a({skip:true});await b({skip:true});
  now+=400;await a();await b();
  // Race identical revision numbers. Losing a commit must never drop a
  // queued command or expose predicted damage. Retry the same actions.
  const tap={actions:[{key:1,action:1}]};
  for(let k=0;k<23;k++){
   now+=90;
   const prior=calls;
   const before=JSON.parse(db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(host.code).body);
   const [x,y]=await Promise.all(play.map(c=>c(k<6?tap:{})));
   // Newly pressed input goes to the inbox immediately. Stable packets
   // and acknowledged retries use the one-statement path.
   if(k===0)assert.equal(calls-prior,4);
   if(k>1)assert.equal(calls-prior,2);
   assert(!x.paused&&!y.paused);
   const stored=JSON.parse(db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(host.code).body);
   // The first returning query can observe the previous revision if its
   // local base is stale. Compare each response at its own tick.
   for(const d of [x,y]){
    const expected=d.game.t===stored.g.t?stored.g:before.g;
    assert.equal(d.game.t,expected.t);assert.deepEqual(d.game.players,expected.players)
   }
   assert.equal(Math.max(x.game.t,y.game.t),stored.g.t);
   if(k===12)assert(x.game.events.filter(e=>e.k===1&&x.game.t-e.t>18).length>=1);
   if(k===22){
    assert.equal(x.action,1);assert.equal(y.action,1);
    assert.deepEqual(x.game.stats.map(s=>s.uses),[1,1]);
    assert.equal(x.game.events.filter(e=>e.k===1).length,0)
   }
  }
  // With concurrent sockets a delayed read of one tap used to interrupt
  // the other player's attack one tick before release.
  now+=80;
  const cast={actions:[{key:5,action:2}]};
  await a(cast);await b(cast);
  const seen=[new Map(),new Map()];
  for(let k=0;k<12;k++){
    now+=80;
    for(const i of [0,1]){
      const d=await play[i](k<2?cast:{});
      for(const e of d.game.events)if(e.k===5||e.k===11)seen[i].set(e.k+'-'+e.i,e.t)
    }
  }
  for(const log of seen){
   assert.equal(log.size,4);assert.equal(log.get('11-0'),log.get('11-1'))
  }
  assert.deepEqual(seen[0],seen[1]);
  console.log('PASS simultaneous heavy taps produce two windups on the same tick and both releases');
  assert.equal((await rpc(measured,{code:host.code,token:'invalid',op:'input',seq:900},0,streams[0])).error,'Session expired');
  const end=await a({op:'leave'});assert.equal(end.reason,'Opponent left');
  const other=await b();assert.equal(other.phase,'over');assert.equal(other.game.winner,1);
  console.log('PASS immediate tap inbox, one-query steady updates, CAS, delayed cues, expiry, replay, token isolation and leave')
 }
 {
  for(const keep of [true,false]){
   const [a,b]=await battle(),d=await b(),cmd={matchId:d.matchId,roundNo:d.game.number,held:true};
   await a('input',cmd);now+=120;assert((await b()).game.players[0].jet);
   now+=580;
   const result=keep?await a('input',cmd):await b();
   assert.equal(!!result.game.players[0].jet,keep);
   now+=1000;assert.equal((await b()).game.players[0].jet,0)
  }
  console.log('PASS 700 ms confirmed hold, silent peer and hard timeout')
 }

 {
  const [a,b]=await pair();
  await b('leave');
  const response=await a();
  assert.equal(response.phase,'lobby');assert.equal(response.people.length,1);
  assert(!response.game)
 }
 {
  const [a,b]=await pair();
  now+=15010;await b();
  now+=15010;
  assert.match((await b('ready')).error,/lobby/)
 }
 {
  const [a,b]=await battle();
  await a('input',{held:true,key:0,action:1});
  now+=100;
  assert((await b()).game.players[0].jet);
  now+=8500;
  const paused=await b();
  assert(paused.paused);
  now+=2500;
  await a();
  const resumed=await b();
  assert(!resumed.paused);
  assert(resumed.game.t-paused.game.t<=1);
  now+=500;
  const after=await b();
  assert.equal(after.game.stats[0].uses,1);
  assert.equal(after.game.players[0].jet,0);
  await a('input',{key:0,action:1});
  now+=120;
  assert.equal((await b()).game.stats[0].uses,1);
  now+=17000;await a();
  now+=15000;
  const end=await a();
  assert.equal(end.reason,'Disconnect');
  assert.equal(end.game.winner,0);
  assert.equal((await b('ready')).game.winner,0)
 }
 {
  const [a,b]=await battle();
  now+=31000;
  assert.equal((await a()).game.winner,2);
  assert.equal((await b()).game.winner,2)
 }
 {
  const [a,b]=await pair();
  await a('ready');now+=12000;
  const start=await b('ready');
  assert.equal((await b()).remaining,start.remaining);
  assert.equal((await a()).remaining,start.remaining)
 }
 {
  // One client continues to poll while its rival loses connectivity in
  // the intro. The countdown must freeze, including a delayed skip vote.
  const [a,b]=await pair();
  await a('ready');await b('ready');await a('input',{skip:true});
  let paused;
  for(let i=0;i<80;i++){
   now+=120;
   const d=await a('input',{skip:true});
   if(d.paused){
    assert.equal(d.phase,'intro');
    assert(d.remaining>350);
    if(paused)assert.equal(d.remaining,paused.remaining);
    paused=d
   }
  }
  assert(paused);
  const online=await b('input',{skip:true});
  assert(!online.paused);assert.equal(online.remaining,350);
  now+=349;assert.equal((await a()).phase,'intro');
  now+=2;assert.equal((await b()).phase,'fight')
 }
 {
  // Before the disconnect grace fix, one uninterrupted stream killed an
  // offline fighter before the server had a chance to pause.
  const [a,b]=await pair('create',false);
  await a('ready');await b('ready');
  await a('input',{skip:true});await b('input',{skip:true});
  now+=400;await a();await b();
  let frozen;
  for(let i=1;i<=90;i++){
   now+=100;
   const d=await a('input',{held:true});
   if(i>18){
    assert(d.paused);assert.equal(d.phase,'fight');
    assert(d.game.players[1].hp>0&&d.game.players[1].hp<100);
    if(frozen)assert.deepEqual(d.game,frozen);
    frozen=d.game
   }
  }
  const join=await b();
  assert(!join.paused);assert(join.game.t-frozen.t<=1);
  now+=300;
  const after=await a();
  assert.equal(after.game.players[0].jet,0);
  assert.equal(after.game.stats[0].uses,frozen.stats[0].uses);
  assert.deepEqual(after.game,(await b()).game)
 }
 {
  // Replay a Water Gun after cooldown, then try a stale packet. Neither
  // the duplicate action ID nor client-supplied combat state may be used.
  const [a,b]=await battle();
  const first=await a('input',{key:1,action:1});
  for(let i=0;i<10;i++){now+=80;await a();await b()}
  await a('input',{key:1,action:1,hp:5000,damage:777,flight:true,cd:[]});
  await a('input',{seq:first.ack,key:1,action:2});
  now+=150;const d=await b();
  assert.equal(d.game.stats[0].uses,1);
  assert.equal(d.game.stats[0].hits,1);
  assert.equal(d.game.players[0].hp,100);
  assert(!d.game.players[0].flight);
  assert.equal(100-d.game.players[1].hp,d.game.stats[0].damage);
  assert(d.game.players[1].hp>0)
 }
 {
  // The server still receives input, but this browser no longer receives
  // snapshots. A repeated receipt, or an impossible one, cannot keep it alive.
  const host=await send({op:'create',kind:0,best:false,receipts:true});
  const guest=await send({op:'join',code:host.code,kind:1,receipts:true});
  const [a,b]=[host,guest].map(({code,token})=>{
   let seq=0,receipt=0;
   return async(op='input',fields={},drop=false)=>{
    const d=await send({op,code,token,seq:++seq,receipt,...fields});
    if(!drop)receipt=d.ack;return d
   }
  });
  await a('ready');await b('ready');
  await a('input',{skip:true});await b('input',{skip:true});
  now+=400;await a();await b();
  let frozen;
  for(let i=1;i<=52;i++){
   now+=100;
   await b('input',i%2?{}:{receipt:900+i},true);
   const d=await a('input',{held:true});
   if(i>19){
    assert(d.paused);assert(d.game.players[1].hp>0);
    if(frozen)assert.deepEqual(d.game,frozen);
    frozen=d.game
   }
  }
  assert((await b()).paused);
  now+=80;const resumed=await b();
  assert(!resumed.paused);assert(resumed.game.t-frozen.t<=1);
  now+=100;const after=await a();
  assert.equal(after.game.players[0].jet,0);
  assert.deepEqual(after.game,(await b()).game)
 }
 {
  const [a,b]=await pair('create',false);
  await a('ready');const intro=await b('ready');
  await b('leave');const end=await a();
  assert(end.cancelled&&end.game.winner===2&&end.matchId===intro.matchId)
 }
 {
  // Ignore an abandoned public listing. If a paired opponent goes silent
  // before readying, only the active survivor should automatically requeue.
  const find=()=>send({op:'find',best:false,receipts:true});
  const lost=await find();now+=2000;
  const host=await find();assert.notEqual(host.code,lost.code);
  const guest=await find();assert.equal(guest.code,host.code);
  let d;
  for(let seq=1;seq<=16;seq++){
   now+=400;d=await send({code:guest.code,token:guest.token,op:'input',seq,receipt:seq-1});
   if(seq===5)assert(d.people[0].waiting)
  }
  assert(d.error&&d.requeue);
  const stale=await send({op:'input',token:host.token,code:host.code,seq:1});
  assert(stale.error&&!stale.requeue)
 }
 {
  // An unacknowledged packet can be retried or replaced by a newer one.
  // Three presses must reach authoritative simulation once and in order.
  const [a,b]=await pair('create',false);
  await a('ready');await b('ready');
  await a('input',{skip:true});await b('input',{skip:true});
  now+=400;const initial=await a();await b();
  const actions=[{key:3,action:1},{key:1,action:2},{key:7,action:3,dx:0,dz:1}];
  const fields={x:1,z:0,actions,matchId:initial.matchId,roundNo:1};
  assert.equal((await a('input',{...fields,matchId:'other'})).action,0);
  assert.equal((await a('input',{...fields,roundNo:2})).action,0);
  assert.equal((await a('input',{actions:[{key:7,action:999999},{key:4,action:1},{key:1,action:.5}]})).action,0);
  for(let i=0;i<3;i++)assert.equal((await a('input',fields)).action,3);
  const row=db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(initial.code);
  const queue=JSON.parse(row.body).people[0].pending.filter(c=>c.key>=0);
  assert.deepEqual(queue.map(c=>c.key),[3,1,7]);
  assert.equal(queue[2].dz,1);
  now+=170;const d=await b(),p=d.game.players[0];
  assert(p.flight&&p.dash);assert.equal(p.dz,1);assert.equal(p.dx,0);
  assert.equal(d.game.stats[0].uses,1);
  assert.deepEqual(d.game,(await a()).game)
 }
 console.log('PASS one-way outage, receipt recovery, abandoned matchmaking, intro cancellation, ordered retries and dodge direction');
 let ticks=0,rounds=0;
 const matches=new Set();
 {
  // Two command streams, concurrent writes and alternating winners in
  // one room. No match or round gets a fresh client-side session.
  const seats=await pair();
  for(let n=0;n<6;n++){
   const attack=seats[n%2],defend=seats[1-n%2];
   await Promise.all([attack('ready'),defend('ready')]);
   const intro=await attack();
   assert.equal(intro.phase,'intro');assert(intro.matchId&&!matches.has(intro.matchId));matches.add(intro.matchId);
   assert.deepEqual(intro.game.score,[0,0]);
   assert.deepEqual(intro.game.players.map(p=>p.kind),[0,1]);
   assert(intro.game.players.every(p=>p.hp===100&&p.cd.every(x=>!x)));
   assert.equal(intro.game.shots.length+intro.game.events.length,0);
   await Promise.all([attack('input',{skip:true}),defend('input',{skip:true})]);
   now+=410;
   let finish;
   for(let j=0;j<450;j++){
    now+=80;
    await Promise.all([attack('input',pressure(j,n,0)),defend()]);
    finish=await defend();
    const g=finish.game;
    assert(g.events.every(e=>g.t-e.t<=18||[1,5,11,12].includes(e.k)&&g.t-e.t<=45));
    assert.equal(new Set(g.events.map(e=>e.id)).size,g.events.length);
    if(finish.phase==='over')break
   }
   assert.equal(finish.phase,'over');
   assert.equal(finish.game.winner,n%2);
   assert.deepEqual(finish.game.history,[n%2,n%2]);
   assert.deepEqual(finish.game,(await attack()).game);
   ticks+=finish.game.t;rounds+=finish.game.number
  }
 }
 console.log('PASS lobby, public queue, selection, intro skip, pause, reconnect, held release, Water Gun replay, forfeit and simultaneous disconnect');
 console.log('PASS 6 consecutive matches in one room, '+rounds+' rounds and '+ticks+' simulated ticks')
 if(process.env.SOAK){
  const seat=await pair();
  await Promise.all(seat.map(s=>s('ready')));await Promise.all(seat.map(s=>s('input',{skip:true})));
  await seat[0]("input",{skip:true});now+=400;let maxB=0,maxReply=0,maxPending=0,cmds=0,retries=0,steps=0;

  let elapsed=0,restarts=0,number=1;
  for(let n=0;n<6000;n++){
   now+=100;
   const reps=await Promise.all(seat.map((s,i)=>s('input',{x:99*Math.cos(n/32+i*Math.PI),z:99*Math.sin(n/32+i*Math.PI),key:n%80===0?3:n%32===0?7:-1,action:n+1})));
   cmds+=reps.length;
   for(const rep of reps){if(rep.retry){retries++;continue}assert(['fight','over'].includes(rep.phase));assert(!rep.paused);maxReply=Math.max(maxReply,JSON.stringify(rep).length);
   for(const p of rep.game.players){assert(Math.hypot(p.x,p.z)<=15.001);if(p.kind)assert(!p.flight)}
   }
   if(reps.some(rep=>rep.phase==='over')){
    const ended=await seat[0]();assert.deepEqual(ended.game,(await seat[1]()).game);
    assert.equal(ended.game.winner,2);assert(ended.game.timedOut);
    elapsed+=ended.game.t;restarts++;number=1;
    await Promise.all(seat.map(s=>s('ready')));
    await Promise.all(seat.map(s=>s('input',{skip:true})));
    const intro=await seat[0]('input',{skip:true});assert.equal(intro.remaining,350);
    assert.notEqual(intro.matchId,ended.matchId);
    now+=400
   }else if(reps.some(rep=>rep.game?.number>number)){
    const reset=await seat[0]();assert.deepEqual(reset.game,(await seat[1]()).game);
    assert.equal(reset.game.number,++number);
    assert(reset.game.players.every(p=>p.hp===100&&!p.flight&&!p.dive));
    assert.equal(reset.game.shots.length,0)
   }
   if(n%100===0){
   const d=await seat[0](),g=await seat[1]();assert.deepEqual(d.game,g.game);
   const raw=db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(d.code).body;maxB=Math.max(maxB,raw.length);maxPending=Math.max(maxPending,...JSON.parse(raw).people.map(p=>p.pending.length));steps++;
   }
  }
  const a=await seat[0](),b=await seat[1]();assert.deepEqual(a.game,b.game);assert.equal(cmds,12000);assert.equal(retries,0);assert.equal(steps,60);
  elapsed+=a.game.t;assert(elapsed>=17999-restarts*2&&elapsed<=18002+restarts*2);
  console.log('PASS 10 minute virtual clock',{maxB,maxReply,cmds,retries,maxPending,steps,elapsed,restarts})
 }
})().catch(e=>{console.error(e);process.exitCode=1})
