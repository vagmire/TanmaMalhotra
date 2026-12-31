// Run from duels. Probe only in this in-memory build, never in published JS.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const read=f=>readFileSync(f,'utf8')
const hooks=`
window.setupTest=(kind=0,water=false)=>{
 release();active=true;solo=false;round=null;renderAt=0;
 const game=duel([kind,1-kind]);game.t=100;
 if(water)game.players.forEach((p,i)=>Object.assign(p,{z:-7.55,swim:p.kind===1}));
 apply({game,me:0,phase:'fight',people:[{name:'Home'},{name:'Away'}]});
 latest=last=performance.now();frame(last+34)
}
window.check=()=>({dx:round.players[0].dx,dz:round.players[0].dz,events:round.events.map(e=>e.k),uses:round.stats[0].uses,key:input().key,held:input().held,stick:stick.slice(),down:$('fire').classList.contains('down'),q:pending.map(p=>p.key),mouse:gestures.size,orbit,
 jet:round.players[0].jet,kind:round.players[0].kind,dive:round.players[0].dive,flight:round.players[0].flight,dash:round.players[0].dash,
 hp:round.players[1].hp,shots:round.shots.length,inv:round.players[0].inv,cd:round.players[0].cd,me:actors[0].g.visible,foe:actors[1].g.visible})
window.runSteps=n=>{
 for(let j=0;j<n;j++){const u=input();if(u.key>=0)pending.shift();step(round,[u,idle()])}
 apply({...state,game:round});frame(last+51);return window.check()
}
window.otherDives=()=>{
 const p=round.players[1];Object.assign(p,{dive:47,swim:true,z:7.55,y:-1.6});
 frame(last+44);return window.check().foe
}
window.localCamera=paused=>apply({...state,paused})
window.between=()=>{
 round.rest=10;round.lastWin=0;apply({...state});frame(last+44);return window.check()
}
window.continueRound=()=>{
 step(round,[idle(),idle()]);round.rest=1;step(round,[idle(),idle()]);apply({...state});frame(last+44);
 return window.runSteps(2)
}
`
const source='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
const failed=[]
try{
const p=await b.newPage({viewport:{width:820,height:390},hasTouch:true,isMobile:true})
p.on('pageerror',e=>failed.push(e.message))
await p.route('http://localhost:4660/',r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
// Use the normal navigation deadline for the full art and shader bundle.
// Keep the stricter four-second limit for each control interaction.
await p.goto('http://localhost:4660/')
p.setDefaultTimeout(4000)
const dev=await p.context().newCDPSession(p)
const touch=(type,touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints})
async function center(id,i){const r=await p.locator('#'+id).boundingBox();return {id:i,x:r.x+r.width*.5,y:r.y+r.height*.5}}
const setup=(...a)=>p.evaluate(a=>window.setupTest(...a),a),check=()=>p.evaluate(()=>window.check()),run=n=>p.evaluate(n=>window.runSteps(n),n)
function test(name,val,extra=''){console.log(val?'PASS':'FAIL',name,extra);if(!val)failed.push(name)}
await setup()
await p.evaluate(()=>window.localCamera(true))
await p.keyboard.press('v');await p.keyboard.press('c');await p.keyboard.press('3')
test('paused camera keys stay local and attacks stay locked',
  (await p.textContent('#view'))==='Duel view'&&(await p.textContent('#lock'))==='Free aim'&&!(await check()).q.length)
await p.keyboard.press('v');await p.keyboard.press('r')
await p.evaluate(()=>window.localCamera(false))
test('camera reset after pause',(await p.textContent('#view'))==='Full map'&&(await p.textContent('#lock'))==='Tracking')
await setup()
await p.keyboard.down('Shift');await run(1);await p.keyboard.down('Digit2');const combo=await check()
test('Shift plus 2',combo.held,combo.key);await p.keyboard.up('Digit2');await p.keyboard.up('Shift')
await setup()
await p.keyboard.down('Digit2');await run(1);await p.keyboard.down('Shift');await p.keyboard.up('Digit2');await p.keyboard.up('Shift')
test('2 released while dodging',!(await check()).held)
await setup();const f=await center('fire',1)
await touch('touchStart',[f]);await run(1);await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
test('blur drops beam and pointer ownership',!(await check()).down)
await touch('touchEnd',[])
await setup()
await p.keyboard.down('2');await run(1);await p.evaluate(()=>window.between())
const carry=await p.evaluate(()=>window.continueRound())
test('no old held attack in new round',!carry.jet,carry.jet);await p.keyboard.up('2')
await setup();test('opponent model stays in scene on dive',await p.evaluate(()=>window.otherDives()))
await setup(1)
await p.tap('#wave');let shot=await run(1)
test('Water Gun creates projectile and starts cooldown',shot.shots===1&&shot.cd[1]===14)
await p.tap('#wave');test('cooldown blocks duplicate tap',(await check()).key===-1)
test('Water Gun hits',(await run(10)).hp===90)
await p.tap('#fly');test('Aquoro cannot fly or dive on land',!(await run(1)).flight&&!(await check()).dive)
await setup(1,true);await p.tap('#fly');test('dive in water',(await run(1)).dive>0)
await p.tap('#dodge');const dodge=await run(1);test('underwater dodge',dodge.inv>0&&dodge.dive>0&&dodge.dash>0)
await run(8);await p.tap('#fly');test('resurface',!(await run(1)).dive)
await setup()
const s=await center('stick',2),v={x:364,y:151,id:3},t={...s,x:s.x+26}
await touch('touchStart',[s,f,v]);await touch('touchMove',[t,f,{...v,x:399}]);let all=await run(3)
test('three concurrent touches',all.stick[0]>.35&&all.held&&all.jet&&all.orbit<0&&all.hp<100)
await touch('touchCancel',[]);const cancel=await run(1)
test('pointer cancel releases all',!cancel.jet&&!cancel.held&&!cancel.mouse&&!cancel.stick[0])
await p.touchscreen.tap(360,135);await p.touchscreen.tap(360,135)
test('double tap takeoff',(await run(1)).flight)
await run(6);await p.keyboard.press('Space');test('space lands',!(await run(1)).flight)
await setup()
await p.tap('#lock');await p.touchscreen.tap(364,151);await p.touchscreen.tap(365,153)
test('repeated free aim taps preserve flight state',!(await run(1)).flight)
await p.tap('#lock')
await setup()
for(const k of ['3','4','1'])await p.keyboard.press(k)
const combo3=await run(30)
test('quick cut heavy all cast',combo3.uses===3&&[1,12,11,5].every(e=>combo3.events.includes(e)),combo3.events)
await setup()
await p.keyboard.down('d');await p.keyboard.press('Shift');await p.keyboard.up('d')
const d=await run(1)
test('dodge records direction before release',d.dx>.9&&Math.abs(d.dz)<.01)
await setup(1,true);await p.tap('#fly');await run(5);await p.tap('#wave');const sea=await run(1)
test('Water Gun from underwater',sea.shots===1&&sea.dive>0&&sea.dive<20)
await setup()
for(const [width,height] of [[568,320],[640,360],[844,390],[932,430],[390,844],[320,568],[1024,768],[1366,768]]){
 await p.setViewportSize({width,height})
 const bad=await p.evaluate(()=>{
  const buttons=Array.from(document.querySelectorAll('#skills button,#stick,#lock,#view,#sound,#leave'))
  const errors=[]
  for(const [i,el] of buttons.entries()){
   const a=el.getBoundingClientRect()
   if(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)errors.push(el.id)
   for(const other of buttons.slice(i+1)){
    const r=other.getBoundingClientRect()
    const both=el.closest('#skills')&&other.closest('#skills')
    if(both?Math.hypot(a.x+a.width/2-r.x-r.width/2,a.y+a.height/2-r.y-r.height/2)<(a.width+r.width)*.5:a.x<r.right&&a.right>r.x&&a.y<r.bottom&&a.bottom>r.y)errors.push([el.id,other.id])
   }
  }
  return errors
 })
 test(width+' x '+height+' control fit',!bad.length,bad)
}
assert.deepEqual(failed,[])
}finally{await b.close()}
