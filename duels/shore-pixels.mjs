// Use two passes from one locked frame. Only the swimmer's visibility
// changes. Count screen pixels influenced by that fighter in the real arena.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync(f,'utf8')
const tests=`
window.shorePose=(id,level,edge,side,mode)=>{
 if($('quality').selectedIndex!==level){$('quality').selectedIndex=level;$('quality').onchange()}
 clearFX();snap=true;seatNo=1;solo=false;round=null;renderAt=0;
 const game=duel([0,1],false,0,id),pool=game.zones[side];
 game.t=43;active=true;playing=true;
 const x=pool.x,z=pool.z+edge*(pool.r-.86),sign=side?1:-1;
 const [p,q]=game.players;
 Object.assign(p,{x:x-sign*8,z,angle:sign*pi/2});
 Object.assign(q,{x,z,y:-1.6,swim:true,dive:44,angle:-sign*pi/2});
 apply({game,me:1,phase:'fight',people:[{name:'Vulkar'},{name:'Aquoro'}]});
 resetView();mapView=!!mode;
 const b=duo[1][1];
 b.paddle=1;b.stroke=0;
 last=latest=performance.now();frame(last+34);
 const canvas=renderer.domElement,w=canvas.width,h=canvas.height;
 function capture(visible){
   b.g.visible=visible;
   beginPass();
   try{renderer.render(scene,camera)}finally{finishPass()}
   if(renderer.software)return canvas.getContext('2d').getImageData(0,0,w,h).data;
   const gl=renderer.getContext(),out=new Uint8Array(4*w*h);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
   return out
 }
 const blank=capture(false),full=capture(true);
 let changed=0,covered=0;
 const marker=$('you').getBoundingClientRect();
 for(let i=0;i<full.length;i+=4){
  if(Math.abs(full[i]-blank[i])+Math.abs(full[i+1]-blank[i+1])+Math.abs(full[i+2]-blank[i+2])>18){
   changed++;
   const x=((i/4)%w+.5)*innerWidth/w,y=(Math.floor(i/4/w)+.5)/h;
   const screenY=(renderer.software?y:1-y)*innerHeight;
   if(x>=marker.left&&x<marker.right&&screenY>=marker.top&&screenY<marker.bottom)covered++;
  }
 }
 return {level,id,side,mode,edge,w,h,covered,changed,perM:Math.round(changed*1e6/(w*h)),
  gpu:!!renderer.isWebGLRenderer,swimming:b.swim,alive:b.hp,visible:b.g.visible}
}`
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+tests
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-420))})
 const url='http://localhost:7678/'
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}));await page.goto(url)
 const summary=[]
 for(const level of [3,1])for(const id of [0,1])for(const side of [1,0])for(const mode of [0,1])for(const edge of [1,0,-1]){
  const d=await page.evaluate(args=>window.shorePose(...args),[id,level,edge,side,mode])
  assert(d.swimming&&d.alive===100&&d.visible&&d.gpu===(level===1),JSON.stringify(d))
  console.log(JSON.stringify(d))
  if(process.env.QA_SHOTS&&side===1&&!mode&&edge!==-1)
   await page.screenshot({path:process.env.QA_SHOTS+'/shore-'+[level,id,edge].join('-')+'.png'})
  summary.push(d)
 }
 assert.deepEqual(errors,[])
 assert(summary.every(d=>d.changed>0))
 let lowest=1
 for(const x of summary.filter(d=>d.edge!==0)){
  const center=summary.find(d=>d.edge===0&&d.mode===x.mode&&d.side===x.side&&d.id===x.id&&d.level===x.level)
  lowest=Math.min(lowest,x.perM/center.perM)
 }
 console.log('Minimum shoreline / center ratio',lowest,'marker overlaps',Math.max(...summary.map(d=>d.covered)))
 assert(lowest>.7)
 assert(summary.every(d=>d.covered===0),"player indicator covers Aquoro")
}finally{await browser.close()}
