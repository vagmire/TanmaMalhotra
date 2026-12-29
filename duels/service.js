const session=()=>crypto.randomUUID(),idle=()=>({x:0,z:0,key:-1,held:false});
// Allow jitter and a few missed heartbeats, but stop before a sustained
// attack alone can drain a full health bar from an unattended player.
const pauseGrace=1800;
let initialized;
async function prepare(db){
 if(!initialized)initialized=db.prepare("CREATE TABLE IF NOT EXISTS duels_v5 (code TEXT PRIMARY KEY,rev INTEGER,queue INTEGER,updated INTEGER,body TEXT,box0 TEXT,box1 TEXT)").run().catch(e=>{initialized=null;throw e});
 await initialized
}
function seat(m,now){return {name:String(m.name||"Pilot").trim().slice(0,16)||"Pilot",kind:+(m.kind===1),ready:false,token:session(),seen:now,seq:0,action:0,cmd:idle(),pending:[]}}
function stopInput(p){p.pending=[];p.cmd=idle()}
function closeRoom(r,reason,winner){
 if(r.reason)return;
 if(!r.g)r.phase="closed";
 else {
   if(r.phase!=="over")r.g.winner=winner;
   r.phase="over"
 }
 r.pause=0;r.reason=reason;
 for(const p of r.people){p.ready=false;stopInput(p)}
}
function begin(room,now){
 room.phase="intro";room.g=duel(room.people.map(p=>p.kind),room.best,now%3);room.start=now+4800;room.last=room.start;
 for(let p of room.people){p.skip=false;stopInput(p);p.ready=false}
}
function advance(r,now){
 if(r.reason||r.people.length<2)return;
 // If both clients go offline the room may receive no ticks until they
 // return. Don't choose the winner by array order or fabricate a lobby win.
 const expired=r.people.map(p=>now-p.seen>30000);
 if(expired.some(Boolean)){
  closeRoom(r,"Disconnect",expired.every(Boolean)?2:expired[0]?1:0);
  return
 }
 if(!['intro','fight'].includes(r.phase))return;
 const lastShared=Math.min(...r.people.map(p=>p.seen));
 if(now-lastShared>pauseGrace){
  if(!r.pause){
   // In an intro last is the *future* start time. Freeze the countdown
   // instead of treating an offline gap as elapsed preparation time.
   // A player may already have stopped sending while waiting in the
   // lobby. Never charge that earlier absence to the intro.
   r.pause=r.phase==='intro'?Math.max(r.start-4800,lastShared+pauseGrace):Math.min(now,Math.max(r.last,lastShared+1000/30));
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
  let inputs=r.people.map(p=>{
   let u={...p.cmd,key:-1};
   if(r.last-p.seen>500){stopInput(p);return idle()}
   while(p.pending.length&&p.pending[0].at<=r.last){
     let c=p.pending.shift();p.cmd={x:c.x,z:c.z,lift:c.lift,run:c.run,aim:c.aim,held:c.held,key:-1};u={...p.cmd,key:c.key};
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
 if(r.phase==='closed')return {error:'Opponent left the lobby. Join another room.'};
 // The renderer deliberately ignores effects more than 18 ticks old.
 // Keep recent IDs for duplicate suppression, without retransmitting the
 // full event archive on every frame, or modifying authoritative history.
 let game=r.g;
 if(game?.events.length&&game.t-game.events[0].t>18)
   game={...game,events:game.events.filter(e=>game.t-e.t<=18)};
 return {best:r.best,code:r.code,me:i,phase:r.phase,reason:r.reason,remaining:Math.max(0,r.start-(r.pause||now))||0,paused:!!r.pause,people:r.people.map(p=>({name:p.name,kind:p.kind,ready:p.ready})),game,ack:r.people[i].seq,action:r.people[i].action}
}
async function handle(db,m,ping){
 await prepare(db);
 let now=Date.now(),code=String(m.code||'').toUpperCase(),queue=m.op==='find';
 if(queue||m.op==='create'){
 await db.prepare('DELETE FROM duels_v5 WHERE updated<?').bind(now-3600000).run();
 for(let attempt=0;attempt<4;attempt++){
   if(queue){let match=await db.prepare("SELECT code FROM duels_v5 WHERE queue=1 AND json_extract(body,'$.best')=? AND updated>? ORDER BY updated LIMIT 1").bind(+(m.best!==false),now-15000).first();if(match){code=match.code;break}}
   code=session().replaceAll('-','').slice(0,8).toUpperCase();
   let p=seat(m,now),r={best:m.best!==false,code,people:[p],phase:'lobby'};
   let ins=await db.prepare("INSERT OR IGNORE INTO duels_v5(code,rev,queue,updated,body) SELECT ?,1,?,?,? WHERE ?=0 OR NOT EXISTS(SELECT 1 FROM duels_v5 WHERE queue=1 AND json_extract(body,'$.best')=? AND updated>?)").bind(code,+queue,now,JSON.stringify(r),+queue,+r.best,now-15000).run();
   if(ins.meta.changes)return {...view(r,0,now),token:p.token}
 }
 }
 if(!/^[0-9A-F]{8}$/.test(code))return {error:'Enter an eight-character room code'};
 if(m.op!=='join'&&!queue){
  const tok=typeof m.token==='string'?m.token:'';
  if(!tok)return {error:"Session expired"};
  const packet=JSON.stringify({op:m.op,key:m.key,kind:m.kind,skip:m.skip===true,lift:clip(m.lift),x:clip(m.x),z:clip(m.z),run:m.run===true,aim:clip(m.aim),held:m.held===true,seq:m.seq,action:m.action,ping});
  // Each authenticated seat owns a single inbox. Commit simulation snapshots
  // separately so that a faster writer can also consume its rival's commands.
  let row=await db.prepare(`UPDATE duels_v5 SET
    box0=CASE WHEN json_extract(body,'$.people[0].token')=? THEN ? ELSE box0 END,
    box1=CASE WHEN json_extract(body,'$.people[1].token')=? THEN ? ELSE box1 END
    WHERE code=? AND (json_extract(body,'$.people[0].token')=? OR json_extract(body,'$.people[1].token')=?)
    RETURNING rev,body,updated,queue,box0,box1`).bind(tok,packet,tok,packet,code,tok,tok).first();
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
   advance(r,now);
   for(let j=0;j<r.people.length;j++){
     const p=r.people[j],msg=JSON.parse(row['box'+j]||'null');
     if(!msg||msg.op!=='leave'&&(!Number.isSafeInteger(msg.seq)||msg.seq<=p.seq))continue;
     if(msg.op==='leave'){
       closeRoom(r,'Opponent left',1-j);continue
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
     if(r.phase==='fight'&&!r.pause&&msg.op==='input'){
       let key=-1;
       if(Number.isInteger(msg.key)&&[0,1,2,3,5,7].includes(msg.key)&&Number.isSafeInteger(msg.action)&&msg.action>p.action){key=msg.key;p.action=msg.action}
       if(msg.ping)p.ping=msg.ping;
       const delay=Math.max(0,Math.min(90,((r.people[1-j].ping||0)-(p.ping||0))/2));
       if(p.pending.length>=8){
        const disposable=p.pending.findIndex(a=>a.key<0);
        if(disposable>=0)p.pending.splice(disposable,1);
        else if(key>=0){p.action=msg.action-1;continue}
       }
       if(p.pending.length<8)p.pending.push({x:msg.x,z:msg.z,lift:msg.lift,run:msg.run,aim:msg.aim,held:msg.held,key,at:now+40+delay})
     }
   }
   // A returning peer's heartbeat becomes visible only after processing
   // the inbox. Resume on that response, never replaying paused inputs.
   if(r.pause&&r.people.every(p=>now-p.seen<=pauseGrace))advance(r,now);
   if(!r.reason&&r.people.length===2&&r.people.every(t=>t.ready))begin(r,now);
   const done=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=? WHERE code=? AND rev=?').bind(JSON.stringify(r),now,code,row.rev).run();
   if(done.meta.changes)return view(r,i,now);
   row=await db.prepare('SELECT * FROM duels_v5 WHERE code=?').bind(code).first();
   if(!row)return {error:'Room expired'};
   const current=JSON.parse(row.body);
   if(m.op==='input'||current.people[i].seq>=m.seq||current.reason)return view(current,i,Date.now())
  }
  return {retry:true}
 }
 for(let attempt=0;attempt<6;attempt++){
  let row=await db.prepare('SELECT rev,body,updated FROM duels_v5 WHERE code=?').bind(code).first();
  if(!row||Date.now()-row.updated>30000)return queue?{retry:true}:{error:'Room inactive. Ask the host for a new invite.'};
  let r=JSON.parse(row.body);
  if(r.people.length!==1||r.phase!=='lobby')return queue?{retry:true}:{error:'Room full or closed'};
  let p=seat(m,Date.now());r.people.push(p);
  let result=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=?,queue=0 WHERE code=? AND rev=?').bind(JSON.stringify(r),Date.now(),code,row.rev).run();
  if(result.meta.changes)return {...view(r,1,Date.now()),token:p.token}
 }
 return {retry:true}
}
async function rpc(env,m,ping=0){
 if(!m||typeof m!=='object')return {error:"Invalid request"};
 try{return await handle(env.DB,m,ping)}catch(e){console.error(String(e));return {error:"Arena service unavailable"}}
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/arena'){
   if(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return new Response('Origin',{status:403});
   if(req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
    const [client,server]=Object.values(new WebSocketPair());server.accept();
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
      busy=true;try{do{let reply=await rpc(env,msg,ping);reply.echo=msg.seq;if(Date.now()-sent>2500){probe=session();sent=Date.now();reply.probe=probe}server.send(JSON.stringify(reply));msg=queued;queued=null}while(msg&&server.readyState===1)}catch{server.close()}finally{busy=false}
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
