// Same-frame mobile WebGL comparisons. GPU readback is confined to QA.
// The reference submits each elemental spell, glow and steam puff separately.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=file=>fs.readFileSync(file,'utf8')
const source=read('graphics.js').replace('function queueInstance(o){','function queueInstance(o){if(referenceDraw&&(o.material.userData.elementLight||o.material.transparent))return;')
assert(source.includes('if(referenceDraw&&'))
const hooks=`
let referenceDraw=false;
window.mobileProbe=()=>{
 trackFrame=()=>{};
 const tier=$('quality');tier.selectedIndex=1;tier.dispatchEvent(new Event('change'));
 if(!renderer.isWebGLRenderer||!compactMode)throw Error('Mobile WebGL required');
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const pixels=new Uint8Array(w*h*4),reference=new Uint8Array(w*h*4);
 const read=dest=>gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dest);
 let now=1000;latest=last=now;frame(now+=1000/30);
 const data=[],warm=instanceSets.size;
 for(const mode of ['clash','heavy','volcano']){
   const heavy=mode!=='clash';
   seatNo=0;orbit=0;renderAt=0;round=duel(mode==='volcano'?[0,0]:[0,1]);active=true;playing=true;
   state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
   snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
   latest=now+=1000/30;frame(now);
   for(let t=1;t<=26;t++){
    const u={...idle(),key:heavy&&t===1?5:-1,held:!heavy,z:t>10&&!heavy?.43:0};
    step(round,[u,u]);
    if(!(heavy?[12,18,24]:[2,11,20]).includes(t))continue;
    latest=now+=1000/30;renderAt=0;frame(now);
    const {calls,triangles}=renderer.info.render;
    read(pixels);
    const mists=fxCache.slice(0,drawn).filter(o=>o.material===mistMat).length;
    const lights=fxCache.slice(0,drawn).filter(o=>o.material.userData.elementLight).length;
    referenceDraw=true;
    beginPass();
    try{renderer.render(scene,camera)}finally{finishPass();referenceDraw=false}
    read(reference);
    let changed=0,maxDiff=0;
    for(let j=0;j<pixels.length;j+=4){
     const delta=Math.max(Math.abs(pixels[j]-reference[j]),Math.abs(pixels[j+1]-reference[j+1]),Math.abs(pixels[j+2]-reference[j+2]));
     if(delta>2)changed++;maxDiff=Math.max(maxDiff,delta)
    }
    data.push({name:mode,t,calls,full:renderer.info.render.calls,triangles,raw:renderer.info.render.triangles,
      mists,lights,changed,maxDiff,pixelCount:w*h,glError:gl.getError(),newGroups:instanceSets.size-warm})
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
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,480))})
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 const rows=await p.evaluate(()=>window.mobileProbe())
 console.table(rows)
 assert.deepEqual(errors,[])
 for(const row of rows){
  assert.equal(row.glError,0)
  assert.equal(row.raw,row.triangles)
  assert(row.calls<row.full&&row.lights>0)
  assert(row.changed/row.pixelCount<.0002)
  assert.equal(row.newGroups,0)
 }

 assert(rows.some(r=>r.name==='clash'&&r.mists===7&&r.calls<50))
 assert(rows.some(r=>r.name==='volcano'&&r.t===24&&r.calls<60))
 console.log('PASS elemental tint, ordered transparent batches and geometry parity')
}finally{await browser.close()}
