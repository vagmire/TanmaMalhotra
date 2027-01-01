// Isolated end-to-end test. Run with WORKER_FIXTURE=1 node online-checks.mjs
// after compile.mjs. Run the actual bundled fetch handler with in-memory
// SQLite and browser routes. No public queue or production data is used.
// This tests game/transport logic. Use duel-stress.cjs for actual wire timings.
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
const DB={prepare(sql){
 const st=db.prepare(sql)
 let args=[]
 return {bind(...a){args=a;return this},async first(){return st.get(...args)},async run(){return {meta:st.run(...args)}}}
}}
class Upgrade extends Response{
 constructor(body,init){
   if(init.status!==101){super(body,init);return}
   super(null);this.webSocket=init.webSocket
 }
}
class Sockets{
 constructor(){
   this.client={}
   this.server={readyState:1,accept(){},
     addEventListener:(k,fn)=>{if(k==='message')this.client.receive=fn},
     send:data=>this.client.deliver(data),close:()=>this.client.close()}
   this.client.end=()=>{this.server.readyState=3}
 }
}
const worker=Function('Response','WebSocketPair',
 fs.readFileSync('worker/index.js','utf8').replace('export default {async fetch','return {async fetch'))(Upgrade,Sockets)
const origin='http://127.0.0.1:4599'
export async function routeWorker(context,observe){
 await context.route(origin+'/**',async route=>{
   const rq=route.request()
   const res=await worker.fetch(new Request(rq.url(),{method:rq.method(),body:rq.postData()??undefined,headers:rq.headers()}),{DB})
   await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
 })
 await context.routeWebSocket('ws://127.0.0.1:4599/arena',async sock=>{
   const response=await worker.fetch(new Request(origin+'/arena',{headers:{Origin:origin,Upgrade:'websocket'}}),{DB})
   const peer=response.webSocket
   peer.deliver=data=>{observe(JSON.parse(data));sock.send(data)}
   peer.close=()=>sock.close()
   sock.onClose(peer.end)
   sock.onMessage(data=>peer.receive({data}))
 })
}
