// Deterministic callback timing and canvas lifecycle regression. This is
// not an FPS benchmark. Real-time draw statistics come from stress.mjs.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const read=name=>fs.readFileSync(name,'utf8')
const source=['import * as T from "./three.js";',read('arena.js'),read('graphics.js'),
 read('client.js').replaceAll('requestAnimationFrame(frame)',''),
 `window.checkCadence=()=>{
 const measured=[],warnings=[];
 const tier=$('quality');tier.selectedIndex=3;tier.onchange();
 round=duel([0,1]);state={phase:'fight',people:[{name:'A'},{name:'B'}]};playing=active=true;
 show('home',false);show('hud',true);display();snap=true;
 let draws=0,clears=0,resize=0,painted=false;
 const real=renderer.render.bind(renderer),ratio=renderer.setPixelRatio.bind(renderer);
 renderer.render=(...args)=>{painted=true;draws++};
 renderer.setPixelRatio=(...args)=>{if(painted)clears++;resize++;ratio(...args)};
 for(const hz of [30,60,120]){
  const step=1000/hz;
  last=latest=5000;renderAt=0;draws=0;
  for(let n=0;n<hz*3;n++){
    painted=false;
    const jitter=hz===30&&n%2?-3:0;
    frame(5000+n*step+jitter)
  }
  measured.push(draws)
 }
 // Submit actual images while dual attacks force a resolution adjustment.
 painted=false;tier.onchange();resize=0;clears=0;
 renderer.render=(...args)=>{real(...args);painted=true};
 last=latest=10000;renderAt=0;let black=0;
 for(let n=0;n<16;n++){
   const u={...idle(),held:true};
   step(round,[u,u]);painted=false;
   frame(10050+50*n);
   const el=renderer.domElement;
   const rgb=el.getContext('2d').getImageData(0,0,1,1).data;
   if(!(rgb[0]|rgb[1]|rgb[2]))black++
 }
 return {measured,resize,clears,black}
}`].join('\n')
const js=buildSync({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu','--disable-webgl']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const url='http://localhost:4650/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 const result=await p.evaluate(()=>window.checkCadence())
 console.log(result)
 assert.deepEqual(result.measured,[90,90,90])
 assert.equal(result.resize,1);assert.equal(result.clears,0);assert.equal(result.black,0)
}finally{await b.close()}
