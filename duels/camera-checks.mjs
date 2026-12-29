// Run from duels after installing playwright, Chromium and esbuild.
// The harness controls the clock and inspects the actual Three.js camera.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const read=name=>readFileSync(name,'utf8')
const probe=`
window.stage=(seat,players)=>{
 round=null;renderAt=0;active=playing=true;const game=duel([0,1]);game.t=70;
 game.players.forEach((p,i)=>Object.assign(p,players[i]));
 game.players.forEach((p,i)=>{const q=game.players[1-i];p.aim=p.angle=Math.atan2(q.x-p.x,q.z-p.z)});
 apply({game,me:seat,phase:'fight',people:[{name:'Host'},{name:'Guest'}]});
 latest=last=performance.now();return window.advanceCamera(1)
};
window.advanceCamera=n=>{
 for(let j=0;j<n;j++)frame(last+100);
 const rim=Array.from({length:96},(_,j)=>V(18*Math.sin(j*Math.PI/48),0,18*Math.cos(j*Math.PI/48)).project(camera));
 const focusOf=i=>actors[i].pos.clone().add(V(0,1.8,0)).project(camera).toArray();
 return {rim:rim.every(v=>Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1&&v.z> -1),
   size:actors[seatNo].g.scale.x,forward:input().z,right:input().x,me:focusOf(seatNo),rival:focusOf(1-seatNo),heading:rig.heading,eye:camera.position.toArray(),
   zoom,range:camera.position.distanceTo(actors[seatNo].pos),pitch,free,aim:input().aim,
   marker:!$('aimPoint').hidden,tilt:rig.tilt,software:!!renderer.software}
};
`
const source='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+probe
const bundle=buildSync({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const url='http://localhost:4577/'
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>bundle)}))
 await page.goto(url)
 const scene=(seat=0,a={},b={})=>page.evaluate(([i,a,b])=>window.stage(i,[a,b]),[seat,a,b])
 const tick=n=>page.evaluate(n=>window.advanceCamera(n),n)
 const visible=([x,y,z])=>Math.abs(x)<.99&&Math.abs(y)<.95&&z<1&&z> -1
 for(const size of [{width:844,height:390},{width:390,height:844},{width:1024,height:768},{width:568,height:320},{width:1366,height:768}]){
   await page.setViewportSize(size);await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
   const a=await scene(),b=await scene(1)
   assert.deepEqual(a.eye,b.eye);assert(a.size>1.5&&b.size>1.5)
   for(const test of [a,b,await scene(0,{x:1}),await scene(0,{x:3,y:7,flight:true}),await scene(1,{x:3,y:7,flight:true}),await scene(0,{x:-15},{x:15})]){
     assert(test.rim&&visible(test.me)&&visible(test.rival),JSON.stringify(test));assert(test.range>45)
   }
   assert(visible((await scene(1,{}, {z:7.55,swim:true,dive:20,y:-1.6})).me))
   const back=await scene(0,{x:0,z:-15,y:7,flight:true},{x:0,z:15})
   assert(back.rim&&visible(back.me)&&visible(back.rival))
   const edge=await scene(1,{x:0,z:15},{x:0,z:-15})
   assert(edge.rim&&visible(edge.me)&&visible(edge.rival));assert.deepEqual(edge.eye,b.eye)
   assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('#meters img')).every(el=>el.complete&&el.naturalWidth>100)),true)
 }
 await page.setViewportSize({width:844,height:390})
 await page.evaluate(()=>window.dispatchEvent(new Event('resize')))
 const a=await scene()
 await page.keyboard.down('w');assert((await tick(1)).forward<-.99);await page.keyboard.up('w')
 await page.mouse.move(170,140);await page.mouse.down();await page.mouse.move(460,222);await page.mouse.up()
 const rotated=await tick(5)
 assert(rotated.rim&&Math.abs(rotated.heading)>1&&rotated.pitch>.1&&rotated.aim===0)
 await page.keyboard.down('w');assert((await tick(1)).right>.7);await page.keyboard.up('w')
 await page.keyboard.press('r');await tick(10)
 await page.keyboard.press('c');await page.mouse.move(240,170);await page.mouse.down();await page.mouse.move(225,270);await page.mouse.up()
 const move=await tick(5)
 assert(move.free&&Math.abs(move.aim)>.4&&move.marker&&move.rim)
 assert(Math.abs(move.heading)<.001)
 await page.mouse.wheel(0,300);await page.waitForTimeout(150)
 const zoomed=await tick(4)
 assert(zoomed.zoom>1.1&&zoomed.rim)
 const session=await page.context().newCDPSession(page)
 const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 await touch('touchStart',[{x:290,y:160,id:1},{x:470,y:160,id:2}])
 await touch('touchMove',[{x:230,y:160,id:1},{x:540,y:160,id:2}])
 await touch('touchEnd',[])
 const close=await tick(4)
 assert(close.zoom===1&&close.rim)
 await page.keyboard.press('r');const reset=await tick(8)
 assert(!reset.free&&reset.zoom===1&&reset.aim===0&&Math.abs(reset.range-a.range)<.15)
 await page.click('#leave')
 await page.selectOption('#quality',{index:3})
 const fast=await scene()
 assert(fast.software&&visible(fast.me)&&fast.rim)
 assert.deepEqual(errors,[])
 console.log('PASS 45 full-map layouts, both seats, 96 rim points, portraits, movement, manual aim, orbit, tilt, wheel, pinch and Fast 3D')
}finally{await browser.close()}
