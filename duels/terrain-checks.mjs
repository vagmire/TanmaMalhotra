// Isolated scene fixture. Render both maps, dual dives, a reset to Alpine
// and the actual postprocess on a software WebGL2 driver.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync(f,'utf8')
const tests=`
window.drawStage=(id,level)=>{
 $('quality').selectedIndex=level;$('quality').onchange();
 clearFX();snap=true;seatNo=0;solo=false;round=null;renderAt=0;
 const game=duel([1,1],true,0,id);
 active=true;playing=true;
 game.players.forEach((p,i)=>Object.assign(p,{x:game.zones[i].x,z:game.zones[i].z,y:-1.91,swim:true,dive:44,hp:i?38:71}));
 apply({game,me:0,phase:'fight',people:[{name:'Host'},{name:'Guest'}]});
 last=latest=performance.now();frame(last+34);
 let post=false;
 if(level===2){
  renderCinematic(renderer,true);
  post=!!cinematicPost
 }
 return {id:arenaIndex,gpu:!!renderer.isWebGLRenderer,post,shown:actors.every(b=>b.g.visible),
   apertures:[basin.value,secondLake.value].map(v=>v.toArray()),bowl:waterBowl.value.toArray(),
   stone:ringScenery.visible,forest:grovePieces.every(o=>o.visible),
   atlas:fieldMaterial.uniforms.atlas.value===backdrop.texture,
   sky:sky.material.uniforms.classic.value,pixels:backdrop.pixels[512*1024+512],
   res:[renderer.domElement.width,renderer.domElement.height]}
}`
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+tests
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:3})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-420))})
 const url='http://localhost:7678/'
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}));await page.goto(url)
 for(const level of [1,3,2]){
  const stages=[]
  for(const id of [0,1,0]){
   const d=await page.evaluate(([id,level])=>window.drawStage(id,level),[id,level])
   assert(d.shown&&d.atlas&&d.sky===id&&d.stone===!!id&&d.forest===!id,JSON.stringify(d))
   assert(d.gpu===(level!==3)&&d.post===(level===2),JSON.stringify([d,errors]))
   const [x,z,r]=id?[10,6,3.7]:[5,7.55,5.68]
   assert.deepEqual(d.bowl,[x,z,r-.5])
   assert.deepEqual(d.apertures,[[-x,-z,(r-.21)**2],[x,z,(r-.21)**2]])
   stages.push(d.pixels)
   if(id)console.log('Dual divers, tier',level,'canvas',d.res)
  }
  assert(stages[0]===stages[2]&&stages[1]!==stages[0])
 }
 assert.deepEqual(errors,[])
 console.log('PASS both maps, return to forest, two visible underwater Aquoros and correct reflection geometry')
}finally{await browser.close()}
