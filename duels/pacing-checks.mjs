// Exercise adaptive rendering directly. Times in this file are simulated,
// never reported as performance samples. See stress.mjs for real clocks.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.poseProbe=()=>{
 const out=[];
 state={phase:'fight'};round=duel([0,1]);playing=true;solo=false;latest=0;
 round.t=300;snap=true;out.push(poseTime(0,0));snap=false;
 for(let i=1;i<=20;i++)out.push(poseTime(i*33, .033));
 round.t+=18;latest=670;out.push(poseTime(690,.03));
 const unchanged=round.t===318;
 for(let i=1;i<=40;i++)poseTime(690+i*33,.033);
 const limit=poseTime(2100,.033);
 playing=false;const pause=poseTime(2250,.15);
 round.number++;round.t=350;latest=2300;playing=true;const resume=poseTime(2300,.05);
 playing=false;round=state=null;
 return {out,limit,pause,resume,unchanged}
}
window.runBudget=()=>{
 const tier=$('quality');
 tier.selectedIndex=1;tier.onchange();playing=true;
 const interval=1000/30,updates=n=>{for(let i=0;i<n;i++)trackFrame(60,22,interval)};
 const initial=renderer.getPixelRatio();
 if(!renderer.isWebGLRenderer)throw Error('WebGL required for switch test')
 trackFrame(86,35,interval);
 for(let i=0;i<23;i++)trackFrame(33.33,3,interval);
 const afterSingle=renderer.getPixelRatio();
 gestures.set(3,{});updates(48);const held=tier.selectedIndex;
 gestures.clear();updates(24);const fallback=tier.selectedIndex;
 const floor=resolutionFloor;
 updates(192);const low=renderer.getPixelRatio();
 for(let i=0;i<119;i++)trackFrame(33.33,3,interval)
 const first=renderer.getPixelRatio();trackFrame(33.33,3,interval);
 const recovered=renderer.getPixelRatio();
 tier.selectedIndex=1;tier.dispatchEvent(new Event('change'));updates(96);
 const pinned=tier.selectedIndex;
 tier.selectedIndex=3;tier.onchange();playing=false;
 return {initial,afterSingle,held,fallback,floor,low,first,recovered,pinned}
}
window.clashBudget=()=>{
 const tier=$('quality');tier.selectedIndex=1;tier.onchange();
 playing=true;round=duel([0,1]);round.players.forEach(p=>p.jet=1);
 const ratio=()=>renderer.getPixelRatio(),start=ratio();
 for(let i=0;i<7;i++)trackFrame(50,22,1000/30);
 const before=ratio();trackFrame(50,22,1000/30);const early=ratio();
 for(let i=0;i<16;i++)trackFrame(50,22,1000/30);
 const end=ratio();round=null;playing=false;
 return {start,before,early,end}
}
window.checkPass=()=>{
 $('quality').selectedIndex=1;$('quality').onchange();compactMode=true;
 round=duel([0,1]);state={phase:'fight'};actors=[duo[0][0],duo[1][1]];
 for(let j=0;j<3;j++)step(round,[{...idle(),held:true},{...idle(),held:true}]);
 const before=actors.map(b=>b.g.children.length);
 paintCombat();
 const original=fxCache.slice(0,drawn).map(m=>m.geometry);
 const count=drawn;beginPass();
 const groups=Array.from(instanceSets.values()).filter(s=>s.mesh.count);
 const singles=count-fxCache.slice(0,count).filter(o=>!o.visible).length;
 const painted=groups.filter(s=>s.mesh.material===flamePaint&&s.mesh.geometry.attributes.color).reduce((n,s)=>n+s.mesh.count,0);
 const total=groups.reduce((n,s)=>n+s.mesh.count,0);
 finishPass();
 const restored=fxCache.slice(0,count).every((o,i)=>o.visible&&o.geometry===original[i])&&groups.every(s=>!s.mesh.visible&&!s.mesh.count);
 return {count,groups:groups.length,total,singles,restored,painted}
}
`
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 const clock=await p.evaluate(()=>window.poseProbe())
 assert(clock.unchanged&&clock.out.every((v,i)=>!i||v>clock.out[i-1]&&v-clock.out[i-1]<.036))
 assert.equal(clock.pause,318/30);assert.equal(clock.limit,318/30+.9);assert.equal(clock.resume,350/30)
 console.log('PASS independent animation timing through a packet gap, jitter, silence cap, pause and new round')
 const a=await p.evaluate(()=>window.runBudget())
 assert.equal(a.initial,a.afterSingle);assert.equal(a.held,1);assert.equal(a.fallback,3)
 assert.equal(a.low,a.floor);assert.equal(a.first,a.low);assert(a.recovered>a.low);assert.equal(a.pinned,1)
 console.log('PASS resolution hysteresis, gesture safety, auto fallback and manual override',a)
 const r=await p.evaluate(()=>window.clashBudget())
 assert(r.start===r.before&&r.early<r.start&&r.end===r.early)
 console.log('PASS early dual-cast adjustment without repeated resizes',r)
 const m=await p.evaluate(()=>window.checkPass())
 assert.equal(m.painted,8,'batch all eight flame tongues while preserving their vertex colours')
 assert(m.total>m.groups&&m.singles+m.total===m.count&&m.restored)
 assert.deepEqual(errors,[])
 console.log('PASS clash batching and restoration',m)
}finally{await b.close()}
