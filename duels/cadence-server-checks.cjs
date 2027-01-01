// Exercise real WebSocket RPCs against SQLite with deterministic delayed
// database returns. This clock models queueing, not an Internet benchmark.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const mid=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]
const p95=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*.95)]
async function scenario({lag=220,jitter=0,offset=0,order=0,kind=0,arena=0,baseline=false,reorder=false}={}){
 const db=new DatabaseSync(':memory:')
 let now=1000000,later=[],queries=0,delay=false,requests=0,reordered=0,overlap=0,peak=0
 const wires=[],traces=[[],[]],records=new Map()
 const DB={prepare(sql){
  const stmt=db.prepare(sql);let args=[]
  return {bind(...a){args=a;return this},async first(){
    const tracked=delay
    if(tracked)peak=Math.max(peak,++overlap)
    // Make one in seven statements reach storage after its successor.
    if(reorder&&tracked&&++requests%7===0){
      reordered++
      await new Promise(resolve=>later.push({at:now+109,resolve}))
    }
    const row=stmt.get(...args)
    if(row?.body){
      const g=JSON.parse(row.body).g
      if(g){
        const key=g.t+'#'+g.number,body=JSON.stringify(g.players)
        if(records.has(key))assert.equal(records.get(key),body,'two competing game versions')
        records.set(key,body)
      }
    }
    if(delay)await new Promise(resolve=>{
       queries++
       later.push({at:now+lag+(jitter?((137*queries)%jitter):0),resolve})
    })
    if(tracked)overlap--
    return row
  },async run(){return {meta:stmt.run(...args)}}}
 }}
 const code=read('arena.js')+'\n'+read('service.js').replace('export default','const worker=')+';return {worker,rpc}'
 class Pair{
  constructor(){
   const index=wires.length
   this.client={};this.server={readyState:1,accept(){},close(){throw Error('closed')},
    addEventListener(k,fn){if(k==='message')wires.push(m=>fn({data:JSON.stringify(m)}))},
    send(data){
      const d=JSON.parse(data)
      assert(!d.error&&!d.paused&&!d.retry,JSON.stringify({error:d.error,paused:d.paused,at:now}))
      assert.equal(d.me,index)
      assert(!data.includes('commitTag')&&!data.includes('token'),'private state in view')
      const prev=traces[index].at(-1)
      if(prev){
        assert(d.game.t>=prev.t&&d.ack>=prev.ack,'rewound state')
        assert.equal(d.matchId,prev.id)
      }
      const key=d.game.t+'#'+d.game.number
      assert.equal(JSON.stringify(d.game.players),records.get(key),'exposed uncommitted state')
      traces[index].push({n:now,t:d.game.t,id:d.matchId,ack:d.ack,uses:d.game.stats.map(s=>s.uses),jets:d.game.players.map(p=>!!p.jet),hp:d.game.players.map(p=>p.hp),action:d.action})
    }}
  }
 }
 const {worker,rpc}=Function('Date','WebSocketPair','Response',baseline?code.replace('stream={pipeline:true}','stream={pipeline:false}'):code)({now:()=>now},Pair,class {})
 const host=await rpc({DB},{op:'create',kind,arena,roster:4,best:false,receipts:true})
 const guest=await rpc({DB},{op:'join',kind:kind^1,roster:4,code:host.code,receipts:true})
 const ids=[0,0]
 const lookup=()=>JSON.parse(db.prepare('select body from duels_v5 where code=?').get(host.code).body)
 const command=(i,extra={})=>{
  const r=lookup()
  return {op:'input',seq:++ids[i],receipt:traces[i].at(-1)?.ack??r.people[i].seq,
    token:[host,guest][i].token,code:host.code,matchId:r.matchId,roundNo:r.g?.number,
    held:false,x:0,z:0,...extra}
 }
 for(const options of [{op:'ready'},{skip:true}])for(const i of [0,1])await rpc({DB},command(i,options))
 now+=420
 for(const i of [0,1]){
  await worker.fetch(new Request('https://test.invalid/arena',{headers:{Upgrade:'websocket'}}),{DB})
  await wires[i](command(i))
 }
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 delay=true
 const attackStart=3120,attackEnd=attackStart+2106
 const start=now,duration=9600
 for(let t=0;t<duration+2000;t++){
   now=start+t
   for(const fn of later.filter(x=>x.at===now)){fn.resolve();await flush()}
   later=later.filter(x=>x.at>now)
   for(const i of [order,order^1]){
    const at=t-i*offset
    if(t>=duration||at<0||at%78!==0)continue
    const held=at>=attackStart&&at<attackEnd
    const tap=held&&traces[i].at(-1).action<1
    const heavy=at>=6396&&traces[i].at(-1).action<2
    wires[i](command(i,{held,actions:tap?[{action:1,key:0}]:heavy?[{action:2,key:5}]:[]}))
    await flush()
   }
   if(t===duration-1)delay=false
 }
 const r=lookup()
 if(reorder)assert(reordered>0)
 assert.equal(overlap,0)
 assert.deepEqual(r.g.stats.map(s=>s.uses),[2,2])
 assert.deepEqual(r.people.map(s=>s.action),[2,2])
 assert(!r.g.players.some(p=>p.beamRelease||p.jet))
 assert.deepEqual(traces.map(t=>t.at(-1).hp),[0,1].map(()=>r.g.players.map(p=>p.hp)))
 assert(!r.pause)
 const result=traces.map((a,i)=>{
   const rows=a.filter(x=>x.n>=start+500&&x.n<start+duration)
   const gaps=rows.slice(1).map((x,j)=>x.n-rows[j].n)
   const changed=rows.filter((x,j)=>j&&rows[j-1].t!==x.t)
   const advances=changed.slice(1).map((x,j)=>x.n-changed[j].n)
   const jets=rows.filter(x=>x.jets[i])
   assert(jets.length)
   assert(rows.slice(rows.indexOf(jets[0]),rows.indexOf(jets.at(-1))+1).every(x=>x.jets[i]),'interrupted burst')
   return {p50:mid(gaps),p95:p95(gaps),advance50:mid(advances),advance95:p95(advances),updates:changed.length,first:jets[0].n-start-attackStart}
 })
 db.close()
 return {queries,peak,result}
}
;(async()=>{
 const baseline=await scenario({lag:225,offset:39,baseline:true})
 const current=await scenario({lag:225,offset:39})
 console.log('225 ms database reply, clients 39 ms apart, serialized',JSON.stringify(baseline))
 console.log('225 ms database reply, clients 39 ms apart, pipelined',JSON.stringify(current))
 for(const i of [0,1]){
   const a=baseline.result[i],b=current.result[i]
   // Changing game states, excluding duplicate ticks. Sending an extra
   // unmodified packet cannot improve this measurement.
   assert(b.updates>a.updates&&b.advance50<a.advance50&&b.advance95<a.advance95)
 }
 for(const kind of [0,1,2,3])for(const arena of [0,1])for(const order of [0,1]){
   const cfg={kind,arena,order,reorder:true,lag:145,jitter:130,offset:0}
   console.log(kind,arena,order,JSON.stringify(await scenario(cfg)))
 }
 const fast=await scenario({lag:68,offset:30})
 const original=await scenario({lag:68,offset:30,baseline:true})
 assert.equal(fast.queries,original.queries)
 console.log('PASS no extra SQL on a fast connection, all fighters in both seats and arenas, out-of-order statements, holds, releases and heavy attacks')
})().catch(e=>{console.error(e);process.exitCode=1})
