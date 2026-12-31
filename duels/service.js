const session=()=>crypto.randomUUID(),idle=()=>({x:0,z:0,key:-1,held:false});
// Allow jitter and a few missed heartbeats, but stop before a sustained
// attack alone can drain a full health bar from an unattended player.
const pauseGrace=1800,publicWait=6000;
// Older rooms predate snapshot receipts. For negotiated clients only a
// newer, server-issued sequence returning from the browser proves two-way
// connectivity. Continuing to transmit blind commands cannot keep play live.
const freshAt=p=>Math.min(p.seen,p.confirmedAt??p.seen);
const available="queue=1 AND json_extract(body,'$.best')=? AND updated>? AND COALESCE(json_extract(body,'$.people[0].confirmedAt'),json_extract(body,'$.people[0].seen'))>?";
let initialized;
async function prepare(db){
 if(!initialized)initialized=db.prepare("CREATE TABLE IF NOT EXISTS duels_v5 (code TEXT PRIMARY KEY,rev INTEGER,queue INTEGER,updated INTEGER,body TEXT,box0 TEXT,box1 TEXT)").run().catch(e=>{initialized=null;throw e});
 await initialized
}
function seat(m,now){return {name:String(m.name||"Pilot").trim().slice(0,16)||"Pilot",kind:+(m.kind===1),ready:false,token:session(),seen:now,...(m.receipts===true?{confirmedAt:now,confirmed:0}:{}),seq:0,action:0,cmd:idle(),pending:[]}}
function stopInput(p){p.pending=[];p.cmd=idle()}
function closeRoom(r,reason,winner){
 if(r.reason)return;
 if(!r.g){r.phase="closed";if(r.public)r.requeue=winner}
 else {
   if(r.phase==='intro'||r.phase==='fight'&&!r.g.t){
     r.cancelled=true;r.g.winner=2
   }else if(r.phase!=="over")r.g.winner=winner;
   r.phase="over"
 }
 r.pause=0;r.reason=reason;
 for(const p of r.people){p.ready=false;stopInput(p)}
}
function begin(room,now){
 room.phase='intro';room.matchId=session();room.g=duel(room.people.map(p=>p.kind),room.best,now%3);room.start=now+4800;room.last=room.start;
 for(let p of room.people){p.skip=false;stopInput(p);p.ready=false}
}
function advance(r,now,inbox){
 if(r.reason||r.people.length<2)return;
 // If both clients go offline the room may receive no ticks until they
 // return. Don't choose the winner by array order or fabricate a lobby win.
 const waiting=r.public&&r.phase==='lobby';
 const expired=r.people.map(p=>now-freshAt(p)>(waiting?publicWait:30000));
 if(expired.some(Boolean)){
  closeRoom(r,"Disconnect",expired.every(Boolean)?2:expired[0]?1:0);
  return
 }
 if(!['intro','fight'].includes(r.phase))return;
 const lastShared=Math.min(...r.people.map(freshAt));
 if(now-lastShared>pauseGrace){
  if(!r.pause){
   // In an intro last is the *future* start time. Freeze the countdown
   // instead of treating an offline gap as elapsed preparation time.
   // A player may already have stopped sending while waiting in the
   // lobby. Never charge that earlier absence to the intro.
   r.pause=r.phase==='intro'?Math.min(r.start,Math.max(r.start-4800,lastShared+pauseGrace)):Math.min(now,Math.max(r.last,lastShared+1000/30));
   r.people.forEach(stopInput)
  }
  return
 }
 if(r.pause){r.last+=now-r.pause;r.start+=now-r.pause;r.pause=0}
 if(now<r.start)return;
 r.phase="fight";
 let steps=Math.min(60,Math.floor((now-r.last)*.03));
 for(let j=0;j<steps;j++){
  r.last+=1000/30;
  let inputs=r.people.map((p,i)=>{
   let u={...p.cmd,key:-1};
   if(r.last-p.seen>500){
     // Bridge a late channel only when a newer authenticated command
     // confirms the hold. Never extend movement or infer a new press.
     const msg=inbox?.[i];
     if(now-p.seen<=900&&p.cmd.held&&msg?.op==='input'&&msg.held&&
        Number.isSafeInteger(msg.seq)&&msg.seq>p.seq&&
        msg.matchId===r.matchId&&msg.roundNo===r.g.number)return {...idle(),aim:p.cmd.aim,held:true};
     stopInput(p);return idle()
   }
   while(p.pending.length&&p.pending[0].at<=r.last){
     let c=p.pending.shift();p.cmd={x:c.x,z:c.z,lift:c.lift,run:c.run,aim:c.aim,held:c.held,key:-1};u={...p.cmd,key:c.key};
     if(c.key===7&&Number.isFinite(c.dx)&&Number.isFinite(c.dz)){u.dx=c.dx;u.dz=c.dz}
     if(c.key>=0)break
   }
   return u
  });
  const between=r.g.rest;
  step(r.g,inputs);
  if(between&&!r.g.rest)r.people.forEach(stopInput);
  if(r.g.winner!==null){r.phase='over';break}
 }
}
function view(r,i,now){
 if(r.phase==='closed')return {error:'Opponent left the lobby. Join another room.',requeue:r.requeue===i&&now-freshAt(r.people[i])<=pauseGrace};
 // Filter visual cues without changing authoritative history.
 let game=r.g;
 if(game?.events.length&&game.t-game.events[0].t>18)
   game={...game,events:game.events.filter(e=>cueAlive(game.t,e))};
 return {best:r.best,code:r.code,me:i,matchId:r.matchId,cancelled:!!r.cancelled,phase:r.phase,reason:r.reason,remaining:Math.max(0,r.start-(r.pause||now))||0,paused:!!r.pause,people:r.people.map(p=>({name:p.name,kind:p.kind,ready:p.ready,waiting:now-freshAt(p)>pauseGrace})),game,ack:r.people[i].seq,action:r.people[i].action}
}
function readAction(a){
 if(!a||!Number.isInteger(a.key)||![0,1,2,3,5,7].includes(a.key)||!Number.isSafeInteger(a.action)||a.action<=0)return null;
 const item={key:a.key,action:a.action};
 if(a.key===7&&Number.isFinite(a.dx)&&Number.isFinite(a.dz)){
  item.dx=clip(a.dx);item.dz=clip(a.dz)
 }
 return item
}
// Each update repeats the short unacknowledged suffix. Merge in order, so
// coalescing frames cannot lose an attack. Only the simulation accepts casts.
function queueInput(r,j,msg,now){
 const p=r.people[j];
 if(msg.matchId&&msg.matchId!==r.matchId||msg.roundNo&&msg.roundNo!==r.g.number)return;
 if(msg.ping)p.ping=msg.ping;
 const delay=Math.max(0,Math.min(90,((r.people[1-j].ping||0)-(p.ping||0))/2));
 const command={x:msg.x,z:msg.z,lift:msg.lift,aim:msg.aim,held:msg.held,at:now+40+delay};
 const roomForInput=()=>{
  if(p.pending.length<8)return true;
  const disposable=p.pending.findIndex(a=>a.key<0);
  if(disposable<0)return false;
  p.pending.splice(disposable,1);return true
 };
 let added=false;
 for(const a of msg.actions??[msg]){
  const key=readAction(a);
  if(!key||key.action<=p.action||key.action-p.action>4096)continue;
  if(!roomForInput())break;
  p.pending.push({...command,...key});
  p.action=key.action;added=true
 }
 if(!added&&roomForInput())p.pending.push({...command,key:-1})
}
async function handle(db,m,ping,stream){
 await prepare(db);
 let now=Date.now(),code=String(m.code||'').toUpperCase(),queue=m.op==='find';
 if(queue||m.op==='create'){
 await db.prepare('DELETE FROM duels_v5 WHERE updated<?').bind(now-3600000).run();
 for(let attempt=0;attempt<4;attempt++){
   if(queue){let match=await db.prepare("SELECT code FROM duels_v5 WHERE "+available+" ORDER BY updated LIMIT 1").bind(+(m.best!==false),now-pauseGrace,now-pauseGrace).first();if(match){code=match.code;break}}
   code=session().replaceAll('-','').slice(0,8).toUpperCase();
   let p=seat(m,now),r={best:m.best!==false,code,public:queue,people:[p],phase:'lobby'};
   let ins=await db.prepare("INSERT OR IGNORE INTO duels_v5(code,rev,queue,updated,body) SELECT ?,1,?,?,? WHERE ?=0 OR NOT EXISTS(SELECT 1 FROM duels_v5 WHERE "+available+")").bind(code,+queue,now,JSON.stringify(r),+queue,+r.best,now-pauseGrace,now-pauseGrace).run();
   if(ins.meta.changes)return {...view(r,0,now),token:p.token}
 }
 }
 if(!/^[0-9A-F]{8}$/.test(code))return {error:'Enter an eight-character room code'};
 if(m.op!=='join'&&!queue){
  const tok=typeof m.token==='string'?m.token:'';
  if(!tok)return {error:"Session expired"};
  const actions=(Array.isArray(m.actions)?m.actions.slice(0,3):[m]).map(readAction).filter(Boolean);
  const packet=JSON.stringify({op:m.op,kind:m.kind,skip:m.skip===true,lift:clip(m.lift),x:clip(m.x),z:clip(m.z),
    aim:clip(m.aim),held:m.held===true,seq:m.seq,receipt:m.receipt,matchId:m.matchId,roundNo:m.roundNo,actions,ping});
  // Each authenticated seat owns a single inbox. Commit simulation snapshots
  // separately so that a faster writer can also consume its rival's commands.
  // A live socket can calculate the next step from the last *committed*
  // revision, then mail the newest command and CAS in one round trip.
  // Both seats use the inbox returned by the previous transaction. No
  // connection owns a room, and no uncommitted state is ever sent.
  const cached=stream?.row;
  if(stream)stream.row=null;
  // A new press or release must enter the inbox immediately. Waiting a
  // heartbeat to see it can put simultaneous heavy casts three ticks apart.
  const fast=m.op==='input'&&cached&&stream.token===tok&&stream.code===code&&
    stream.held===(m.held===true)&&!actions.some(a=>a.action>stream.action)&&
    now-cached.updated<900&&m.matchId===stream.match&&m.roundNo===stream.number;
  // In-flight HTTP writes can finish out of order. A stale packet must
  // never overwrite a newer control or terminal leave before CAS consumes it.
  const terminal=+(m.op==='leave'),incomingSeq=Number.isSafeInteger(m.seq)?m.seq:-1;
  let row=fast?cached:await db.prepare(`UPDATE duels_v5 SET
    box0=CASE WHEN json_extract(body,'$.people[0].token')=? AND
      (? OR (?>COALESCE(json_extract(box0,'$.seq'),-1) AND COALESCE(json_extract(box0,'$.op'),'')!='leave')) THEN ? ELSE box0 END,
    box1=CASE WHEN json_extract(body,'$.people[1].token')=? AND
      (? OR (?>COALESCE(json_extract(box1,'$.seq'),-1) AND COALESCE(json_extract(box1,'$.op'),'')!='leave')) THEN ? ELSE box1 END
    WHERE code=? AND (json_extract(body,'$.people[0].token')=? OR json_extract(body,'$.people[1].token')=?)
    RETURNING rev,body,updated,queue,box0,box1`).bind(tok,terminal,incomingSeq,packet,tok,terminal,incomingSeq,packet,code,tok,tok).first();
  if(!row)return {error:"Session expired"};
  for(let pass=0;pass<3;pass++){
   let r=JSON.parse(row.body),i=r.people.findIndex(p=>p.token===tok);
   if(i<0)return {error:'Session expired'};
   now=Math.max(Date.now(),row.updated);
   if(now-row.updated>3600000)return {error:"Room expired"};
   if(m.op==='leave'&&r.people.length===1){
     let d=await db.prepare('DELETE FROM duels_v5 WHERE code=? AND rev=?').bind(code,row.rev).run();
     if(d.meta.changes)return {left:true}
   }
   const inbox=r.people.map((_,j)=>JSON.parse(row['box'+j]||'null'));
   advance(r,now,inbox);
   for(let j=0;j<r.people.length;j++){
     const p=r.people[j],msg=inbox[j];
     if(!msg||msg.op!=='leave'&&(!Number.isSafeInteger(msg.seq)||msg.seq<=p.seq))continue;
     if(msg.op==='leave'){
       closeRoom(r,'Opponent left',1-j);continue
     }
     if(Number.isSafeInteger(msg.receipt)&&msg.receipt>(p.confirmed||0)&&msg.receipt<=p.seq){
       p.confirmed=msg.receipt;p.confirmedAt=now
     }
     p.seen=now;p.seq=msg.seq;
     if(r.phase==='intro'&&msg.skip){
       p.skip=true;
       const end=(r.pause||now)+350;
       if(r.people.every(v=>v.skip)&&r.start>end)r.start=r.last=end
     }
     if(r.phase==='lobby'&&(msg.op==='select'||msg.op==='ready')){
       // The client can choose and immediately ready within one network tick.
       if(msg.kind===0||msg.kind===1)p.kind=msg.kind;
       p.ready=msg.op==='ready'
     }
     if(msg.op==='ready'&&r.phase==='over'&&!r.reason)p.ready=true;
     if(r.phase==='fight'&&!r.pause&&!r.g.rest&&msg.op==='input')queueInput(r,j,msg,now)
   }
   // A returning peer's heartbeat becomes visible only after processing
   // the inbox. Resume on that response, never replaying paused inputs.
   if(r.pause&&r.people.every(p=>now-freshAt(p)<=pauseGrace))advance(r,now);
   if(!r.reason&&r.people.length===2&&r.people.every(t=>t.ready)&&(!r.public||r.people.every(p=>now-freshAt(p)<=pauseGrace)))begin(r,now);
   if(m.op==='input'){
     // Return the winning revision in the same database round trip, also
     // when the other socket just won. Its inbox remains available for the
     // next step. A conflict must not overwrite the winner or its timestamp.
     const sn=fast&&Number.isSafeInteger(m.seq)?m.seq:-1;
     const result=await db.prepare(`UPDATE duels_v5 SET
       box0=CASE WHEN ?=0 AND ?>COALESCE(json_extract(box0,'$.seq'),-1) AND COALESCE(json_extract(box0,'$.op'),'')!='leave' THEN ? ELSE box0 END,
       box1=CASE WHEN ?=1 AND ?>COALESCE(json_extract(box1,'$.seq'),-1) AND COALESCE(json_extract(box1,'$.op'),'')!='leave' THEN ? ELSE box1 END,
       body=CASE WHEN rev=? THEN ? ELSE body END,
       updated=CASE WHEN rev=? THEN ? ELSE updated END,
       rev=CASE WHEN rev=? THEN rev+1 ELSE rev END
       WHERE code=? AND (json_extract(body,'$.people[0].token')=? OR json_extract(body,'$.people[1].token')=?)
       RETURNING rev,body,updated,queue,box0,box1`).bind(i,sn,packet,i,sn,packet,row.rev,JSON.stringify(r),row.rev,now,row.rev,code,tok,tok).first();
     if(!result)return {error:'Room expired'};
     const current=JSON.parse(result.body);
     if(stream&&current.phase==='fight'&&!current.pause&&!current.g.rest)
       Object.assign(stream,{row:result,code,token:tok,match:current.matchId,number:current.g.number,held:m.held===true,action:current.people[i].action});
     return view(current,i,Date.now())
   }
   const done=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=? WHERE code=? AND rev=?').bind(JSON.stringify(r),now,code,row.rev).run();
   if(done.meta.changes)return view(r,i,now);
   row=await db.prepare('SELECT * FROM duels_v5 WHERE code=?').bind(code).first();
   if(!row)return {error:'Room expired'};
   const current=JSON.parse(row.body);
   if(current.people[i].seq>=m.seq||current.reason)return view(current,i,Date.now())
  }
  return {retry:true}
 }
 for(let attempt=0;attempt<6;attempt++){
  let row=await db.prepare('SELECT rev,body,updated,queue FROM duels_v5 WHERE code=?').bind(code).first();
  if(!row||Date.now()-row.updated>30000)return queue?{retry:true}:{error:'Room inactive. Ask the host for a new invite.'};
  let r=JSON.parse(row.body);
  if(r.people.length!==1||r.phase!=='lobby')return queue?{retry:true}:{error:'Room full or closed'};
  if(row.queue===1)r.public=true;
  if(queue&&(!r.public||Date.now()-freshAt(r.people[0])>pauseGrace))return {retry:true};
  let p=seat(m,Date.now());r.people.push(p);
  let result=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=?,queue=0 WHERE code=? AND rev=?').bind(JSON.stringify(r),Date.now(),code,row.rev).run();
  if(result.meta.changes)return {...view(r,1,Date.now()),token:p.token}
 }
 return {retry:true}
}
async function rpc(env,m,ping=0,stream){
 if(!m||typeof m!=='object')return {error:"Invalid request"};
 try{return await handle(env.DB,m,ping,stream)}catch(e){console.error(String(e));return {error:"Arena service unavailable"}}
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/arena'){
   if(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return new Response('Origin',{status:403});
   if(req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
    const [client,server]=Object.values(new WebSocketPair());server.accept();
    const stream={};
    let queued=null,busy=false,probe="",sent=0,ping=0;
    server.addEventListener('message',async e=>{
      if(typeof e.data!=='string'||e.data.length>1024)return;
      let msg;try{msg=JSON.parse(e.data)}catch{return}
      if(msg?.pong){if(probe&&msg.pong===probe){let elapsed=Math.max(1,Date.now()-sent);ping=ping?Math.min(elapsed,ping+2):Math.min(elapsed,600);probe=""}return}
      if(busy){
        // Coalesce movement while a database write is in progress. Preserve
        // control operations over periodic input; unacknowledged actions retry.
        if(!queued||queued.op==='input'||msg.op!=='input')queued=msg;
        return
      }
      busy=true;try{do{let reply=await rpc(env,msg,ping,stream);reply.echo=msg.seq;if(Date.now()-sent>2500){probe=session();sent=Date.now();reply.probe=probe}server.send(JSON.stringify(reply));msg=queued;queued=null}while(msg&&server.readyState===1)}catch{server.close()}finally{busy=false}
    });
    return new Response(null,{status:101,webSocket:client})
   }
   if(req.method==='POST'){
    const data=await req.text();if(data.length>1024)return new Response('Oversize',{status:413});
    try{return Response.json(await rpc(env,JSON.parse(data)),{headers:{'Cache-Control':'no-store'}})}catch{return new Response('Invalid',{status:400})}
   }
 }
 if(u.pathname==='/')return new Response(HTML,{headers:{'content-type':'text/html;charset=UTF-8','cache-control':'no-store','referrer-policy':'no-referrer'}});
 return new Response('Not found',{status:404})
}}
