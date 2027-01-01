// Isolate the dirty-layout case: an online snapshot followed immediately by
// a joystick move while both fighters are attacking. This is an operation
// count using the production HUD, independent of GPU and network latency.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const hooks=`
window.checkHUD=()=>{
 const game=duel([0,1],false,0),d={phase:'fight',ack:0,action:0,me:1,people:[{name:'Home',kind:0},{name:'Guest',kind:1}],game};
 apply(d);
 const pad=$('stick'),link=$('link'),btn=$('fire').querySelector('strong');
 // Use actual layout. Only pointer capture is stand-in for an OS gesture.
 const rect=pad.getBoundingClientRect.bind(pad),r=rect();
 let reads=0,changes=0;
 pad.getBoundingClientRect=()=>{reads++;return rect()};
 pad.setPointerCapture=pad.releasePointerCapture=()=>{};
 pad.hasPointerCapture=()=>true;
 const touch=(x,z=0)=>({pointerId:4,clientX:r.x+(1+x)*r.width/2,clientY:r.y+(1+z)*r.height/2,preventDefault(){}});
 pad.onpointerdown(touch(0));
 const observer=new MutationObserver(()=>{});
 for(const target of [link,btn])observer.observe(target,{childList:true});
 let clash=0;
 for(let i=1;i<=120;i++){
   const u={...idle(),held:i<=25||i>100};
   step(game,[u,u]);
   if(game.clash)clash++;
   rtt=110+i;
   apply(JSON.parse(JSON.stringify(d)));
   pad.onpointermove(touch(i%2?.6:-.6,.8));
   if(Math.abs(stick[0]-(i%2?.6:-.6))>1e-6||Math.abs(stick[1]-.8)>1e-6)
     throw Error('pad mapping changed at '+i);
   if(!link.textContent.endsWith(rtt+' ms'))throw Error('stale link text');
   if(i>25&&i<92&&btn.textContent!==(Math.ceil((92-i)/3)/10).toFixed(1))throw Error('stale cooldown at '+i);
   changes+=observer.takeRecords().length
 }
 const dragReads=reads;
 dispatchEvent(new Event('resize'));
 pad.onpointermove(touch(0));
 const resizedReads=reads-dragReads;
 pad.onpointerup(touch(0));
 if(stick[0]||stick[1])throw Error('stick release failed');
 pad.onpointerdown(touch(-1));
 const freshReads=reads-dragReads-resizedReads;
 pad.onpointerup(touch(0));
 return {dragReads,resizedReads,freshReads,changes,clash}
}`
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--disable-gpu']})
try{
 for(const ref of process.argv[2]?[process.argv[2],null]:[null]){
  const dir=path.resolve(ref||'.')
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8')
  const src=['import * as T from "./three.js";',read('arena.js'),read('graphics.js'),read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
  const js=buildSync({stdin:{contents:src,resolveDir:dir},bundle:true,write:false,minify:true}).outputFiles[0].text
  const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const u='http://localhost:4651/'
  await p.route(u,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
  await p.goto(u)
  const cdp=await p.context().newCDPSession(p)
  await cdp.send('Performance.enable')
  const layouts=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(v=>v.name==='LayoutCount').value
  const before=await layouts()
  const data=await p.evaluate(()=>window.checkHUD())
  const layoutCount=await layouts()-before
  console.log(ref?'reference':'current',{...data,layoutCount})
  assert(data.clash>=25)
  if(!ref){
   assert.equal(data.dragReads,1)
   assert.equal(data.resizedReads,1)
   assert.equal(data.freshReads,1)
   assert(data.changes<=2)
  }
  await p.close()
 }
}finally{await b.close()}
