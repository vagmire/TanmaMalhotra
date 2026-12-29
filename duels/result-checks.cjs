const path=__dirname+'/'
const fsNative=require('fs')
let prefix=fsNative.readFileSync(path+'service-checks.cjs','utf8').split('(async()=>{')[0]
const client=fsNative.readFileSync(path+'client.js','utf8')
const applyFn=client.slice(client.indexOf('function apply(d){'),client.indexOf('let intro=0'))
const selectFn=client.slice(client.indexOf('function select(k){'),client.indexOf('select(0);'))
const lobbyFns=client.slice(client.indexOf('let expedite=null'),client.indexOf('function playStream('))
const code=`
function miniClient(localStorage={}){
let finishAt=0,state,seatNo,latest,round=null,solo=false,desired=null,selectPending=false,pick=0,seen=0,snap=true,lastRound=0,brain={},stateBeforePause=false,active,playing,skipVote,names=['Vulkar','Aquoro'],auth={},duo=[[{},{}],[{},{}]],pending=[],seq=0,via="WS",rtt=11;
const canAct=()=>true,feedback=()=>{},tone=()=>{},show=()=>{},display=()=>{},release=()=>{},resetView=()=>{},clearFX=()=>{},input=()=>({key:-1});
const html={format:{value:'best'},traits:{textContent:'Volcanic Hit · Flamethrower · Ember · Fire Cut'}},$=id=>html[id]??(html[id]={classList:{toggle:()=>{}}});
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
    d=await a('input',{held:true})
    if(d.phase==='over')break
  }
  assert.equal(d.phase,'over');assert.equal(d.game.winner,0);
  const store={};for(let i=0;i<3;i++){const client=miniClient(store);client.apply(await a());assert.equal(+store.v2wins,1)}
 }
 {const [a,b]=await pair('create',false);await a('ready');await b('ready');
  await b('leave');const end=await a();const store={},c=miniClient(store);c.apply(end);
  assert.equal(c.html.result.textContent,'CANCELLED');assert.equal(store.v2wins,undefined);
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
