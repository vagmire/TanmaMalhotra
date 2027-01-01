// Isolated client regression. Dispatch real Chromium keyboard and touch events.
// A test-only socket and HTTP 503 route exercise production reconnect branches
// deterministically. This is separate from the live two-client network tests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const read=f=>readFileSync(f,'utf8')
const hooks=`
let socket,packet,clockNow=performance.now();
performance.now=()=>clockNow;
function streamTest(){
 socket={readyState:1,close(){this.readyState=3},send(data){packet=JSON.parse(data)}};
 playStream(epoch,socket)
}
window.beginHoldTest=kind=>{
 epoch++;release();disconnected=false;round=state=null;solo=false;retry=0;
 const game=duel([kind,1-kind]);game.t=100;
 apply({game,phase:'fight',me:0,people:[{name:'Home',kind},{name:'Away',kind:1-kind}]});
 streamTest()
}
window.inspectHold=()=>{
 const u=input();
 return {offline:disconnected,held:u.held,down:$('fire').classList.contains('down'),
   moving:Math.hypot(u.x,u.z)>.1,queued:pending.length,sent:packet.held,actions:packet.actions.length}
}
window.loseTransport=async mode=>{
 if(mode==='http'){
   // Isolate HTTP from the active socket and invalidate its scheduled retry.
   epoch++;expedite=null;auth={code:'00000000',token:'test'};nextSocket=Infinity;
   try{await pump(epoch)}finally{epoch++;auth=null}
 }else{
   if(mode==='stall')clockNow+=2000;
   else socket.readyState=3;
   expedite()
 }
 return window.inspectHold()
}
window.restoreTransport=()=>{
 if(!expedite)streamTest();
 socket.onmessage({data:JSON.stringify({...state,ack:seq,echo:seq,action:serial})});
 expedite();
 return window.inspectHold()
}
window.pauseTest=paused=>{
 socket.onmessage({data:JSON.stringify({...state,paused,ack:seq,echo:seq,action:serial})});
 expedite();
 return window.inspectHold()
}
window.dualHold=()=>{
 const beam=$('fire'),clock=beam.querySelector('strong'),label=beam.querySelector('span');
 const rival={...idle(),held:true};
 let active=0;
 for(let tick=1;tick<=360;tick++){
   step(round,[packet,rival]);display();
   const player=round.players[0];
   if(beam.style.getPropertyValue('--fuel')!==(5-player.beamHeat)*20+'%')throw Error('wrong remaining charges');
   if(tick>25&&tick<92&&(clock.textContent!==((Math.ceil((92-tick)/3))/10).toFixed(1)||!beam.classList.contains('cold')))throw Error('bad cooldown at '+tick);
   if(tick>=92&&(label.textContent!=='Release'||!beam.classList.contains('cold')))throw Error('missing release prompt');
   if(tick<=25){
     if(!round.players.every(p=>p.jet===5-(tick-1)%5&&p.channel))throw Error('channel dropped at '+tick);
     if(clock.textContent||beam.classList.contains('cold')||label.textContent==='Low power')throw Error('false cooldown at '+tick);
     active++
   }else{
     if(!round.players.every(p=>!p.jet&&!p.channel&&p.beamRelease&&p.cd[0]===Math.max(0,92-tick)))
       throw Error('burst restarted while held or wrong recovery at '+tick)
   }
 }
 return {active,uses:round.stats.map(s=>s.uses)}
}
window.stepPacket=()=>{
 step(round,[packet,idle()]);
 return {active:!!round.players[0].jet,uses:round.stats[0].uses}
}
`
const src=['import * as T from "./three.js";',read('arena.js'),read('graphics.js'),
 read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 let faults=0
 const url='http://localhost:4660/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.route(url+'arena',r=>{faults++;return r.fulfill({status:503,body:'offline'})})
 await p.goto(url)
 const dev=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints})
 const start=k=>p.evaluate(k=>window.beginHoldTest(k),k)
 const probe=()=>p.evaluate(()=>window.inspectHold())
 const step=()=>p.evaluate(()=>window.stepPacket())
 const blur=()=>p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 const restore=async(expected,down=false)=>{
   const u=await p.evaluate(()=>window.restoreTransport())
   assert.deepEqual(u,{offline:false,held:expected,down,moving:false,queued:0,sent:expected,actions:0},
     'only a currently held attack can resume, without replaying taps or movement')
 }
 const interrupt=async mode=>{
   const before=await probe()
   assert.ok(before.held&&before.sent&&!before.offline,'beam press must reach the wire')
   const u=await p.evaluate(mode=>window.loseTransport(mode),mode)
   assert.ok(u.offline&&!u.held&&!u.moving&&!u.queued,'disconnected inputs must be neutral')
   if(mode==='stall')assert.ok(!u.sent&&!u.actions,'do not send stale input while waiting')
 }
 const stopped=async()=>{
   const u=await probe()
   assert.ok(!u.held&&!u.sent&&!u.down&&!u.actions&&!u.queued,'release must stop without enqueuing another cast')
   assert.equal((await step()).active,false,'release must stop the next simulation tick')
 }
 const center=async(id,n)=>{
   const r=await p.locator('#'+id).boundingBox()
   return {id:n,x:r.x+r.width/2,y:r.y+r.height/2}
 }
 await start(0)
 await p.keyboard.down('d')
 await p.keyboard.down('Digit2')
 assert.deepEqual(await step(),{active:true,uses:1})
 await p.keyboard.press('3')
 assert.ok((await probe()).moving&&(await probe()).queued>1)
 await interrupt('stall')
 await restore(true)
 assert.deepEqual(await step(),{active:true,uses:1})
 await p.keyboard.up('Digit2')
 await p.keyboard.up('d')
 await stopped()
 console.log('PASS keyboard hold survives 2 s snapshot silence, movement and queued taps cleared')

 await start(1)
 const fire=await center('fire',1),stick=await center('stick',2)
 await touch('touchStart',fire)
 assert.ok((await probe()).sent)
 await restore(true,true) // acknowledge the cast before a stationary finger lifts
 await touch('touchEnd')
 await stopped()
 console.log('PASS a single touch release never queues a duplicate attack')

 await start(1)
 await touch('touchStart',fire,{...stick,x:stick.x+24})
 assert.ok((await probe()).moving)
 await interrupt('close')
 await restore(true,true)
 assert.deepEqual(await step(),{active:true,uses:1})
 await touch('touchMove',{...fire,x:fire.x-90},stick)
 assert.ok((await probe()).held)
 await touch('touchEnd')
 await stopped()
 console.log('PASS touchscreen hold survives socket closure, drag outside button and release')

 await start(0)
 await p.keyboard.down('Digit2')
 await touch('touchStart',fire)
 await interrupt('http')
 assert.equal(faults,1)
 await p.keyboard.up('Digit2')
 await restore(true,true)
 await touch('touchEnd')
 await stopped()
 console.log('PASS HTTP failure preserves remaining touch after keyboard release')

 await start(1)
 await touch('touchStart',fire)
 const pause=paused=>p.evaluate(v=>window.pauseTest(v),paused)
 const waiting=await pause(true)
 assert.ok(!waiting.sent&&!waiting.held&&!waiting.queued)
 const resumed=await pause(false)
 assert.ok(resumed.sent&&resumed.held&&!resumed.queued)
 await touch('touchEnd')
 await stopped()
 console.log('PASS server pause gates held attack until rival returns')

 for(const end of ['touchEnd','touchCancel','blur','keyup']){
   await start(1)
   if(end==='keyup')await p.keyboard.down('Digit2')
   else await touch('touchStart',fire)
   await interrupt('stall')
   if(end==='blur'){await blur();await touch('touchEnd')}
   else if(end==='keyup')await p.keyboard.up('Digit2')
   else if(end==='touchCancel'){
     // CDP can acknowledge cancellation before dispatch to the DOM.
     // Synchronize only on delivery, never on the input state under test.
     await p.evaluate(()=>{window.cancelDelivered=new Promise(resolve=>{
       const timer=setTimeout(()=>resolve(false),2000)
       addEventListener('pointercancel',()=>{clearTimeout(timer);resolve(true)},{once:true,capture:true})
     })})
     await touch(end)
     assert(await p.evaluate(()=>window.cancelDelivered),'touch cancellation never delivered')
   }else await touch(end)
   await restore(false)
   await stopped()
   console.log('PASS no ghost attack after offline '+end)
 }
 await start(0)
 await p.keyboard.down('Digit2')
 await interrupt('close')
 await blur()
 await restore(false)
 await stopped()
 await p.keyboard.up('Digit2')
 console.log('PASS keyboard focus loss clears physical hold')
 await start(1)
 await touch('touchStart',fire)
 await restore(true,true)
 const sustained=await p.evaluate(()=>window.dualHold())
 assert.deepEqual(sustained.uses,[1,1])
 assert.equal(sustained.active,25)
 await touch('touchEnd')
 await stopped()
 await touch('touchStart',fire)
 await restore(true,true)
 assert.deepEqual(await step(),{active:true,uses:2})
 await touch('touchEnd')
 await stopped()
 console.log('PASS 25 continuous ticks, no automatic restart in 360 ticks, release and re-press')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
