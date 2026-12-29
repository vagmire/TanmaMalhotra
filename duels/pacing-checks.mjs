// Exercise adaptive rendering directly. Times in this file are simulated,
// never reported as performance samples. See stress.mjs for real clocks.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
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
 const total=groups.reduce((n,s)=>n+s.mesh.count,0);
 finishPass();
 const restored=fxCache.slice(0,count).every((o,i)=>o.visible&&o.geometry===original[i])&&groups.every(s=>!s.mesh.visible&&!s.mesh.count);
 return {count,groups:groups.length,total,singles,restored}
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
 const a=await p.evaluate(()=>window.runBudget())
 assert.equal(a.initial,a.afterSingle);assert.equal(a.held,1);assert.equal(a.fallback,3)
 assert.equal(a.low,a.floor);assert.equal(a.first,a.low);assert(a.recovered>a.low);assert.equal(a.pinned,1)
 console.log('PASS resolution hysteresis, gesture safety, auto fallback and manual override',a)
 const m=await p.evaluate(()=>window.checkPass())
 assert(m.total>m.groups&&m.singles+m.total===m.count&&m.restored)
 assert.deepEqual(errors,[])
 console.log('PASS clash batching and restoration',m)
}finally{await b.close()}
