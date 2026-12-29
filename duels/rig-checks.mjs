import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=n=>fs.readFileSync(n,'utf8')
const code='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+`
window.rigCheck=kind=>{
 const b=duo[0][kind];
 actors=[b,duo[1][1-kind]];round=duel([kind,1-kind]);state={phase:'fight'};time=.6;
 Object.assign(b,{hp:100,hit:0,attack:0,jet:0,impact:10,age:10,duration:0,evade:0});
 const joints=kind?[b.fan,b.legs[1],b.legs[3]]:[...b.sails,...b.paws];
 const parts=joints.flatMap(j=>j.children.filter(m=>m.isMesh).flatMap(m=>[m.geometry,reducedBodies.get(m.geometry)]));
 const meshes=parts.map(g=>({array:g.attributes.position.array,moved:false}));
 let maxDrift=0,walkLift=0,bad=0,opening=0;
 for(const pose of ['idle','walk','flightOrSwim','attack'])for(let i=0;i<96;i++){
   time+=1/30;
   const wet=pose==='flightOrSwim'||pose==='attack';
   b.swim=!!kind&&wet;b.flying=!kind&&wet;b.v.set(pose==='walk'?5:0,0,pose==='walk'?4:0);
   if(pose==='attack'){
     if(kind){b.pos.y=-1.6;Object.assign(round.players[0],{dive:15,exposed:true})}
     Object.assign(b,{move:1,age:.056,duration:.35})
   }
   animate(b,1/30);b.g.updateMatrixWorld(true);
   b.g.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))bad++});
   if(pose==='attack')opening=Math.max(opening,b.jaw.rotation.x);
   for(const {foot} of b.stride){
     const y=foot.getWorldPosition(V()).y-.203;
     if(pose==='idle')maxDrift=Math.max(maxDrift,Math.abs(y));
     if(pose==='walk')walkLift=Math.max(walkLift,y)
   }
   for(const m of meshes){
     if(!m.array.every(Number.isFinite))bad++;
     if(!m.bind)m.bind=m.array.slice();
     if(!m.moved)m.moved=m.array.some((x,j)=>Math.abs(x-m.bind[j])>.001)
   }
 }
 return {kind,bad,maxDrift,walkLift,opening,moved:meshes.filter(m=>m.moved).length}
}
`
const js=buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const url='http://localhost:4587/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 for(const kind of [0,1]){
   const r=await p.evaluate(i=>window.rigCheck(i),kind)
   assert.equal(r.bad,0)
   assert.equal(r.moved,kind?6:8)
   assert(r.maxDrift<.005&&r.walkLift>.2&&r.opening>.4)
   console.log('PASS',r)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
