// Deterministic actor tests. The software and WebGL paths share the exact
// same mask and rig-local marks. No combat mutations or network calls.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=f=>fs.readFileSync(f,'utf8')
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+`
window.scuffs=(kind)=>{
 const a=duo[0][kind],q=duo[1][kind]
 const marks=b=>b.wear.marks.filter(m=>m.mesh.parent===m.joint&&m.mesh.visible).length
 const palette=b=>b.wear.dyes.flatMap(d=>d.verts.map(([i])=>d.color.getX(i)))
 const base=palette(a),other=palette(q),same=(x,y)=>x.length===y.length&&x.every((v,i)=>v===y[i])
 const stages=[]
 for(const hp of [100,92,70,38,11,100]){
   a.hp=hp;paintInjuries(a)
   stages.push([hp,marks(a),!same(base,palette(a))])
   if(marks(q)||!same(other,palette(q)))throw Error('damage leaked to the mirror fighter')
 }
 actors=[a,q];round=duel([kind,kind]);state={phase:'fight'};time=.5
 Object.assign(a,{hp:100,hit:0,attack:0,jet:0,age:1,duration:0,evade:0,impact:1})
 a.g.rotation.y=0;a.shade.visible=true
 animate(a,1/30)
 const data=a.shade.material.map.image.data,old=data.slice()
 a.g.rotation.y=1.52
 animate(a,1/30)
 const changed=old.filter((v,i)=>v!==data[i]).length
 const alphaCount=old.filter((v,i)=>i%4===3&&v>20).length
 a.pos.y=3;a.flying=!kind;animate(a,1/30)
 const offset=a.shade.position.distanceTo(V(0,0,0))
 const start=performance.now()
 for(let i=0;i<128;i++)castFootprint(a)
 const ms=(performance.now()-start)/128
 return {kind,stages,changed,alphaCount,offset,ms}
}
`
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const url='http://localhost:4541/'
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 for(const kind of [0,1]){
  const report=await p.evaluate(k=>window.scuffs(k),kind)
  console.log(report)
  assert(report.alphaCount>80&&report.changed>60&&report.offset>2)
  let prior=0
  for(const [hp,count,dye] of report.stages){
    if(hp===100)assert(!count&&!dye)
    else{assert(count>prior&&dye);prior=count}
  }
 }
 assert.deepEqual(errors,[])
 console.log('PASS moving shadows, four progressive injury levels, mirror isolation and full recovery')
}finally{await b.close()}
