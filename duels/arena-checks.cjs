// Exercise the shipping room RPC and simulation with an isolated SQLite
// database and virtual time. No production rooms or client authority.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:')
const DB={prepare(sql){
 const s=db.prepare(sql)
 let args=[]
 return {bind(...v){args=v;return this},async first(){return s.get(...args)},async run(){return {meta:s.run(...args)}}}
}}
let now=1_000_000
const src=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const {duel,step,lake,rpc}=Function('Date',src('arena.js')+'\n'+src('service.js').split('export default')[0]+'\nreturn {duel,step,lake,rpc}')({now:()=>now})
const maps=[
 {pool:[5,7.55,5.68],rocks:[[-8,4],[8,-4],[0,10],[0,-10]]},
 {pool:[10,6,3.7],rocks:[[-7,5],[7,-5],[0,9],[0,-9]]}
]
function terrain(g,arena){
 assert.equal(g.arena,arena)
 const {pool:[x,z,r],rocks}=maps[arena]
 assert.deepEqual(g.zones.filter(v=>v.type==='lake').map(v=>[v.x,v.z,v.r]),[[-x,-z,r],[x,z,r]])
 assert.deepEqual(g.pillars,rocks)
 const [u,v]=maps[1-arena].pool
 assert(lake(g,{x,z}));assert(!lake(g,{x:u,z:v}))
}
function local(){
 for(const invalid of [undefined,null,-1,2,'1',true,{}])terrain(duel([0,1],false,0,invalid),0)
 for(const arena of [0,1]){
  // Locally use a damaged arena on the final tick to check that the
  // intermission rebuilds the original layout, including destroyed cover.
  const g=duel([0,1],true,1,arena),u={x:0,z:0,key:-1}
  terrain(g,arena)
  g.pillars.pop();g.t=g.left-1
  for(let n=0;n<55;n++)step(g,[u,u])
  assert.equal(g.number,2);terrain(g,arena)
 }
 console.log('PASS both local pool and cover layouts, reset after cover destruction and invalid selection fallback')
}
async function send(fields,stream){
 const d=await rpc({DB},fields,0,stream)
 assert(!d.error&&!d.retry,d.error||'unexpected retry')
 return d
}
async function room(op,arena,rival){
 const host=await send({op,arena,best:true,receipts:true,rival,kind:0})
 const guest=await send({op:op==='create'?'join':op,code:op==='create'?host.code:undefined,arena:1-arena,best:true,receipts:true,rival,kind:1})
 assert.equal(host.code,guest.code)
 assert.notEqual(host.token,guest.token)
 assert.deepEqual([host.me,guest.me],[0,1])
 assert.deepEqual([host.arena,guest.arena],[arena,arena])
 if(op==='rival')assert.equal(guest.rival,rival)
 const play=[host,guest].map(({token,code},i)=>{
   let seq=0,d
   return async(op='input',fields={},stream)=>{
    // Even ready, reconnect and rematch packets request the opposite map.
    d=await send({op,token,code,seq:++seq,receipt:d?.ack||0,matchId:d?.matchId,
      roundNo:d?.game?.number,arena:1-arena,...fields},stream)
    assert.equal(d.me,i)
    assert.equal(d.arena,arena)
    if(d.game)terrain(d.game,arena)
    return d
   }
 })
 const [a,b]=play
 const lobby=await a()
 assert.equal(lobby.people.length,2)
 let id
 async function ready(no=1){
  const h=await a('ready',{kind:no===1?0:1})
  assert(h.people[0].ready)
  const d=await b('ready',{kind:1})
  assert.equal(d.phase,'intro')
  assert.notEqual(d.matchId,id);id=d.matchId
  assert.equal(d.matchNo,no);assert.equal(d.game.number,1)
  assert.deepEqual(d.game.players.map(p=>p.kind),[no===1?0:1,1])
  assert(d.game.players.every(p=>p.hp===100))
  await a('input',{skip:true});await b('input',{skip:true})
  now+=400
  for(const seat of play)assert.equal((await seat()).phase,'fight')
  return d
 }
 const first=await ready()
 if(op!=='create')return first
 // Let the guest disappear. A new socket with the same credential resumes
 // the original room without renegotiating its map or resetting the clock.
 for(let i=0;i<12;i++){now+=200;await a()}
 const frozen=await a()
 assert(frozen.paused)
 const freshSocket={}
 for(let n=0;n<4;n++){now+=100;await b('input',{},freshSocket);await a()}
 const resumed=await b('input',{},freshSocket)
 assert(!resumed.paused)
 assert.equal(resumed.matchId,id)
 assert(resumed.game.t>frozen.game.t)
 let result,intermission=false,roundTwo=false
 for(let t=0;t<400;t++){
   now+=100
   // Separate bursts with ranged attacks. Keep the cover intact.
   const phase=t%40
   const h=await a('input',{held:phase<11,x:.6,key:phase>=12&&phase%8===4?1:-1,action:t+1})
   result=await b()
   if(result.game.rest)intermission=true
   if(result.game.number===2&&!roundTwo){
    assert(intermission)
    assert.equal(h.game.number,2)
    assert(result.game.players.every(p=>p.hp===100))
    roundTwo=true
   }
   if(result.phase==='over')break
 }
 assert(roundTwo);assert.equal(result.phase,'over')
 assert.deepEqual(result.game.history,[0,0])
 assert.equal(result.game.winner,0)
 const rematch=await ready(2)
 assert.equal(first.rival,rematch.rival)
 assert.deepEqual(rematch.series,[1,0])
 // A fresh invitation-free pairing uses the first returning player's new
 // choice, not the map from the completed series or the second request.
 await b('leave');await a('leave')
 return first
}
;(async()=>{
 local()
 for(const arena of [0,1]){
  const first=await room('create',arena)
  now+=86400000
  const again=await room('rival',1-arena,first.rival)
  assert.notEqual(again.code,first.code)
  const publicMatch=await room('find',arena)
  assert(publicMatch.public)
  console.log('PASS arena',arena,'host selection, mismatched guest, reconnect, two rounds, rematch, next-day rival with changed map and public pairing')
 }
 const noChoice=await send({op:'create'})
 assert.equal(noChoice.arena,0)
 for(const arena of ['1',2,-1,null])assert.equal((await send({op:'create',arena})).arena,0)
 console.log('PASS legacy and invalid room selection fallback')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
