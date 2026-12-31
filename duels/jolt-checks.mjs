// Run in duels/ with Chromium. By default load the pinned CDN build.
// JOLT_LOCAL may point to the same npm dist file for an offline run.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const read=f=>fs.readFileSync(f,'utf8')
const hooks=`
window.slab={
 status:()=>shatteredStone.status,
 begin(){
  auth={};solo=false;
  apply({game:duel([0,1]),people:[{name:'Host',kind:0},{name:'Guest',kind:1}],me:0,phase:'fight'});
  shatteredStone.tick(1/30,round,true)
 },
 failSafe(){
  for(let i=0;i<30;i++)step(round,[{...idle(),held:true},{...idle(),held:true}]);
  return [round.t,round.players.every(v=>v.jet>0),shatteredStone.meshes.length]
 },
 async impactTest(){
  const s=shatteredStone;
  const wait=async()=>{
   for(let i=0;i<400&&s.pending;i++)await new Promise(r=>setTimeout(r,1));
   if(s.pending||s.status!=='ready')throw Error('Physics worker timed out')
  };
  const tick=async()=>{s.tick(1/30,round,true);await wait()};
  const count=()=>s.meshes.filter(o=>o.visible).length;
  const e={id:45,k:5,i:0,x:0,z:0,t:round.t};
  round.events.push(e);
  const before=JSON.stringify(round);
  frame(performance.now()+50);await wait();
  const first=count();
  const heights=[];
  for(let i=0;i<46;i++){
   if(count())heights.push(s.meshes[0].position.y);
   await tick()
  }
  const expired=count()===0;
  const unchanged=JSON.stringify(round)===before;
  for(let i=0;i<10;i++)s.impact(e,round);
  await tick();
  const peak=count();
  s.reset();await tick();
  const dry=count();
  const pool=round.zones.find(o=>o.type==='lake');
  s.impact({...e,x:pool.x,z:pool.z},round);await tick();
  const submerged=count();
  round.players[0].vx=20;
  round.events.length=0;
  s.impact({...e,k:8},round);await tick();
  const water=count();
  s.tick(1/30,round,true);clearFX();await wait();
  return {first,heights,expired,unchanged,peak,dry,submerged,water,reset:count()===0}
 }
}
`
const source='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--disable-gpu'],
 proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
try{
 for(const fault of [false,true]){
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,ignoreHTTPSErrors:true})
  const errors=[];let requests=0
  page.on('pageerror',e=>errors.push(e.message))
  const url='http://localhost:4566/'
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
  await page.route('https://cdn.jsdelivr.net/npm/jolt-physics@*/**',r=>{
   requests++;
   if(fault)return r.abort()
   if(process.env.JOLT_LOCAL)return r.fulfill({path:process.env.JOLT_LOCAL,headers:{'Access-Control-Allow-Origin':'*'}})
   return r.continue()
  })
  await page.goto(url)
  assert.equal(await page.evaluate(()=>window.slab.status()),'idle')
  assert.equal(requests,0)
  await page.evaluate(()=>window.slab.begin())
  await page.waitForFunction(()=>['ready','off'].includes(window.slab.status()))
  assert.equal(await page.evaluate(()=>window.slab.status()),fault?'off':'ready')
  assert.equal(requests,1)
  if(fault){
   assert.deepEqual(await page.evaluate(()=>window.slab.failSafe()),[30,true,0])
   console.log('PASS no menu fetch, blocked CDN leaves normal combat active')
  }else{
   const r=await page.evaluate(()=>window.slab.impactTest())
   assert.equal(r.first,8);assert.equal(r.peak,12);assert.equal(r.water,4)
   assert.equal(r.dry,0);assert.equal(r.submerged,0)
   assert(r.expired&&r.unchanged&&r.reset)
   const y=r.heights
   assert(Math.min(...y)>0&&Math.max(...y)>1)
   assert(y.some((v,i)=>i>0&&y[i-1]>v&&v<.31&&y[i+1]>v),'floor bounce')
   console.log('PASS Jolt WASM, game event, bounce, 12-body cap, lake exclusion, water knockback, expiry, reset and isolated game state')
  }
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
