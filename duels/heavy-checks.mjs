// WebGL work per frame, not throughput. A fixed 30 Hz clock gives each
// renderer the same poses and ignores the host's GPU speed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'

const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.clashProbe=()=>{
 const tier=$('quality');tier.selectedIndex=1;tier.dispatchEvent(new Event('change'));
 if(!renderer.isWebGLRenderer||!compactMode||!dust.visible||!matchMedia('(pointer:coarse)').matches)
  throw Error('Mobile WebGL with ambient dust required');
 const gl=renderer.getContext();
 let compile=0,link=0;
 const originalCompile=gl.compileShader.bind(gl),originalLink=gl.linkProgram.bind(gl);
 gl.compileShader=(...args)=>{compile++;return originalCompile(...args)};
 gl.linkProgram=(...args)=>{link++;return originalLink(...args)};
 let now=1000;latest=last=now;const out=[];
 function one(name){
   now+=1000/30;latest=now;compile=link=0;
   frame(now);
   const {calls,triangles,points}=renderer.info.render;
   out.push({name,t:round?.t??0,calls,triangles,points,compile,link,fx:drawn,
     both:!!round?.players.every(p=>p.jet>0),clash:!!round?.clash})
 }
 one('menu');
 seatNo=0;orbit=0;renderAt=0;round=duel([0,1]);active=true;playing=true;
 state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
 snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
 one('fight');
 for(let t=0;t<58;t++){
   const u={...idle(),key:t===0?5:t===39?1:-1};
   step(round,[u,u]);
   if([0,5,11,14,15,16,17,19,23,26,29,33,38,39,42,47,50,56].includes(t))one('attacks')
 }
 return out
}
`
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{let seed=331;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 const out=await p.evaluate(()=>window.clashProbe())
 console.table(out)
 assert.deepEqual(errors,[])
 assert(out.some(x=>x.fx>=60)&&out.some(x=>x.t===40),'Heavy and projectile frames missing')
 assert(out[0].link>0&&out[0].compile>0,'Shader instrumentation did not observe the menu')
 for(const row of out.slice(2)){
   assert.equal(row.compile,0,'New shader compiled in combat at tick '+row.t);
   assert.equal(row.link,0,'New program linked in combat at tick '+row.t)
 }
 console.log('PASS paired heavy and quick shots, no compilation stalls')
}finally{await browser.close()}
