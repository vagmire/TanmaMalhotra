// WebGL work per frame, not throughput. A fixed 30 Hz clock gives each
// renderer the same poses and ignores the host's GPU speed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'

const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.newProbe=(level)=>{
 const tier=$('quality');tier.selectedIndex=level;tier.dispatchEvent(new Event('change'));
 if(level===1&&(!renderer.isWebGLRenderer||!compactMode))throw Error('Expected compact WebGL');
 const gl=renderer.isWebGLRenderer?renderer.getContext():null;
 let now=3000;latest=last=now;
 const results=[];
 for(const key of [0,1,2,5,3]){
  seatNo=0;orbit=0;renderAt=0;round=duel([2,3]);active=true;playing=true;solo=false;
  if(key===2){round.players[0].x=-2.56;round.players[1].x=2.56}
  state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
  snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);
  let peak=0,frames=0,types=new Set(),calls=0,tris=0;
  for(let t=0;t<60;t++){
    const u={...idle(),key:t===0?key:-1,held:key===0&&t<21};
    step(round,[u,{...u}]);now+=1000/30;latest=now;
    if(t>6&&![9,12,13,14,15,16,18,22,28,36,45,50,55,59].includes(t))continue;
    frame(now);
    if(gl){
      const error=gl.getError();if(error!==0)throw Error("WebGL "+error+" on key "+key+" frame "+t);
      calls=Math.max(calls,renderer.info.render.calls);tris=Math.max(tris,renderer.info.render.triangles)
    }
    for(let i=0;i<drawn;i++){
      const o=fxCache[i];
      for(const v of [...o.position.toArray(),...o.scale.toArray(),...o.quaternion.toArray()])if(!Number.isFinite(v))throw Error('Invalid transform');
      if(!o.material||!o.visible)throw Error('Invisible stamp or missing material');
      if(o.geometry===lightning)types.add('arc');
      if(o.geometry===petal)types.add('leaf');
      if(o.geometry===thorn)types.add('thorn');
    }
    peak=Math.max(peak,drawn);frames++;
  }
  if(!types.has('arc')||!types.has('leaf')||key===5&&!types.has('thorn'))throw Error('Missing art for '+key+' '+[...types].join('/'));
  results.push({level,key,peak,frames,types:[...types],calls,tris})
 }
 return results
}
`
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+hooks
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on("console",m=>{if(["warning","error"].includes(m.type()))console.log(m.text().slice(0,240))})
 await p.addInitScript(()=>{let seed=331;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 for(const level of [3,1])console.table(await p.evaluate(k=>window.newProbe(k),level));
 assert.deepEqual(errors,[])
}finally{await browser.close()}
