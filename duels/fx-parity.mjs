// Compare complete transform sequences with an earlier checkout. This is
// deterministic geometry validation. Do not use these stepped frames as FPS.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
assert(process.argv[2],'Supply a reference duels directory')
const hooks=`
window.spellProbe=()=>{
 const out=[];
 let now=5000,peak=0,overflow=0;
 renderer.render=()=>{};
 for(const key of [0,5,1,2]){
   const g=duel([0,1],false,0,0);
   if(key===2){g.players[0].x=-2.6;g.players[1].x=2.6}
   round=null;active=true;playing=true;solo=false;seatNo=1;
   apply({phase:'fight',game:g,me:1,people:[{name:'Host'},{name:'Peer'}]});
   resetView();clearFX();renderAt=0;last=latest=now;snap=true;seen=0;
   for(let t=0;t<52;t++){
     const u={...idle(),key:t===0?key:-1,held:key===0&&t<25};
     step(g,[u,u]);latest=now+=1000/30;
     frame(now);
     peak=Math.max(peak,drawn);
     if(typeof reserveFX!=='undefined'&&drawn>reserveFX.length)overflow++;
     const transforms=[]
     for(let j=0;j<drawn;j++){
       const o=fxCache[j];
       if(!o.visible)throw Error('active stamp hidden')
       transforms.push([o.geometry.attributes.position.count,o.material.type,
         ...o.position.toArray(),...o.scale.toArray(),...o.quaternion.toArray()])
     }
     out.push(transforms)
   }
   if(!g.stats.every(s=>s.uses>0))throw Error('expected both attacks')
 }
 return {out,peak,overflow}
}`
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu','--disable-webgl']})
try{
 let before
 for(const dir of [process.argv[2],process.cwd()]){
   const read=f=>fs.readFileSync(path.join(dir,f),'utf8')
   const src=['import * as T from "./three.js"',read('arena.js'),read('graphics.js'),read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
   const js=buildSync({stdin:{contents:src,resolveDir:path.resolve(dir)},bundle:true,minify:true,write:false}).outputFiles[0].text
   const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
   const u='http://localhost:4648/'
   await p.route(u,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
   await p.goto(u)
   const {out,peak,overflow}=await p.evaluate(()=>window.spellProbe())
   if(before){
     for(let i=0;i<out.length;i++)assert.deepEqual(out[i],before[i],'Mismatch at frame '+i)
     assert.equal(overflow,0)
     console.log('PASS',out.length,'paired attack frames,',out.reduce((n,x)=>n+x.length,0),'matching transforms, peak stamps',peak)
   }
   before=out
   await p.close()
 }
}finally{await b.close()}
