const path=__dirname+'/'
const fsNative=require('fs')
let prefix=fsNative.readFileSync(path+'service-checks.cjs','utf8').split('(async()=>{')[0]
const client=fsNative.readFileSync(path+'client.js','utf8')
const applyFn=client.slice(client.indexOf('function apply(d){'),client.indexOf('let intro=0'))
const selectFn=client.slice(client.indexOf('const hudLabels='),client.indexOf('const actions='))+client.slice(client.indexOf('function modelFor('),client.indexOf("$('map').onchange="))
const lobbyFns=client.slice(client.indexOf('let expedite=null'),client.indexOf('function playStream('))
const code=`
function miniClient(localStorage={}){
let finishAt=0,state,seatNo,latest,round=null,solo=false,desired=null,selectPending=false,pick=0,seen=0,snap=true,lastRound=0,brain={},stateBeforePause=false,active,playing,skipVote,names=['Vulkar','Aquoro'],auth={},duo=[[{},{}],[{},{}]],pending=[],seq=0,via="WS",rtt=11;
const canAct=()=>true,feedback=()=>{},tone=()=>{},show=()=>{},display=()=>{},release=()=>{},resetView=()=>{},clearFX=()=>{},input=()=>({key:-1});
const tones=['orange','blue','gold','green'];
const html={format:{value:'best'},traits:{textContent:'Volcanic Hit · Flamethrower · Ember · Fire Cut'}},$=id=>html[id]??(html[id]={style:{setProperty(){}},dataset:{},classList:{toggle:()=>{}}});
${applyFn}
${selectFn}
${lobbyFns}
return {apply,html,roomPacket,pending,desired:()=>desired}
}
(async()=>{
 {const [a,b]=await pair('create',false);await a('ready');const start=await b('ready');
  for(let i=0;i<55;i++){now+=100;await a();await b()}
  let d;
  for(let i=0;i<85;i++){
    now+=100;await b();
    d=await a('input',pressure(i))
    if(d.phase==='over')break
  }
  assert.equal(d.phase,'over');assert.equal(d.game.winner,0);
  const store={};for(let i=0;i<3;i++){const client=miniClient(store);client.apply(await a());assert.equal(+store.v2wins,1)}
  // Restore both switch directions, including nextKind=0. A delayed snapshot
  // must not overwrite an in-progress local choice on the same result screen.
  const h=miniClient(store),g=miniClient();
  const before=await a();
  h.apply(await a('select',{kind:1}));g.apply(await b('select',{kind:0}));
  assert.equal(h.html.again.textContent,'Rematch · Aquoro');
  assert.equal(g.html.again.textContent,'Rematch · Vulkar');
  h.apply(before);
  const kindFrom=c=>c.roomPacket('ready').kind;
  assert.equal(kindFrom(h),1);assert.equal(kindFrom(g),0);
  const ready=await a('ready',{kind:kindFrom(h)}),reloaded=miniClient(store);
  reloaded.apply(ready);assert.equal(kindFrom(reloaded),1);
  assert.equal(reloaded.html.again.textContent,'Cancel ready');
  const next=await b('ready',{kind:kindFrom(g)});
  assert.deepEqual(next.game.players.map(p=>p.kind),[1,0]);
  assert.equal(next.matchNo,2);assert.deepEqual(next.series,[1,0]);
  for(let i=0;i<55;i++){now+=100;await a();await b()}
  await b('leave');
  for(let i=0;i<3;i++){
    const done=await a();
    assert.equal(done.game.winner,0);assert.deepEqual(done.series,[2,0]);
    const c=miniClient(store);c.apply(done);assert.equal(c.html.series.textContent,'MATCH 2   /   SERIES   2 – 0');
    assert.equal(+store.v2wins,2)
  }
  console.log('PASS switched rematch selection after reload for both seats, normal win plus forfeit and repeated result snapshots')
 }
 {const [a,b]=await pair('create',false);await a('ready');await b('ready');
  await b('leave');const end=await a();const store={},c=miniClient(store);c.apply(end);
  assert.equal(c.html.result.textContent,'CANCELLED');assert.equal(store.v2wins,undefined);assert.deepEqual(end.series,[0,0]);
 }
 {const [a,b]=await battle();
  await a('leave');
  const won=await b();
  assert.equal(won.game.winner,1);assert.deepEqual(won.series,[0,1]);
  const c=miniClient();c.apply(won);
  assert.equal(c.html.series.textContent,'MATCH 1   /   SERIES   1 – 0')
 }
 {const [a,b]=await battle();
  // Keep the guest active until the missing host times out.
  for(let i=0;i<64;i++){now+=500;await b()}
  const done=await b();
  assert.equal(done.reason,'Disconnect');assert.equal(done.game.winner,1);
  assert.deepEqual(done.series,[0,1]);assert.deepEqual((await a()).series,[0,1])
 }
 {const [a,b]=await battle();now+=31000;
  const done=await a();assert.equal(done.game.winner,2);
  assert.deepEqual(done.series,[0,0]);assert.deepEqual((await b()).series,[0,0])
 }
 {const [a,b]=await battle();
  // An exit after a completed knockout cannot award the loser a forfeit.
  let d;
  for(let i=0;i<175;i++){
    now+=100;await b();d=await a('input',pressure(i));
    if(d.phase==='over')break
  }
  assert.equal(d.phase,'over');assert.deepEqual(d.series,[1,0]);
  await a('leave');const done=await b();
  assert.equal(done.game.winner,0);assert.deepEqual(done.series,[1,0]);
  console.log('PASS guest forfeit victory, disconnect, simultaneous timeout and no extra credit after KO')
 }
 {const [a,b]=await pair('create',false);const client=miniClient(),d=await b();client.apply(d)
  assert.equal(client.html.tide.ariaPressed,'true');assert(client.html.traits.textContent.includes('Water Gun'));assert.equal(client.html.format.value,'quick');assert(client.html.format.disabled);assert.equal(client.desired(),null);
  client.pending.push({key:1,action:1},{key:3,action:2},{key:7,action:3,dx:.6,dz:-.8});
  const packet=client.roomPacket('input');assert.deepEqual(packet.actions,client.pending);assert.equal(packet.receipt,d.ack)
 }
 console.log('PASS isolated client reducer with SQLite snapshots, three reloads one win, intro cancellation, restored selection & queued commands')
})().catch(e=>{console.error(e);process.exitCode=1})
`
Function('require','__dirname',prefix+code)(require,__dirname)
