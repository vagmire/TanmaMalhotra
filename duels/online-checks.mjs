import {chromium,webkit} from 'playwright';import assert from 'node:assert/strict';
// Run only with an isolated test database. Public matchmaking uses two test seats.
const url='http://127.0.0.1:4599';
let b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const mobile=process.env.WEBKIT==='1'?await webkit.launch({executablePath:process.env.WEBKIT_BIN||undefined}):null;
const frames=[[],[]],errors=[];
try{
let [a,c]=await Promise.all([0,1].map(async i=>{
let context=await (i&&mobile?mobile:b).newContext({isMobile:!!i,hasTouch:!!i,viewport:{width:i?640:680,height:i?360:435}});let p=await context.newPage();
const observe=m=>{if(!m.game&&m.error)console.log(i,m.error);if(m.game)frames[i].push(m.game)};
if(process.env.WORKER_FIXTURE==='1')await (await import('./worker-fixture.mjs')).routeWorker(context,observe);
else p.on('websocket',ws=>ws.on('framereceived',e=>observe(JSON.parse(e.payload))));
await p.addInitScript(()=>{
 const Socket=window.WebSocket;
 window.WebSocket=class extends Socket {
   constructor(...a){super(...a);window.testSocket=this;this.addEventListener('message',e=>{if(window.dropInbound)e.stopImmediatePropagation()})}
   send(v){if(!window.dropOutbound)super.send(v)}
 }
});
p.setDefaultTimeout(48000);

p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.selectOption('#quality',{index:3});await p.click('#gardenMap');await p.fill('#name',i?'Mobile':'Desktop');return p}));
const text=(p,s)=>p.textContent('#'+s),wait=(p,id,t)=>p.waitForFunction(([id,t])=>document.getElementById(id).textContent.includes(t),[id,t]);
const until=async(fn,title,ms=30000)=>{let start=Date.now();while(!fn()){if(Date.now()-start>ms)throw Error(title);await new Promise(r=>setTimeout(r,100))}console.log('PASS',title)};
const both=fn=>frames.every(f=>f.some(fn));
const now=fn=>frames.every(f=>f.length&&fn(f.at(-1)));
await a.click('#private');await a.click('#create');await wait(a,'status','Waiting');let code=(await text(a,'room')).slice(-8);console.log('Private waiting, no bot');
await c.tap('#tide');await c.tap('#private');await c.fill('#code',code);await c.tap('#join');await wait(a,'status','Mobile');await wait(c,'status','Desktop');await Promise.all([a.click('#ready'),c.tap('#ready')]);
await until(()=>both(g=>g.t>0),'WS fight started on both clients',45000);
await a.keyboard.press('v')
assert.equal(await text(a,'view'),'Duel view')
assert.equal(await text(c,'view'),'Full map')
await a.keyboard.press('v')
console.log('PASS independent view mode')
await a.keyboard.press('c');await a.mouse.move(310,175);await a.mouse.down();await a.mouse.move(165,285);await a.mouse.up();
await a.waitForTimeout(600);
assert.equal(await text(a,'lock'),'Free aim');assert.equal(await text(c,'lock'),'Tracking');
await until(()=>both(g=>Math.abs(g.players[0].aim-g.players[0].angle)>.6&&Math.abs(g.players[1].aim-g.players[1].angle)<.05),'independent aim');
await a.keyboard.press('r');
await a.keyboard.press('Space');await until(()=>both(g=>g.players[0].flight),'flight');await c.reload();await wait(c,'tag0','100 HP');const seenAfterReload=frames[1].at(-1).t
await until(()=>now(g=>g.t>seenAfterReload+7),'server resumed after rejoin')
console.log('rejoined');console.log('host banner before stream',await text(a,'banner'));await a.keyboard.down('2');await until(()=>both(g=>g.players[0].jet>0),'stream');await a.keyboard.up('2');await until(()=>frames.every(f=>!f.at(-1).players[0].jet),'release')
const burstWin=async number=>{
 const defeated=()=>both(g=>g.number===number&&g.players[1].hp<=0)
 for(let attempt=0;attempt<10&&!defeated();attempt++){
   await a.keyboard.down('2')
   try{await a.waitForTimeout(1200)}finally{await a.keyboard.up('2')}
   const until=Date.now()+2050
   while(!defeated()&&Date.now()<until)await a.waitForTimeout(75)
 }
 assert(defeated(),'no knockout after ten real bursts in round '+number)
 console.log('PASS burst knockout round',number)
}
await burstWin(1)
await until(()=>now(g=>g.number===2&&!g.rest),'round 2 starts')
assert(now(g=>g.players.every(p=>p.hp===100&&!p.jet&&!p.beamHeat&&!p.beamRelease&&!p.beamCool&&p.cd.every(v=>v===0))))
await burstWin(2)
await wait(a,'result','VICTORY');await wait(c,'result','DEFEAT')
await Promise.all([a.click('#again'),c.tap('#again')]);await until(()=>frames.every(f=>f.at(-1)?.number===1),'rematch')
await a.click('#leave');await c.waitForSelector('#out');await c.tap('#return');await a.click('#tide');await c.tap('#tide')
frames.forEach(f=>f.length=0)
await a.click('#find');await wait(a,'status','Waiting');await c.tap('#find');await wait(a,'status','Mobile');await wait(c,'status','Desktop');assert.equal(await text(a,'room'),await text(c,'room'));console.log('PASS public matchmaking');await Promise.all([a.click('#ready'),c.tap('#ready')])
await until(()=>now(g=>g.t>0&&g.players.every(p=>p.kind===1)),'both chose Aquoro')
console.log('public seats',await text(a,'tag0'),await text(c,'tag0'))
await c.tap('#wave')
await until(()=>now(g=>g.players[0].hp===90&&g.stats[1].uses===1),'Water Gun on both clients')
await c.tap('#view')
await c.keyboard.down('s')
await until(()=>now(g=>g.players[1].swim),'both see swimming')
await c.keyboard.up('s')
await c.tap('#fly')
await until(()=>now(g=>g.players[1].dive>0&&!g.players[1].flight),'both see dive')
await c.keyboard.down('d');await c.tap('#dodge')
await until(()=>both(g=>g.events.some(e=>e.k===7&&e.i===1)&&g.players[1].dive>0),'dive dodge')
await c.keyboard.up('d')
await until(()=>now(g=>!g.players[1].dive),'both see resurfacing')
await c.evaluate(()=>{window.dropOutbound=true})
await wait(a,'banner','Waiting for opponent')
const frozen=frames[0].at(-1)
await a.waitForTimeout(600)
assert.equal(frozen.t,frames[0].at(-1).t)
await c.evaluate(()=>{window.dropOutbound=false;window.testSocket.close()})
await until(()=>now(g=>g.t>frozen.t+4),'socket close and automatic reconnection')
assert(now(g=>g.players[0].hp===90&&g.stats[1].uses===1))
await c.evaluate(()=>{window.dropInbound=true})
await wait(a,'banner','Waiting for opponent')
const outage=frames[0].at(-1).t
await a.waitForTimeout(350)
assert.equal(frames[0].at(-1).t,outage)
await c.evaluate(()=>{window.dropInbound=false})
await until(()=>now(g=>g.t>outage+4),'one-way loss paused and recovered')
await a.keyboard.press('3')
await until(()=>now(g=>g.players[1].hp===90),'damage after reconnect')
await a.click('#leave');await c.waitForSelector('#out')
assert.deepEqual(errors,[])
}finally{console.log(JSON.stringify(frames.map(f=>[f.length,f.at(-1)?.t,f.at(-1)?.players.map(p=>[p.hp,p.x,p.z]),f.at(-1)?.stats])),errors.slice(0,2));await mobile?.close();await b.close()}
