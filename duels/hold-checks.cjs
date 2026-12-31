// Exercise the actual authoritative RPC and SQLite inboxes. No timers, fake
// players, browser or network dependencies. Test clock is in milliseconds.
const fs=require('fs'),assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:')
const DB={prepare(sql){
 const stmt=db.prepare(sql)
 let args=[]
 return {bind(...values){args=values;return this},async first(){return stmt.get(...args)},async run(){return {meta:stmt.run(...args)}}}
}}
let now=1_000_000
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const {rpc,stampInput,queueInput}=Function('Date',read('arena.js')+'\n'+read('service.js').split('export default')[0]+'\nreturn {rpc,stampInput,queueInput}')({now:()=>now})
// Coalesce a release and later movement in a busy socket. Only the
// release is allowed at the earlier Worker timestamp.
{
 const stream={},m={op:'input',matchId:'A',roundNo:1,seq:1,held:true};
 stampInput(m,stream);now+=10;
 const lifted=stampInput({...m,held:false,seq:2},stream);
 now+=180;
 const msg={...m,seq:3,x:1,held:false,released:1};
 const stamp=stampInput(msg,stream);
 assert.equal(stamp.released,lifted.arrived);
 const p={pending:[],cmd:{held:true,x:0}},r={matchId:'A',last:now-200,g:{number:1},people:[p,{}]};
 queueInput(r,0,{...msg,...stamp},now);
 assert.deepEqual(p.pending.map(a=>[a.at,a.held,a.x]),[[now-140,false,0],[now+40,false,1]]);
 assert.equal(stampInput({...msg,roundNo:2,seq:4},stream).released,undefined);
 console.log('PASS coalesced release restored 180 ms before new movement, client timestamps ignored')
}
async function setup(){
 const h=await rpc({DB},{op:'create',kind:0,best:false,receipts:true})
 const q=await rpc({DB},{op:'join',kind:1,code:h.code,receipts:true})
 const play=[h,q].map(({token,code},i)=>{
  let d,seq=0
  const stream={}
  return async(fields={},options={})=>{
   const req={op:'input',seq:++seq,receipt:d?.ack||0,token,code,matchId:d?.matchId,roundNo:d?.game?.number,...fields}
   const reply=await rpc({DB},req,0,options.http?null:stream)
   if(!options.drop)d=reply
   assert(!reply.error&&!reply.retry)
   return reply
  }
 })
 const [a,b]=play
 await a({op:'ready'});await b({op:'ready'});await a({skip:true});await b({skip:true});now+=400;await a();await b()
 const row=db.prepare('SELECT body FROM duels_v5 WHERE code=?')
 return {play,peek:()=>JSON.parse(row.get(h.code).body)}
}

async function clash(seat,gap,reverse,http){
 const {play,peek}=await setup(), order=reverse?[1,0]:[0,1]
 const start=now+80, interval=230
 const context='seat '+seat+', '+gap+' ms, first writer '+order[0]+(http?', POST':', cached socket')
 const pair=(fields={held:true})=>Promise.all(order.map(i=>play[i](fields,{http})))
 const check=()=>{
  const r=peek()
  assert(!r.pause,context)
  assert.deepEqual(r.g.stats.map(s=>s.uses),[1,1],'duplicate cast: '+context)
  assert(r.g.players.every(p=>p.jet>0&&p.channel),'channel interrupted: '+context)
  assert.deepEqual(r.g.players.map(p=>p.hp),[100,100],'unearned damage: '+context)
 }
 // Energy remains above zero throughout this test. Only the specified
 // seat goes silent. The other seat keeps committing shared game ticks.
 for(const t of [0,230,460]){now=start+t;await pair();if(t)check()}
 for(let t=interval;t<gap;t+=interval){
  now=start+460+t
  await play[1-seat]({held:true},{http});check()
 }
 for(const t of [0,230,460]){
  now=start+460+gap+t;await pair();check()
 }
 // Let both seats release together. A late packet with an old sequence
 // must not resume either channel, even on the competing mailbox path.
 now+=80
 await pair({held:false})
 for(let tick=0;tick<4;tick++){now+=80;await pair({held:false})}
 const released=peek()
 assert(released.g.players.every(p=>!p.jet&&!p.channel),'release was lost: '+context)
 now+=100;await pair({held:true,seq:1,arrived:now+60000})
 for(let tick=0;tick<4;tick++){now+=80;await pair({held:false})}
 assert.deepEqual(peek().g.stats.map(s=>s.uses),[1,1],'stale hold replayed: '+context)
}

async function disconnect(seat){
 const {play,peek}=await setup()
 const send=play[seat],peer=play[1-seat]
 for(let t=0;t<5;t++){now+=120;await send({held:true,x:.25});await peer()}
 assert(peek().g.players[seat].jet>0)
 const start=now
 // No more commands from this seat. The input timeout cannot extend
 // movement or leave a live hitbox running indefinitely.
 for(let t=100;t<=2600;t+=100){
  now=start+t;await peer()
  const r=peek(),p=r.g.players[seat]
  if(t>=1300)assert(Math.abs(p.vx)<.1,'movement continued during stall')
  if(t>=1700)assert(!p.jet&&!p.channel,'stale stream can keep damaging')
 }
 const frozen=peek()
 assert(frozen.pause,'offline peer did not pause the match')
 assert(frozen.g.players[1-seat].hp>0)
 now+=600;await peer()
 assert.deepEqual(peek().g,frozen.g,'simulation advanced during pause')
 for(let tick=0;tick<7;tick++){now+=100;await send({held:false});await peer()}
 const resumed=peek()
 assert(!resumed.pause&&resumed.g.t>frozen.g.t)
 assert(!resumed.g.players[seat].jet)
 assert.equal(resumed.g.stats[seat].uses,1,'old command replayed after recovery')
}
;(async()=>{
 let count=0
 for(const gap of [230,500,795,1000,1200])for(const seat of [0,1])for(const reverse of [false,true])for(const http of [false,true]){
  await clash(seat,gap,reverse,http);count++
 }
 for(const seat of [0,1])await disconnect(seat)
 console.log('PASS',count,'simultaneous holds over 230–1200 ms input gaps, both seats, both writer orders, WebSocket and HTTP RPC paths, release, stale sequence and disconnect')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close())
