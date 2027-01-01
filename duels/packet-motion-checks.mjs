// Drive the production animation and effects code with delayed, repeated
// and bunched snapshots. No wall-clock FPS claim comes from this test.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.probe=()=>{
 let now=1000
 function start(kind,distance=26){
   seatNo=0;state={phase:'fight',people:[{name:'West'},{name:'East'}]};
   solo=false;playing=active=true;disconnected=false;seen=0;snap=true;
   round=duel([kind,1-kind]);round.players[0].x=-distance/2;round.players[1].x=distance/2;
   last=latest=now;renderAt=0;clearFX();resetView();show('home',false);show('hud',true);display();
 }
 function tick(a=-1,b=-1){
   step(round,[{...idle(),key:a},{...idle(),key:b}]);latest=now
 }
 function draw(){
   const raw=JSON.stringify(round)
   window.spots=[];window.charges=[];window.waves=[]
   now+=1000/30;frame(now)
   if(raw!==JSON.stringify(round))throw Error('render changed combat state')
   return {x:window.spots[0],wave:window.waves[0],r:window.charges[0]}
 }
 const out={quick:[],wind:[],interrupted:[],wave:[],collision:[]};
 for(const kind of [0,1]){
   start(kind);tick(1)
   let x=[draw().x]
   for(let j=0;j<6;j++)x.push(draw().x)
   // A packet can arrive late, or repeat without moving the server.
   for(let j=0;j<3;j++)tick()
   x.push(draw().x);latest=now;x.push(draw().x)
   for(let j=0;j<6;j++)tick()
   x.push(draw().x);out.quick.push(x)
   start(kind,10);tick(5)
   out.wind.push(Array.from({length:7},()=>draw().r))
   start(kind,5);tick(5,2)
   for(let j=0;j<3;j++)tick()
   draw()
   out.interrupted.push({notice:$('call0').textContent,wind:round.players[0].wind,cd:round.players[0].cd[5]})
 }
 start(1);tick(5);for(let j=0;j<14;j++)tick()
 for(let j=0;j<10;j++)out.wave.push(draw().wave)
 disconnected=true;out.paused=[draw().wave,draw().wave]
 rtt=340
 start(1);tick(5);for(let j=0;j<14;j++)tick()
 out.delayed=Array.from({length:15},()=>draw().wave)
 rtt=0
 start(0,10);tick(1,1)
 for(let j=0;j<10;j++)out.collision.push(draw().x)
 start(0,10);round.pillars=[[0,0]];tick(1)
 out.cover=Array.from({length:10},()=>draw().x)
 start(0,10);tick(1)
 out.target=Array.from({length:12},()=>draw().x)
 for(let j=0;j<9;j++)tick()
 out.after=draw().x??null;out.hp=round.players[1].hp
 start(0,10)
 window.pulses=0
 for(let i=0;i<12;i++)step(round,[{...idle(),held:true},{...idle(),held:true}])
 latest=now;draw()
 out.sound={calls:window.pulses,heat:round.players.map(p=>p.beamHeat)}
 draw();out.sound.repeat=window.pulses
 return out
}
`
const graphics=read('graphics.js')
 .replace('function flare(p,kind,size){','function flare(p,kind,size){if(size===3.85)window.spots.push(p.x);')
 .replace('function stamp(geo,mat,pos,x,y,z,q){','function stamp(geo,mat,pos,x,y,z,q){if(geo===breaker)window.waves.push(pos.x);if(geo===fxBall&&mat===palette[actors[0].i][1]&&x===y&&y===z&&x>=.30&&x<.87)window.charges.push(x);')
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+graphics+'\n'+read('client.js').replace('function textureAudio(water,heavy){','function textureAudio(water,heavy){window.pulses++;').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const url='http://localhost:4566/'
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await page.goto(url)
 const x=await page.evaluate(()=>window.probe())
 console.log(JSON.stringify(x,(k,v)=>typeof v==='number'?+v.toFixed(3):v))
 for(const a of [...x.quick,...x.wind,x.wave]){
   assert(a.slice(1,7).every((n,i)=>n>a[i]),'Frozen motion '+a)
   assert(a.slice(1).every((n,i)=>n>=a[i]-.001),'Backwards motion '+a)
 }
 assert.equal(x.wave[7],x.wave[9])
 assert(x.delayed.slice(1,12).every((v,i)=>v>x.delayed[i]))
 assert.equal(x.delayed[12],x.delayed[14])
 assert.equal(x.paused[0],x.paused[1])
 for(const e of x.interrupted)assert(e.notice.includes('Interrupted')&&!e.wind&&e.cd>0)
 assert(Math.max(...x.collision)<0&&Math.max(...x.cover)<-.98&&Math.max(...x.target)<3.48)
 assert.equal(x.after,null);assert.equal(x.hp,88)
 assert.deepEqual(x.sound,{calls:2,heat:[3,3],repeat:2})
 console.log('PASS projection, delayed and duplicate packets, bounded wave, collision, cover, health and interrupted windups')
}finally{await browser.close()}
