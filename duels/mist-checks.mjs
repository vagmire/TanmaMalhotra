// Fast 3D must depth-test steam against the same pixels used by fighters.
// Place a foreground surface between the camera and a combat puff, then
// move the puff in front of the surface. The camera never moves.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.probeMist=()=>{
 if(!renderer.software)throw Error('Expected Fast 3D');
 const canvas=renderer.domElement,ctx=canvas.getContext('2d');
 camera.position.set(0,9,0);camera.lookAt(0,9,-10);
 const panel=obj(scene,new T.PlaneGeometry(6,6),light(0x19559e),0,9,-5);
 const puff=obj(scene,fxBall,mistMat,0,9,-10);
 puff.scale.set(1.4,1.15,1.1);
 const paint=()=>{
   renderer.render(scene,camera);
   return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer)
 };
 puff.visible=false;const base=paint();
 puff.visible=true;const behind=paint();
 puff.position.z=-3;const front=paint();
 const diff=data=>data.reduce((n,c,j)=>n+(c!==base[j]),0);
 return {behind:diff(behind),front:diff(front),width:canvas.width,height:canvas.height}
}
`
const src=['import * as T from "./three.js"',read('arena.js'),read('graphics.js'),read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu','--disable-webgl']})
try{
 const page=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const url='http://localhost:4568/'
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await page.goto(url)
 const result=await page.evaluate(()=>window.probeMist())
 console.log(result)
 assert.equal(result.behind,0,'A fully occluded puff must not tint the foreground')
 assert(result.front>1000,'Foreground steam is missing')
}finally{await b.close()}
