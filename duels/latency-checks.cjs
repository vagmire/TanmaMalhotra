const fsNative=require('fs')
const prefix=fsNative.readFileSync(__dirname+'/service-checks.cjs','utf8').split('(async()=>{')[0]
const client=fsNative.readFileSync(__dirname+'/client.js','utf8')
const applyFn=client.slice(client.indexOf('function apply(d){'),client.indexOf('let intro=0'))
const selectFn=client.slice(client.indexOf('const hudLabels='),client.indexOf('const actions='))+client.slice(client.indexOf('function modelFor('),client.indexOf("$('map').onchange="))
const lobbyFns=client.slice(client.indexOf('let expedite=null'),client.indexOf('async function pump('))
const code=`
function miniClient(d){
let finishAt=0,state,seatNo,latest,round=null,solo=false,desired=null,selectPending=false,pick=0,seen=0,snap=true,lastRound=0,brain={},stateBeforePause=false,active,playing,skipVote,names=['Vulkar','Aquoro'],auth={token:d.token,code:d.code},duo=[[{},{}],[{},{}]],pending=[],seq=0,via="WS",rtt=11,serial=0,epoch=1,disconnected=false,clock,performance={now:()=>now},wakeups=0;
const setTimeout=(fn,ms)=>{assert(!clock,'only one scheduled send');return clock={fn,due:now+ms}};
const clearTimeout=timer=>{if(timer===clock)clock=null};
const canAct=()=>true,feedback=()=>{},tone=()=>{},show=()=>{},display=()=>{},release=()=>{pending=[]},resetView=()=>{},clearFX=()=>{},input=()=>({key:-1});
const tones=['orange','blue','gold','green'];
const html={format:{value:'best'},traits:{textContent:'Volcanic Hit · Flamethrower · Ember · Fire Cut'}},$=id=>html[id]??(html[id]={style:{setProperty(){}},dataset:{},classList:{toggle:()=>{}}});
${applyFn}
${selectFn}
${lobbyFns}
const out=[],heard=[],socket={readyState:1,send(data){out.push(JSON.parse(data))}}
return {apply,roomPacket,press(key,fields){pending.push({key,action:++serial,...fields});expedite()},out,activate(d){seq=d.ack;apply(d);playStream(epoch,socket)},wakes:()=>wakeups,async tick(drop){if(clock&&clock.due<=now){const {fn}=clock;clock=null;wakeups++;fn()}while(out.length){const m=out.shift();const reply=await send(m);reply.echo=m.seq;if(!drop)heard.push({due:now+720,data:JSON.stringify(reply)});if(m.actions.length)commands.push({m,t:now})}while(heard.length&&heard[0].due<=now)socket.onmessage(heard.shift())}}
}
const commands=[];
(async()=>{
 const host=await send({op:'create',kind:0,best:false,receipts:true});
 const guest=await send({op:'join',code:host.code,kind:1,receipts:true});
 const a=miniClient(host),b=miniClient(guest);
 for(let c of [a,b])c.apply(await send(c.roomPacket('ready')));
 for(let c of [a,b])c.apply(await send({...c.roomPacket('input'),skip:true}));
 now+=400;
 for(let c of [a,b])c.activate(await send(c.roomPacket('input')));
 const start=now;
 for(let t=0;t<3000;t+=10){
  now=start+t;
  if(t===50)a.press(3);
  if(t===70)a.press(1);
  if(t===90)a.press(7,{dx:.6,dz:.8});
  await a.tick(false);await b.tick(false)
 }
 const r=JSON.parse(db.prepare('SELECT body FROM duels_v5 WHERE code=?').get(host.code).body);
 assert(!r.pause);assert.equal(r.g.stats[0].uses,1);assert.equal(r.people[0].action,3);assert(r.g.players[0].flight);
 const times=[1,2,3].map(i=>commands.find(c=>c.m.actions.some(a=>a.action===i)).t-start);
 assert.deepEqual(times,[50,70,90]);
 assert.equal(b.wakes(),37);assert.equal(a.wakes(),36);
 console.log('PASS one timer callback per scheduled combat packet',a.wakes(),b.wakes());
 console.log('PASS virtual stream using extracted browser playStream with 720ms snapshot delay, keypress packet times',times,'moves accepted',r.people[0].action)
})().catch(e=>{console.error(e);process.exitCode=1})
`
Function('require','__dirname',prefix+code)(require,__dirname)
