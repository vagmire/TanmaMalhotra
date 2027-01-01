const session=()=>crypto.randomUUID(),idle=()=>({x:0,z:0,key:-1,held:false});
// Allow jitter and a few missed heartbeats, but stop before a sustained
// attack alone can drain a full health bar from an unattended player.
const pauseGrace=1800,publicWait=6000,readyWindow=30000;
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
const validKind=(k,limit)=>Number.isInteger(k)&&k>=0&&k<limit;
function seat(m,now){return {name:String(m.name||"Pilot").trim().slice(0,16)||"Pilot",kind:validKind(m.kind,4)?m.kind:0,ready:false,token:session(),seen:now,...(m.receipts===true?{confirmedAt:now,confirmed:0}:{}),seq:0,action:0,cmd:idle(),pending:[]}}
function stopInput(p){p.pending=[];p.cmd={...idle(),beamStale:true}}
// KOs, time decisions and forfeits share one scoring transition. An exit
// after the result can close the room, but must not award a second win.
function finishMatch(r,winner){
 if(r.phase==='over')return;
 r.g.winner=winner;r.phase='over';
 if((winner===0||winner===1)&&r.series)r.series[winner]++
}
function closeRoom(r,reason,winner){
 if(r.reason)return;
 if(!r.g){r.phase="closed";if(r.public)r.requeue=winner}
 else {
   if(r.phase==='intro'||r.phase==='fight'&&!r.g.t){
     r.cancelled=true;winner=2
   }
   finishMatch(r,winner)
 }
 r.pause=0;r.reason=reason;
 for(const p of r.people){p.ready=false;stopInput(p)}
}
function begin(room,now){
 room.series??=[0,0];
 room.matchNo=(room.matchNo||0)+1;
 room.deadline=0;
 for(const p of room.people){p.kind=p.nextKind??p.kind;delete p.nextKind}
 // This separate private pairing key can only find a fresh room. It is
 // never a credential for either seat or for viewing a running match.
 if(!room.public)room.rival??=session();
 room.phase='intro';room.matchId=session();room.g=duel(room.people.map(p=>p.kind),room.best,now%3,room.arena);room.start=now+4800;room.last=room.start;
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
 if(waiting&&r.deadline&&now>=r.deadline){
   const ready=r.people.findIndex(p=>p.ready);
   closeRoom(r,'Ready check expired',ready<0?2:ready);return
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
     // A late heartbeat must not cancel a confirmed hold while the other
     // socket advances the room. Motion and taps still expire at 500 ms.
     // A matching continued hold can bridge one late inbox delivery.
     const msg=inbox?.[i];
     const fresh=msg?.op==='input'&&Number.isSafeInteger(msg.seq)&&msg.seq>p.seq&&
       msg.matchId===r.matchId&&msg.roundNo===r.g.number;
     const leased=p.confirmed>0&&r.last-freshAt(p)<=1250;
     const off=fresh&&!msg.held&&r.last>=(msg.released??msg.arrived)+40;
     if(p.cmd.held&&!off&&(leased||fresh&&msg.held&&now-p.seen<=(p.confirmed>0?1600:900)))return {...idle(),aim:p.cmd.aim,held:true};
     stopInput(p);return p.cmd
   }
   while(p.pending.length&&p.pending[0].at<=r.last){
     let c=p.pending.shift();
     // A lift and a fresh press can both land in one simulation tick.
     // Only a real lift may re-arm the trigger. It never changes cooldown.
     if(c.lifted||!c.held&&!c.beamStale&&c.key!==0)r.g.players[i].beamRelease=false;
     p.cmd={x:c.x,z:c.z,lift:c.lift,run:c.run,aim:c.aim,held:c.held,beamStale:c.beamStale,key:-1};u={...p.cmd,key:c.key};
     if(c.key===7&&Number.isFinite(c.dx)&&Number.isFinite(c.dz)){u.dx=c.dx;u.dz=c.dz}
     if(c.key>=0)break
   }
   return u
  });
  const between=r.g.rest;
  step(r.g,inputs);
  if(between&&!r.g.rest)r.people.forEach(stopInput);
  if(r.g.winner!==null){finishMatch(r,r.g.winner);break}
 }
}
function view(r,i,now){
 if(r.phase==='closed')return {error:r.reason==='Ready check expired'?'Ready check expired. Search again when ready.':'Opponent left the lobby. Join another room.',requeue:r.requeue===i&&now-freshAt(r.people[i])<=pauseGrace};
 // Filter visual cues without changing authoritative history.
 let game=r.g;
 if(game?.events.length&&game.t-game.events[0].t>18)
   game={...game,events:game.events.filter(e=>cueAlive(game.t,e))};
 // A button press is acknowledged when it enters the queue, sometimes
 // before the first eligible tick. Bridge this gap on the owner's
 // screen only. No jet, hit, charge or energy is granted before step().
 const p=game?.players[i],queue=r.people[i].pending;
 const queuedJet=r.phase==='fight'&&!r.pause&&!game.rest&&!p.jet&&!p.beamRelease&&
   !p.cd[0]&&p.beamHeat<beamLimit&&!p.wind&&!p.dash&&!p.lock&&p.energy>=costs[0]&&
   queue.at(-1)?.held&&queue.some(c=>c.held&&c.key===0);
 return {roster:r.roster??2,queuedJet:queuedJet||undefined,public:!!r.public,paired:!!r.paired,rival:r.rival,series:r.series,matchNo:r.matchNo,
   watchKey:i===0?r.watchKey:undefined,readyMs:r.deadline?Math.max(0,r.deadline-now):0,
   reconnectMs:r.pause?Math.max(0,30000-now+Math.min(...r.people.map(freshAt))):0,
   arena:r.arena||0,best:r.best,code:r.code,me:i,matchId:r.matchId,cancelled:!!r.cancelled,phase:r.phase,reason:r.reason,remaining:Math.max(0,r.start-(r.pause||now))||0,paused:!!r.pause,people:r.people.map(p=>({name:p.name,kind:p.kind,nextKind:p.nextKind,ready:p.ready,waiting:now-freshAt(p)>pauseGrace})),game,ack:r.people[i].seq,action:r.people[i].action}
}
function readAction(a){
 if(!a||!Number.isInteger(a.key)||![0,1,2,3,5,7].includes(a.key)||!Number.isSafeInteger(a.action)||a.action<=0)return null;
 const item={key:a.key,action:a.action};
 if(a.key===7&&Number.isFinite(a.dx)&&Number.isFinite(a.dz)){
  item.dx=clip(a.dx);item.dz=clip(a.dz)
 }
 return item
}
// Timestamp at Worker ingress, even while a previous write is in flight.
// Only remember the three repeats in this socket's latest input. Never
// trust caller clocks or backdate a second tap to the first tap in a combo.
function stampInput(m,stream){
 const arrived=Date.now();
 const previous=stream?.arrival;
 const valid=previous&&previous.token===m.token&&previous.code===m.code&&
   previous.matchId===m.matchId&&previous.roundNo===m.roundNo;
 const actions=(Array.isArray(m.actions)?m.actions.slice(0,3):[m]).map(readAction).filter(Boolean);
 for(const a of actions){
   const old=valid&&previous.actions.find(b=>a.action===b.action&&a.key===b.key);
   a.arrived=old?old.arrived:arrived
 }
 // When several packets are coalesced during a database write, retain
 // the first release time. Never accept a timestamp from a client.
 const held=m.held===true;
 const stale=!held&&(m.physicalHold===true||m.held!==false);
 // Track the last explicit release even if a newer press replaces it
 // in the busy socket's single mailbox. Never accept a client sequence
 // as a lift without observing its physical release in this stream.
 const liftSeq=m.op==='input'&&!held&&!stale?m.seq:valid?previous.liftSeq:undefined;
 const released=valid&&m.op==='input'&&!held&&!stale&&m.seq>previous.seq?
   (previous.held?arrived:previous.released):undefined;
 if(stream)stream.arrival={token:m.token,code:m.code,matchId:m.matchId,roundNo:m.roundNo,actions,seq:m.seq,held,released,liftSeq};
 return {arrived,actions,released,liftSeq,beamStale:stale||undefined}
}
// Each update repeats the short unacknowledged suffix. Merge in order, so
// coalescing frames cannot lose an attack. Only the simulation accepts casts.
function queueInput(r,j,msg,now){
 const p=r.people[j];
 if(msg.matchId&&msg.matchId!==r.matchId||msg.roundNo&&msg.roundNo!==r.g.number)return;
 if(msg.ping)p.ping=msg.ping;
 const delay=Math.max(0,Math.min(90,((r.people[1-j].ping||0)-(p.ping||0))/2));
 // Only unsimulated ticks are eligible. Bound clock skew and late delivery.
 const at=t=>Math.max(r.last+.01,(Number.isFinite(t)?Math.max(now-350,Math.min(now,t)):now)+40+delay);
 const command={x:msg.x,z:msg.z,lift:msg.lift,aim:msg.aim,held:msg.held,at:at(msg.arrived)};
 if(msg.beamStale)command.beamStale=true;
 if(command.held&&msg.liftSeq>p.seq&&msg.liftSeq<msg.seq)command.lifted=true;
 const roomForInput=()=>{
  if(p.pending.length<8)return true;
  const disposable=p.pending.findIndex(a=>a.key<0);
  if(disposable<0)return false;
  p.pending.splice(disposable,1);return true
 };
 // Apply the release to unsimulated ticks without also backdating the
 // latest movement or a different attack. The newer command follows it.
 const prior=p.pending.at(-1)||p.cmd;
 if(prior.held&&!msg.held&&Number.isFinite(msg.released)&&msg.released<msg.arrived&&p.pending.length<7)
   p.pending.push({...prior,key:-1,held:false,at:at(msg.released)});
 let added=false;
 for(const a of msg.actions??[msg]){
  const key=readAction(a);
  if(!key||key.action<=p.action||key.action-p.action>4096)continue;
  if(!roomForInput())break;
  p.pending.push({...command,...key,at:at(a.arrived)});
  p.action=key.action;added=true
 }
 if(!added&&roomForInput())p.pending.push({...command,key:-1})
}
function packCommand(m,ping,{arrived,actions,released,liftSeq,beamStale}){
  return JSON.stringify({arrived,released,liftSeq,beamStale,op:m.op,kind:m.kind,skip:m.skip===true,lift:clip(m.lift),x:clip(m.x),z:clip(m.z),
    aim:clip(m.aim),held:m.held===true,seq:m.seq,receipt:m.receipt,matchId:m.matchId,roundNo:m.roundNo,actions,ping});
}
function mailCommand(db,m,code,tok,packet,invalidate=false){
  const terminal=+(m.op==='leave'),incomingSeq=Number.isSafeInteger(m.seq)?m.seq:-1;
  // A cached rival can otherwise commit past this edge using an outdated
  // inbox. Force its CAS to fetch the new revision instead of advancing
  // without the competing input. Never invalidate a stalled room indefinitely
  // under repeated taps. Ordinary movement retains the fast path.
  return db.prepare(`UPDATE duels_v5 SET
    ${invalidate?'rev=rev+(updated>=?),':''}
    box0=CASE WHEN json_extract(body,'$.people[0].token')=? AND
      (? OR (?>COALESCE(json_extract(box0,'$.seq'),-1) AND COALESCE(json_extract(box0,'$.op'),'')!='leave')) THEN ? ELSE box0 END,
    box1=CASE WHEN json_extract(body,'$.people[1].token')=? AND
      (? OR (?>COALESCE(json_extract(box1,'$.seq'),-1) AND COALESCE(json_extract(box1,'$.op'),'')!='leave')) THEN ? ELSE box1 END
    WHERE code=? AND (json_extract(body,'$.people[0].token')=? OR json_extract(body,'$.people[1].token')=?)
    RETURNING rev,body,updated,queue,box0,box1`).bind(...(invalidate?[Date.now()-500]:[]),tok,terminal,incomingSeq,packet,tok,terminal,incomingSeq,packet,code,tok,tok).first();
}
// A transition between stopped and moving must not be one packet late
// just because the opponent won the last database revision. Ordinary
// stick updates stay on the one-statement path.
function moving(m){return Math.hypot(clip(m.x),clip(m.z),clip(m.lift))>.12}
// Do not leave attacks, dodges or lifts behind a pending database round trip.
// Only deposit a validated input. The normal room loop is the sole writer
// of simulation state and replies, so snapshots stay ordered.
function mailEdge(db,stream,queued,busy,m,stamp,ping){
 if(m.op!=='input'||typeof m.held!=='boolean'||!Number.isSafeInteger(m.seq)||
   !stream.token||m.token!==stream.token||m.code!==stream.code||
   m.matchId!==stream.match||m.roundNo!==stream.number)return;
 // A retry repeats the still-unacknowledged suffix. Compare with the last
 // *sent* command, not just the last acknowledgement, so one tap costs at
 // most one early write. Bound tap traffic separately from hold edges.
 const pending=queued?.stamp.early;
 const prior=pending||busy;
 if(m.seq<=prior.seq)return;
 const edge=m.held!==prior.held&&stamp.arrived-(stream.edgeAt??-Infinity)>=160;
 const drive=!pending&&moving(m)!==prior.moving&&stamp.arrived-(stream.driveAt??-Infinity)>=180;
 const tap=stamp.arrived-(stream.tapAt??-Infinity)>=160&&stamp.actions.some(a=>
   a.action>stream.action&&a.action-stream.action<=4096&&
   !prior.actions.some(b=>b.action===a.action));
 if(!edge&&!tap&&!drive){
   if(pending&&m.held===pending.held)stamp.early=pending;
   return
 }
 if(edge)stream.edgeAt=stamp.arrived;
 if(tap)stream.tapAt=stamp.arrived;
 if(drive)stream.driveAt=stamp.arrived;
 stamp.early={seq:m.seq,held:m.held,actions:stamp.actions,moving:moving(m),
   reply:mailCommand(db,m,stream.code,stream.token,packCommand(m,ping,stamp),true).catch(()=>null)}
}
function msgStable(m,r,i){
 return r.phase==='fight'&&!r.g.rest&&m.matchId===r.matchId&&
   m.roundNo===r.g.number&&m.seq>=r.people[i].seq&&typeof m.held==='boolean'
}
// Queue a bounded continuation only on a slow socket. Changed controls
// continue to use the urgent mailbox. Never allow a waiting movement
// packet to jump ahead of a press, release, disconnect or room operation.
function followUp(db,previous,m,stamp,ping){
 const p=previous.offer,c=p?.next;
 if(!c||stamp.arrived-p.at<45||m.op!=='input'||!Number.isSafeInteger(m.seq)||
   m.seq<=p.seq||m.code!==c.code||m.token!==c.token||m.matchId!==c.match||
   m.roundNo!==c.number||m.held!==c.held||moving(m)!==c.moving||
   stamp.actions.some(a=>a.action>c.action))return;
 c.parent={tag:p.tag,packet:p.packet};
 return {context:c,msg:m,reply:rpc({DB:db},m,ping,c,stamp)}
}
async function handle(db,m,ping,stream,stamp){
 await prepare(db);
 let now=Date.now(),code=String(m.code||'').toUpperCase(),queue=m.op==='find';
 const paired=m.op==='rival',roster=m.roster===4||m.kind===2||m.kind===3?4:2;
 if(paired&&(typeof m.rival!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(m.rival)))return {error:'Saved rival unavailable'};
 if(paired||queue||m.op==='create'){
 // An older renderer has only two rigs. Never match an old tab to a
 // four-fighter lobby, including a saved-rival automatic rematch.
 const listing=(paired?"queue=2 AND json_extract(body,'$.rival')=? AND updated>? AND json_extract(body,'$.people[0].seen')>?":available)+" AND COALESCE(json_extract(body,'$.roster'),2)=?";
 const filter=paired?[m.rival,now-30000,now-30000]:[+(m.best!==false),now-pauseGrace,now-pauseGrace];
 filter.push(roster);
 await db.prepare('DELETE FROM duels_v5 WHERE updated<?').bind(now-3600000).run();
 for(let attempt=0;attempt<4;attempt++){
   if(queue||paired){let match=await db.prepare("SELECT code FROM duels_v5 WHERE "+listing+" ORDER BY updated LIMIT 1").bind(...filter).first();if(match){code=match.code;break}}
   code=session().replaceAll('-','').slice(0,8).toUpperCase();
   let p=seat(m,now),r={roster,arena:m.arena===1?1:0,best:m.best!==false,code,public:queue,paired,rival:paired?m.rival:undefined,people:[p],phase:'lobby'};
   let ins=await db.prepare("INSERT OR IGNORE INTO duels_v5(code,rev,queue,updated,body) SELECT ?,1,?,?,? WHERE ?=0 OR NOT EXISTS(SELECT 1 FROM duels_v5 WHERE "+listing+")").bind(code,paired?2:+queue,now,JSON.stringify(r),+(queue||paired),...filter).run();
   if(ins.meta.changes)return {...view(r,0,now),token:p.token}
 }
 }
 if(!/^[0-9A-F]{8}$/.test(code))return {error:'Enter an eight-character room code'};
 if(m.op!=='join'&&!queue&&!paired){
  const tok=typeof m.token==='string'?m.token:'';
  if(!tok)return {error:"Session expired"};
  const {arrived,actions,released}=stamp;
  const packet=packCommand(m,ping,stamp);
  // Each authenticated seat owns a single inbox. Commit simulation snapshots
  // separately so that a faster writer can also consume its rival's commands.
  // Normally a socket computes from its last committed revision. A slow
  // socket can also stage a continuation, conditional on that exact parent.
  // No connection owns a room. Only the SQL readback is sent to clients.
  const cached=stream?.row;
  if(stream)stream.row=null;
  // A new press or release must enter the inbox immediately. Waiting a
  // heartbeat to see it can put simultaneous heavy casts three ticks apart.
  const drive=m.op==='input'&&cached&&stream.moving!==moving(m)&&
    stamp.arrived-(stream.driveAt??-Infinity)>=180;
  if(drive)stream.driveAt=stamp.arrived;
  const fast=m.op==='input'&&cached&&!drive&&stream.token===tok&&stream.code===code&&
    stream.held===(m.held===true)&&!actions.some(a=>a.action>stream.action)&&
    now-cached.updated<900&&m.matchId===stream.match&&m.roundNo===stream.number;
  // In-flight HTTP writes can finish out of order. A stale packet must
  // never overwrite a newer control or terminal leave before CAS consumes it.
  // An input edge can already be in the mailbox when the previous
  // simulation write returns. Reuse its revision and mail any newer
  // movement alongside the usual compare-and-swap.
  const delivered=stamp.early?await stamp.early.reply:null;
  const early=delivered&&(delivered.rev>=cached?.rev||!cached);
  // The rival may already have a continuation in flight on a different
  // Worker. A fresh press on an idle socket must invalidate stale cached
  // branches just like mailEdge does for a busy one.
  const urgent=stream?.pipeline&&!early&&!fast&&cached&&m.op==='input'&&
    stream.token===tok&&stream.code===code&&stream.match===m.matchId&&
    stream.number===m.roundNo&&stamp.arrived-(stream.urgentAt??-Infinity)>=160&&
    (drive||stream.held!==(m.held===true)||actions.some(a=>a.action>stream.action));
  if(urgent)stream.urgentAt=stamp.arrived;
  let row=early?delivered:fast?cached:await mailCommand(db,m,code,tok,packet,urgent);
  if(!row)return {error:"Session expired"};
  for(let pass=0;pass<3;pass++){
   let r=JSON.parse(row.body),i=r.people.findIndex(p=>p.token===tok);
   if(i<0)return {error:'Session expired'};
   // Database latency must not let the first writer simulate through the other input.
   const wall=Date.now();
   now=Math.max(row.updated,m.op==="input"?Math.max(wall-350,Math.min(wall,stamp.arrived)):wall);
   if(now-row.updated>3600000)return {error:"Room expired"};
   if(m.op==='leave'&&r.people.length===1){
     let d=await db.prepare('DELETE FROM duels_v5 WHERE code=? AND rev=?').bind(code,row.rev).run();
     if(d.meta.changes)return {left:true}
   }
   const inbox=r.people.map((_,j)=>JSON.parse(row['box'+j]||'null'));
   // Save the host's invite when a private guest leaves before combat.
   // Clear the old mailbox and invalidate its token in one revision.
   if(!r.public&&r.phase==='lobby'&&r.people.length===2&&now-freshAt(r.people[0])<30000&&
      inbox[0]?.op!=='leave'&&(inbox[1]?.op==='leave'||now-freshAt(r.people[1])>30000)){
     r.people.pop();r.people[0].ready=false;
     if(!r.paired)delete r.rival;
     const cleared=await db.prepare("UPDATE duels_v5 SET rev=rev+1,queue=?,body=?,box1=NULL WHERE code=? AND rev=?")
      .bind(r.paired?2:0,JSON.stringify(r),code,row.rev).run();
     if(cleared.meta.changes)return i===0?view(r,0,now):{error:'Left private room'};
     row=await db.prepare('SELECT * FROM duels_v5 WHERE code=?').bind(code).first();
     if(!row)return {error:'Session expired'};
     continue
   }
   // Both inboxes can contain commands received before this revision.
   // Schedule them before catching up the simulation. A losing writer
   // must not pay a full round trip simply for losing a database race.
   const queued=[];
   if(r.phase==='fight'&&!r.pause&&!r.g.rest&&r.people.every(p=>now-freshAt(p)<=pauseGrace)){
     for(let j=0;j<r.people.length;j++){
       const p=r.people[j],msg=inbox[j];
       if(msg?.op==='input'&&Number.isSafeInteger(msg.seq)&&msg.seq>p.seq&&
         msg.matchId===r.matchId&&msg.roundNo===r.g.number&&Number.isFinite(msg.arrived)&&now-p.seen<=500){
         queueInput(r,j,msg,now);queued[j]=true
       }
     }
   }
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
       if(validKind(msg.kind,r.roster??2))p.kind=msg.kind;
       p.ready=msg.op==='ready'
     }
     if(!r.public&&j===0&&r.phase==='lobby'&&msg.op==='enableView')r.watchKey??=session();
     if(j===0&&msg.op==='disableView')delete r.watchKey;
     if((msg.op==='ready'||msg.op==='select')&&r.phase==='over'&&!r.reason&&(!msg.matchId||msg.matchId===r.matchId)){
       if(validKind(msg.kind,r.roster??2))p.nextKind=msg.kind;
       p.ready=msg.op==='ready'
     }
     if(!queued[j]&&r.phase==='fight'&&!r.pause&&!r.g.rest&&msg.op==='input')queueInput(r,j,msg,now)
   }
   // A returning peer's heartbeat becomes visible only after processing
   // the inbox. Resume on that response, never replaying paused inputs.
   if(r.pause&&r.people.every(p=>now-freshAt(p)<=pauseGrace))advance(r,now);
   if(r.public&&r.phase==='lobby'&&r.people.length===2){
     if(r.people.some(p=>p.ready))r.deadline??=now+readyWindow;
     else delete r.deadline
   }
   if(!r.reason&&r.people.length===2&&r.people.every(t=>t.ready)&&(!r.public||r.people.every(p=>now-freshAt(p)<=pauseGrace)))begin(r,now);
   if(m.op==='input'){
     // Return the winning revision in the same database round trip, also
     // when the other socket just won. Its inbox remains available for the
     // next step. A conflict must not overwrite the winner or its timestamp.
     const sn=(early||fast)&&Number.isSafeInteger(m.seq)?m.seq:-1;
     // A live WebSocket may prepare at most two dependent steady updates
     // while this SQL response travels back. They may commit ONLY if this
     // exact parent and its authenticated inbox were actually written.
     // A revision number alone cannot tell which socket won a race.
     const parent=stream?.parent;
     const guard=parent?` AND json_extract(body,'$.commitTag')=? AND box${i}=?
       AND COALESCE(json_extract(box${1-i},'$.op'),'input')='input'`:'';
     const check=parent?[row.rev,parent.tag,parent.packet]:[row.rev];
     const offer=stream?.pipeline&&sn>=0&&msgStable(m,r,i)&&!r.pause&&
       (stream.depth||0)<2&&r.people.every(p=>now-freshAt(p)<500);
     if(offer)r.commitTag=session();
     const body=JSON.stringify(r);
     if(offer)stream.offer={
       at:Date.now(),packet,tag:r.commitTag,seq:sn,
       next:{pipeline:true,depth:(stream.depth||0)+1,
        row:{...row,body,updated:now,rev:row.rev+1,['box'+i]:packet},
        code,moving:moving(m),token:tok,match:r.matchId,number:r.g.number,
        held:m.held===true,action:r.people[i].action}
     };
     const result=await db.prepare(`UPDATE duels_v5 SET
       box0=CASE WHEN ?=0 AND ?>COALESCE(json_extract(box0,'$.seq'),-1) AND COALESCE(json_extract(box0,'$.op'),'')!='leave' THEN ? ELSE box0 END,
       box1=CASE WHEN ?=1 AND ?>COALESCE(json_extract(box1,'$.seq'),-1) AND COALESCE(json_extract(box1,'$.op'),'')!='leave' THEN ? ELSE box1 END,
       body=CASE WHEN rev=?${guard} THEN ? ELSE body END,
       updated=CASE WHEN rev=?${guard} THEN ? ELSE updated END,
       rev=CASE WHEN rev=?${guard} THEN rev+1 ELSE rev END
       WHERE code=? AND (json_extract(body,'$.people[0].token')=? OR json_extract(body,'$.people[1].token')=?)
       RETURNING rev,body,updated,queue,box0,box1`).bind(i,sn,packet,i,sn,packet,...check,body,...check,now,...check,code,tok,tok).first();
     if(!result)return {error:'Room expired'};
     if(stream)stream.committed=result.rev;
     const current=JSON.parse(result.body);
     if(stream&&current.phase==='fight'&&!current.pause&&!current.g.rest)
       Object.assign(stream,{row:result,code,moving:moving(m),token:tok,match:current.matchId,number:current.g.number,held:m.held===true,action:current.people[i].action});
     return view(current,i,Date.now())
   }
   const done=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=? WHERE code=? AND rev=?').bind(JSON.stringify(r),now,code,row.rev).run();
   if(done.meta.changes)return view(r,i,now);
   row=await db.prepare('SELECT * FROM duels_v5 WHERE code=?').bind(code).first();
   if(!row)return {error:'Room expired'};
   const current=JSON.parse(row.body);
   if(current.people[i]?.token!==tok)return {error:'Session expired'};
   if(current.people[i].seq>=m.seq||current.reason)return view(current,i,Date.now())
  }
  return {retry:true}
 }
 for(let attempt=0;attempt<6;attempt++){
  let row=await db.prepare('SELECT rev,body,updated,queue FROM duels_v5 WHERE code=?').bind(code).first();
  if(!row||Date.now()-row.updated>30000)return queue||paired?{retry:true}:{error:'Room inactive. Ask the host for a new invite.'};
  let r=JSON.parse(row.body);
  if(r.people.length!==1||r.phase!=='lobby')return queue||paired?{retry:true}:{error:'Room full or closed'};
  if((r.roster??2)!==roster)return {error:'Different game versions. Both players should reload and create a fresh room.'};
  if(paired&&(row.queue!==2||r.rival!==m.rival))return {retry:true};
  if(!queue&&!paired&&(row.queue||r.public||r.paired))return {error:'Use matchmaking to join this room'};
  if(row.queue===1)r.public=true;
  if(queue&&(!r.public||Date.now()-freshAt(r.people[0])>pauseGrace))return {retry:true};
  let p=seat(m,Date.now());r.people.push(p);
  let result=await db.prepare('UPDATE duels_v5 SET rev=rev+1,body=?,updated=?,queue=0 WHERE code=? AND rev=?').bind(JSON.stringify(r),Date.now(),code,row.rev).run();
  if(result.meta.changes)return {...view(r,1,Date.now()),token:p.token}
 }
 return {retry:true}
}
async function rpc(env,m,ping=0,stream,stamp){
 if(!m||typeof m!=='object')return {error:"Invalid request"};
 try{return await handle(env.DB,m,ping,stream,stamp||stampInput(m,stream))}catch(e){console.error(String(e));return {error:"Arena service unavailable"}}
}
// Optional read-only Unreal feed. No state advancement, no input RPC,
// no player tokens, names, pair identifiers or persistent key in URLs.
async function watchFrame(db,code,key){
 if(typeof key!=='string'||key.length!==36||typeof code!=='string'||!/^[A-F0-9]{8}$/.test(code))return null;
 const row=await db.prepare("SELECT body,updated FROM duels_v5 WHERE code=?").bind(code).first();
 if(!row||Date.now()-row.updated>30000)return null;
 const r=JSON.parse(row.body);
 if(r.public||r.reason||!r.watchKey||r.watchKey!==key)return null;
 return {phase:r.phase,matchId:r.matchId,paused:!!r.pause,game:r.g??null}
}
function observer(db){
 const [client,socket]=Object.values(new WebSocketPair());socket.accept();
 let credentials=null,last=0,busy=false;
 socket.addEventListener('message',async e=>{
  if(busy||typeof e.data!=='string'||e.data.length>180)return;
  busy=true;
  try{
   if(!credentials)credentials=JSON.parse(e.data);
   else if(e.data!=='watch'||Date.now()-last<180)return;
   last=Date.now();
   const frame=await watchFrame(db,credentials.code,credentials.key);
   if(!frame){socket.close(4003,'View unavailable');return}
   socket.send(JSON.stringify(frame))
  }catch{socket.close(4003,'View unavailable')}finally{busy=false}
 });
 return new Response(null,{status:101,webSocket:client})
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==='/watch'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket')return observer(env.DB);
 if(u.pathname==='/arena'){
   if(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return new Response('Origin',{status:403});
   if(req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
    const [client,server]=Object.values(new WebSocketPair());server.accept();
    const stream={pipeline:true},following=[];
    let tail=null,lastRevision=0,lastCode;
    let queued=null,busy=false,probe="",sent=0,ping=0;
    server.addEventListener('message',async e=>{
      if(typeof e.data!=='string'||e.data.length>1024)return;
      let msg;try{msg=JSON.parse(e.data)}catch{return}
      if(msg?.pong){if(probe&&msg.pong===probe){let elapsed=Math.max(1,Date.now()-sent);ping=ping?Math.min(elapsed,ping+2):Math.min(elapsed,600);probe=""}return}
      if(!msg||typeof msg!=='object')return;
      let stamp=stampInput(msg,stream);
      if(busy){
        const unchanged=!queued||queued.msg.op==='input'&&!queued.stamp.early&&
          queued.msg.token===msg.token&&queued.msg.code===msg.code&&
          queued.msg.held===msg.held&&moving(queued.msg)===moving(msg);
        if(tail&&unchanged){
          const child=followUp(env.DB,tail,msg,stamp,ping);
          if(child){queued=null;following.push(child);tail=child.context;return}
        }
        // Coalesce movement while a database write is in progress. Preserve
        // control operations over periodic input; unacknowledged actions retry.
        if(!queued||queued.msg.op==='input'||msg.op!=='input'){
          mailEdge(env.DB,stream,queued,busy,msg,stamp,ping);
          queued={msg,stamp}
        }
        return
      }
      try{
        do{
          busy={seq:msg.seq,held:msg.held,actions:stamp.actions,moving:moving(msg)};
          stream.offer=null;stream.committed=0;tail=stream;
          let item={context:stream,msg,reply:rpc(env,msg,ping,stream,stamp)};
          do{
            const reply=await item.reply,ctx=item.context;
            // Readbacks may finish out of order. Never roll back to an older
            // revision, and never publish the speculative base on a failed CAS.
            if(ctx.committed&&lastCode===reply.code&&ctx.committed<lastRevision)continue;
            if(ctx!==stream){
              if(!ctx.committed)continue;
              stream.row=ctx.row;
              if(ctx.row)Object.assign(stream,{held:ctx.held,action:ctx.action,
                number:ctx.number,match:ctx.match,moving:ctx.moving})
            }
            if(ctx.committed){lastRevision=ctx.committed;lastCode=reply.code}
            reply.echo=item.msg.seq;
            if(Date.now()-sent>2500){probe=session();sent=Date.now();reply.probe=probe}
            server.send(JSON.stringify(reply));
          }while((item=following.shift())&&server.readyState===1);
          tail=null;
          msg=queued?.msg;stamp=queued?.stamp;queued=null
        }while(msg&&server.readyState===1)
      }catch{server.close()}finally{busy=false}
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
