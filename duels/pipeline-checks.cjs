// Exercise the actual Worker WebSocket listener with an in-memory SQLite
// room. Hold one write response open while a press or lift arrives.
const fs=require('node:fs'),assert=require('node:assert/strict')
const db=new (require('node:sqlite').DatabaseSync)(':memory:')
let wait=null,now=1000000,mail=0
const DB={prepare(sql){
 const st=db.prepare(sql)
 let args=[]
 return {bind(...a){args=a;return this},async run(){return {meta:st.run(...args)}},
  async first(){
   const row=st.get(...args)
   if(sql.includes('box0=CASE WHEN json_extract'))mail++
   if(wait&&sql.includes('body=CASE WHEN rev=')){
    const s=wait;wait=null;s.busy();await s.next
   }
   return row
  }}
}}
let receive
const replies=[]
class Pair{
 constructor(){
  this.client={};this.server={
   readyState:1,accept(){},send(data){replies.push(JSON.parse(data))},
   addEventListener(k,v){if(k==='message')receive=m=>v({data:JSON.stringify(m)})},
   close(){throw Error('unexpected close')}
  }
 }
}
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const {worker,rpc}=Function('Date','WebSocketPair','Response',read('arena.js')+'\n'+read('service.js').replace('export default','const worker=')+';return {worker,rpc}')({now:()=>now},Pair,class {})
async function play(seat){
 const seats=[]
 seats.push(await rpc({DB},{op:'create',kind:0,receipts:true}))
 seats.push(await rpc({DB},{op:'join',code:seats[0].code,kind:1,receipts:true}))
 const {code}=seats[0]
 const readRoom=()=>db.prepare('SELECT * FROM duels_v5 WHERE code=?').get(code)
 const game=()=>JSON.parse(readRoom().body)
 const n=[0,0]
 function input(i,extra={}){
   const r=game(),p=r.people[i]
   return {op:'input',code,token:seats[i].token,matchId:r.matchId,roundNo:r.g?.number,seq:++n[i],receipt:p.seq,held:false,...extra}
 }
 const other=1-seat
 for(const extra of [{op:'ready'},{skip:true}])for(const i of [0,1])await rpc({DB},input(i,extra))
 await worker.fetch(new Request('https://test.invalid/arena',{headers:{Upgrade:'websocket'}}),{DB})
 const peer=()=>rpc({DB},input(other))
 now+=410;await peer();await receive(input(seat))
 const actor=()=>game().g.players[seat]
 for(const held of [true,false]){
  now+=150;await peer()
  let resume,start
  const busy=new Promise(r=>start=r)
  wait={busy:start,next:new Promise(r=>resume=r)}
  const current=receive(input(seat,{held:!held}))
  await busy
  now+=20
  const before=mail
  const cmd=input(seat,{held,actions:held?[{key:0,action:1}]:[]})
  await receive(cmd)
  assert.equal(JSON.parse(readRoom()['box'+seat]).held,held,'edge stuck behind previous write')
  now+=75;await receive(input(seat,{held,x:.25,actions:cmd.actions}))
  assert.equal(mail-before,1,'heartbeat flooded storage')
  await peer()
  assert.equal(!!actor().jet,held,'other writer cannot see the changed hold')
  resume();await current
  now+=120;await peer();await receive(input(seat,{held}))
  assert.equal(!!actor().jet,held)
  assert.equal(game().g.stats[seat].uses,1)
  assert.equal(mail-before,3,'extra writes after coalescing edge and two peer polls')
 }
 assert(!replies.some(d=>d.error||d.retry))
}
;(async()=>{for(const i of [0,1])await play(i)
 console.log('PASS both seats, press and release admitted while previous write waits, one mailbox update per edge and no duplicate use')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
