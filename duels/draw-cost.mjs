// Alternate two builds on the same machine. This compares CPU draw cost at
// fixed resolution. Deliberately excludes compositor pacing and network time.
// Pass a directory containing the older client, graphics and HTML as argv[2].
import {chromium} from 'playwright'
import fs from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
import path from 'node:path'
assert(process.argv[2],'Supply a reference duels directory')
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu','--disable-webgl']})
const hooks=`
let probeClock=1000, renderSamples=[];
const probeDraw=renderer.render.bind(renderer);
renderer.render=(...args)=>{
 const start=performance.now(); probeDraw(...args);
 renderSamples.push(performance.now()-start);
};
window.probe=heavy=>{
 if(!renderer.software)throw Error('Expected the CPU path');
 renderer.setPixelRatio(.82);
 resolutionFloor=resolutionLimit=.82;
 latest=last=probeClock;seatNo=0;orbit=0;renderAt=0;round=duel([0,1]);active=true;playing=true;
 state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
 snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
 function advance(){probeClock+=1000/30;latest=probeClock;frame(probeClock)}
 advance();renderSamples=[];
 for(let t=0;t<(heavy?42:25);t++){
   const u={...idle(),key:heavy&&t===0?5:-1,held:!heavy,z:!heavy&&t>12?.6:0};
   step(round,[u,u]);advance();
   if(!heavy&&!round.clash)throw Error('Missing clash');
 }
 const c=renderer.domElement;
 if(c.width!==692||c.height!==319)throw Error('Wrong resolution');
 return renderSamples
}`
try{
 const pages=[]
 for(const dir of [process.argv[2],process.cwd()]){
  const read=n=>fs.readFileSync(path.join(dir,n),'utf8')
  const source=['import * as T from "./three.js"',read('arena.js'),read('graphics.js'),read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
  const js=buildSync({stdin:{contents:source,resolveDir:path.resolve(dir)},bundle:true,minify:true,write:false}).outputFiles[0].text
  const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  await p.addInitScript(()=>{let seed=331;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
  const url='http://localhost:4568/'
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
  await p.goto(url)
  pages.push(p)
 }
 for(const heavy of [false,true]){
  const results=[[],[]]
  for(let j=0;j<7;j++)for(const i of j%2?[1,0]:[0,1]){
   const times=await pages[i].evaluate(flag=>window.probe(flag),heavy)
   assert.equal(times.length,heavy?42:25)
   if(j>0)results[i].push(...times)
  }
  console.log(JSON.stringify({type:heavy?'heavy':'clash',stats:results.map((d,i)=>{
    d.sort((a,b)=>a-b)
    return {version:i?'current':'reference',frames:d.length,medianMs:+d[Math.floor(d.length*.5)].toFixed(2),p95Ms:+d[Math.floor(d.length*.95)].toFixed(2)}
  })}))
 }
}finally{await b.close()}
