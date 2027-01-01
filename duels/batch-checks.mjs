// Compare the same animation frame with and without compact joint batching.
// GPU synchronization here is for pixel validation only and never runs in play.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=file=>fs.readFileSync(file,'utf8')
const source=read('graphics.js').replace('  queueRig(b);','  if(!unbatched)queueRig(b);')
const hooks=`
let unbatched=false;
window.inspectBatches=()=>{
 trackFrame=()=>{}; // Keep both draws at the same backing resolution.
 const tier=$('quality');tier.selectedIndex=1;tier.dispatchEvent(new Event('change'));
 if(!renderer.isWebGLRenderer||!compactMode)throw Error('Mobile WebGL required');
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const pixels=new Uint8Array(w*h*4),reference=new Uint8Array(w*h*4);
 let now=1000;latest=last=now;
 const data=[];
 frame(now+=1000/30);
 for(const picks of [[0,1],[1,0],[1,1],[0,0]]){
   seatNo=0;orbit=0;renderAt=0;round=duel(picks);active=true;playing=true;
   state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
   snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
   for(const hp of [19,100]){
    const u={...idle(),held:true};
    step(round,[u,u]);
    for(const p of round.players)p.hp=hp;
    latest=now+=1000/30;renderAt=0;frame(now);
    const {calls,triangles}=renderer.info.render;
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const counts=actors.map(b=>mobileRigs.get(b)?.parts.length||0);
    unbatched=true;
    beginPass();
    try{renderer.render(scene,camera)}finally{finishPass();unbatched=false}
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,reference);
    let changed=0,maxDiff=0;
    for(let j=0;j<pixels.length;j+=4){
     const delta=Math.max(Math.abs(pixels[j]-reference[j]),Math.abs(pixels[j+1]-reference[j+1]),Math.abs(pixels[j+2]-reference[j+2]));
     if(delta>2)changed++;
     maxDiff=Math.max(maxDiff,delta);
    }
    data.push({picks:picks.join(),hp,joints:counts.join(),calls,before:renderer.info.render.calls,triangles,unpacked:renderer.info.render.triangles,changed,maxDiff,pixelCount:w*h,glError:gl.getError()})
   }
 }
 return data
}
`
const src=['import * as T from "./three.js";',read('arena.js'),source,read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 if(process.env.WEBGL1==='1')await p.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(name,...args){
     return name==='webgl2'?null:get.call(this,name,...args)
   }
 })
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,480))})
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 await p.selectOption('#quality',{index:1})
 if(process.env.WEBGL1==='1')assert.equal(await p.evaluate(()=>document.querySelector('canvas').getContext('webgl')?.getParameter(7938).startsWith('WebGL 1')),true)
 const rows=await p.evaluate(()=>window.inspectBatches())
 console.table(rows)
 assert.deepEqual(errors,[])
 for(const row of rows){
  assert.equal(row.glError,0)
  assert.equal(row.triangles,row.unpacked)
  assert(row.calls<row.before-15)
  assert(row.changed/row.pixelCount<.0002)
 }
 console.log('PASS joint palette, all fighter pairings with damage and recovery')
}finally{await browser.close()}
