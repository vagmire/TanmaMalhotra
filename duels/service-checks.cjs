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
async function pair(op='create'){
 const a=await send({op,kind:0,name:'Red'});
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
 console.log('PASS lobby, public queue, selection, intro skip, pause, reconnect, held release, replay, forfeit and simultaneous disconnect')
})().catch(e=>{console.error(e);process.exitCode=1})
