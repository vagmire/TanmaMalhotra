// node fairness-checks.cjs on Node 22.13+. Exercise the real RPC against an
// isolated SQLite room. The two sockets start their writes in the same task.
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const db=new DatabaseSync(':memory:')
const DB={prepare(sql){
 const stmt=db.prepare(sql)
 let args=[]
 return {
  bind(...values){args=values;return this},
  async first(){
   const result=stmt.get(...args)
   if(slowReads){
    // The two writes run concurrently. Delay their return to both
    // Workers by the same amount, without doubling the clock advance.
    slowReads--
    const due=now+latency
    await Promise.resolve()
    now=Math.max(now,due)
   }
   return result
  },
  async run(){return {meta:stmt.run(...args)}}
 }
}}
let slowReads=0,latency=0,now=1_000_000
const rpc=Function('Date',read('arena.js')+'\n'+read('service.js').split('export default')[0]+'\nreturn rpc')({now:()=>now})

async function race(interval,reverse,spoof,delay){
 now=1_000_000
 const host=await rpc({DB},{op:'create',kind:0,best:false,receipts:true})
 const guest=await rpc({DB},{op:'join',code:host.code,kind:1,receipts:true})
 const context='cadence '+interval+' ms, first seat '+Number(reverse)+', spoof '+spoof+', first read '+delay+' ms'
 const seats=[host,guest].map(({token,code},i)=>{
  let d,seq=0
  const stream={}
  return async(fields={})=>{
   const req={op:'input',seq:++seq,receipt:d?.ack||0,token,code,
    matchId:d?.matchId,roundNo:d?.game?.number,...fields}
   d=await rpc({DB},req,0,stream)
   assert(!d.error&&!d.retry&&!d.paused,context)
   assert.equal(d.me,i)
   return d
  }
 })
 const [a,b]=seats
 await a({op:'ready'});await b({op:'ready'})
 await a({skip:true});await b({skip:true})
 now+=400
 await a();await b()
 now+=80
 // Repeat ID 1 past its cooldown. A later retry cannot create a second
 // cast. A client-provided past or future arrival cannot change priority.
 const events=[new Map(),new Map()]
 const order=reverse?[1,0]:[0,1]
 for(let elapsed=0;elapsed<=5000;elapsed+=interval){
  const start=now
  if(!elapsed&&delay){slowReads=2;latency=delay}
  const replies=await Promise.all(order.map(i=>{
   const stamp=spoof?{arrived:now+(i?9000:-9000)}:{}
   return seats[i]({...stamp,actions:[{key:5,action:1,...stamp}]})
  }))
  for(const d of replies){
   assert.equal(d.phase,'fight',context)
   for(const e of d.game.events)if(e.k===5||e.k===11)events[d.me].set(e.id,[e.i,e.k,e.t])
  }
  assert.equal(slowReads,0)
  now=start+interval
 }
 // An old match, an old sequence number or the wrong round must not add
 // commands even when they carry a new action ID.
 const stale={actions:[{key:1,action:2,arrived:now-8000}],arrived:now-8000}
 await a({...stale,matchId:'unrelated'})
 await b({...stale,roundNo:2})
 await a({...stale,seq:1})
 for(let i=0;i<4;i++){now+=120;await a();await b()}
 const r=JSON.parse(db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(host.code).body)
 assert.deepEqual(r.people.map(p=>p.action),[1,1],context)
 assert.deepEqual(r.g.stats.map(s=>s.uses),[1,1],context)
 assert.deepEqual(events[0],events[1],context)
 const cues=[...events[0].values()].sort(([i,k],[j,l])=>i-j||l-k)
 assert.deepEqual(cues.map(([i,k])=>[i,k]),[[0,11],[0,5],[1,11],[1,5]],context)
 assert.equal(cues[0][2],cues[2][2],context)
 return cues
}

;(async()=>{
 let count=0
 for(const interval of [60,120,235,300])for(const delay of [0,Math.min(interval,150)]){
  const baseline=await race(interval,false,false,delay)
  count++
  for(const [reverse,spoof] of [[true,false],[false,true],[true,true]]){
   assert.deepEqual(await race(interval,reverse,spoof,delay),baseline)
   count++
  }
 }
 console.log('PASS',count,'simultaneous heavy races, instant and delayed database returns, both socket orders, receipt spoofing, stale commands, retries and both releases')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
