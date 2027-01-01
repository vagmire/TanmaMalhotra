// Exercise the actual authoritative RPC and SQLite inboxes. No timers, fake
// players, browser or network dependencies. Test clock is in milliseconds.
const fs=require('fs'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:')
let calls=0,mail=0,wait=null,receive
const DB={prepare(sql){
 calls++
 const stmt=db.prepare(sql)
 let args=[]
 return {bind(...values){args=values;return this},async first(){const result=stmt.get(...args)
  if(sql.includes('box0=CASE WHEN json_extract'))mail++
  if(wait&&sql.includes('body=CASE WHEN rev=')){
   const pause=wait;wait=null;pause.signal();await pause.next
  }
  return result},async run(){return {meta:stmt.run(...args)}}}
}}
let now=1_000_000
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
class Pair{
 constructor(){
  this.client={};this.server={readyState:1,accept(){},close(){throw Error('closed')},
    send(data){assert(!JSON.parse(data).error)},addEventListener(k,fn){receive=m=>fn({data:JSON.stringify(m)})}}
 }
}
const {rpc,worker,view}=Function('Date','WebSocketPair','Response',read('arena.js')+'\n'+read('service.js').replace('export default','const worker=')+'\nreturn {rpc,worker,view}')({now:()=>now},Pair,class {})
async function setup(){
 const h=await rpc({DB},{op:'create',kind:0,best:false,receipts:true})
 const q=await rpc({DB},{op:'join',kind:1,code:h.code,receipts:true})
 const play=[h,q].map(({token,code},i)=>{
  let d,seq=0
  const stream={}
  return async(fields={},options={})=>{
   const req={op:'input',seq:++seq,receipt:d?.ack||0,token,code,matchId:d?.matchId,roundNo:d?.game?.number,...fields}
   const reply=await rpc({DB},req,0,options.http?null:stream)
   d=reply
   assert(!reply.error&&!reply.retry)
   return reply
  }
 })
 const [a,b]=play
 await a({op:'ready'});await b({op:'ready'});await a({skip:true});await b({skip:true});now+=400;await a();await b()
 const row=db.prepare('SELECT body FROM duels_v5 WHERE code=?')
 return {play,peek:()=>JSON.parse(row.get(h.code).body)}
}


// Delayed updates acknowledge a held attack before the first eligible
// server tick. A client removing an acknowledged key needs explicit proof
// that its beam is scheduled until the first real pulse appears.
async function queuedHolds(){
 let tests=0,holes=0,queued=0
 for(const interval of [78,120,228,340])for(const seat of [0,1])for(const http of [false,true])for(const reverse of [false,true]){
   const {play,peek}=await setup(),order=reverse?[1,0]:[0,1]
   const pair=async (input,other={held:false})=>{
     now+=interval
     const received=await Promise.all(order.map(i=>play[i](i===seat?input:other,{http})))
     return reverse?received.reverse():received
   }
   const press={held:true,actions:[{key:0,action:1}]}
   let d=await pair(press)
   for(let j=0;j<Math.ceil(500/interval);j++){
     const own=d[seat],peer=d[1-seat],p=own.game.players[seat]
     if(own.action===1&&!p.jet){
       queued++
       if(!own.queuedJet)holes++
       const waiting=peek()
       assert(!view({...waiting,pause:now},seat,now).queuedJet)
       assert(!view({...waiting,g:{...waiting.g,rest:12}},seat,now).queuedJet)
       assert(!view({...waiting,phase:'over'},seat,now).queuedJet)
       assert.equal(p.beamHeat,0)
       assert.equal(own.game.stats[seat].uses,0)
     }
     assert(!peer.queuedJet)
     d=await pair({held:true})
   }
   assert.equal(peek().g.stats[seat].uses,1)
   for(let j=0;j<4;j++){
     d=await pair({held:false})
     assert(!d[seat].queuedJet)
   }
   assert(!peek().g.players[seat].jet)
   tests++
 }
 console.log('Hold schedules',tests,'early acknowledgements',queued,'missing handoffs',holes)
 assert(queued>0)
 assert.equal(holes,0,'fresh hold disappeared after acknowledgement')
 console.log('PASS waiting for first beam pulse is distinct from a real interruption')
}
// Concurrent sockets with staggered cached revisions. One writer could
// commit its own direction before reading its rival's changed movement.
async function movement(){
 let count=0,late=0,delayed=0,fast=0,overhead=0
 for(const gap of [78,120,228,340])for(const rev of [0,1])for(const axis of ['x','z']){
   const {play,peek}=await setup()
   const order=[rev,1-rev]
   const pair=async value=>{
     const prior=calls
     now+=gap
     await Promise.all(order.map(i=>play[i]({held:false,[axis]:value})))
     return calls-prior
   }
   for(let i=0;i<3;i++)await pair(0)
   for(const edge of [.75,0]){
     const cost=await pair(edge)
     overhead+=cost-2
     const next=await pair(edge)
     const state=peek()
     const ready=state.people.map(p=>p.cmd[axis]===edge)
     if(!ready.every(Boolean)){late++;if(gap===228)delayed++}
     // Once a direction has been admitted it must remain on the
     // one-query path, rather than polling storage twice per packet.
     fast+=next-2
     const unchanged=await pair(edge)
     fast+=unchanged-2
     count++
   }
 }
 console.log('Movement edges',count,'late',late,'late at 228 ms',delayed,'extra queries on steady updates',fast,'extra queries per moving seat',overhead/(2*count))
 assert(overhead<=count*2)
 assert.equal(late,0,'both commands must be eligible by next snapshot')
 assert.equal(fast,0,'unchanged movement left the fast path')
}
async function busyEdge(seat,kind,lag){
 const host=await rpc({DB},{op:'create',kind:0,best:false,receipts:true})
 const peers=[host,await rpc({DB},{op:'join',code:host.code,kind:1,receipts:true})]
 const n=[0,0],row=db.prepare('SELECT body FROM duels_v5 WHERE code=?')
 const load=()=>JSON.parse(row.get(host.code).body)
 function input(i,fields={}){
   const r=load()
   return {op:'input',code:host.code,token:peers[i].token,matchId:r.matchId,roundNo:r.g?.number,
      held:false,seq:++n[i],receipt:r.people[i].seq,...fields}
 }
 for(const fields of [{op:'ready'},{skip:true}])for(const i of [0,1])await rpc({DB},input(i,fields))
 now+=410
 const peerStream={}
 const peer=()=>rpc({DB},input(1-seat),0,peerStream)
 await worker.fetch(new Request('https://test.invalid/arena',{headers:{Upgrade:'websocket'}}),{DB})
 await peer();await receive(input(seat))
 const off=kind==='move'?{x:-.7}:{held:true,actions:[{key:0,action:1}]}
 let resume,signal
 const inFlight=new Promise(r=>signal=r)
 wait={signal,next:new Promise(r=>resume=r)}
 const current=receive(input(seat))
 await inFlight
 now+=20
 const before=mail
 await receive(input(seat,off))
 const start=now
 let latency
 for(let t=75;t<=lag;t+=75){
   now=start+t
   await receive(input(seat,off))
   await peer()
   const r=load()
   if(kind==='move'?r.people[seat].cmd.x===-.7:r.g.players[seat].jet>0)latency??=t
 }
 const writes=mail-before
 resume();await current
 assert.equal(writes,1,'only one extra write during an input transition')
 assert(latency<=150,'the waiting socket should not block a movement or attack')
 assert.equal(load().g.stats[seat].uses,kind==='move'?0:1)
}

;(async()=>{
 await queuedHolds()
 await movement()
 for(const seat of [0,1])for(const kind of ['move','hold'])for(const lag of [150,300,450])await busyEdge(seat,kind,lag)
 console.log('PASS 12 busy-socket movement and attack transitions, one edge write each')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
