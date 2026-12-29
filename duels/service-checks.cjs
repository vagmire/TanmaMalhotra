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
  const [a,b]=await pair();
  await b('leave');
  const response=await a();
  assert.match(response.error,/lobby/);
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
 let ticks=0,rounds=0;
 {
  // Two command streams, concurrent writes and alternating winners in
  // one room. No match or round gets a fresh client-side session.
  const seats=await pair();
  for(let n=0;n<6;n++){
   const attack=seats[n%2],defend=seats[1-n%2];
   await Promise.all([attack('ready'),defend('ready')]);
   const intro=await attack();
   assert.equal(intro.phase,'intro');
   assert.deepEqual(intro.game.score,[0,0]);
   assert.deepEqual(intro.game.players.map(p=>p.kind),[0,1]);
   assert(intro.game.players.every(p=>p.hp===100&&p.cd.every(x=>!x)));
   assert.equal(intro.game.shots.length+intro.game.events.length,0);
   await Promise.all([attack('input',{skip:true}),defend('input',{skip:true})]);
   now+=410;
   let finish;
   for(let j=0;j<450;j++){
    now+=80;
    await Promise.all([attack('input',{held:true,x:n%2?-.6:.6}),defend()]);
    finish=await defend();
    const g=finish.game;
    assert(g.events.every(e=>g.t-e.t<=18));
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
})().catch(e=>{console.error(e);process.exitCode=1})
