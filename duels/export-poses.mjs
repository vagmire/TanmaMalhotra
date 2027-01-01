// Run from the game source directory with node export-poses.mjs poses.json.
// Exports [Vulkar, Aquoro, Voltra, Briar] facing +Z, Y up, world-space xyz and linear RGB.
import {readFileSync, writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const read=name=>readFileSync(name,'utf8')
const code=['import * as T from "./three.js"',read('arena.js'),read('graphics.js'),
 read('client.js').replaceAll('requestAnimationFrame(frame)',''),`
window.exportPoses=()=>{
 actors=[duo[0][0],duo[1][1],beast(2),beast(3)]
 round=duel([0,1]);round.players.push(fighter(0,2),fighter(1,3))
 state={phase:'fight'}
 time=1.684
 return actors.map(b=>{
   Object.assign(b,{hp:100,hit:0,attack:0,jet:0,impact:10,age:10,duration:0,evade:0})
   b.g.position.set(0,0,0)
   b.g.rotation.set(0,0,0)
   // Settle the idle joints at the fixed time used by the cover portraits.
   for(let j=0;j<(b.i?5:30);j++)animate(b,1/30)
   b.g.updateMatrixWorld(true)
   const meshes=[]
   b.g.traverseVisible(m=>{
     if(!m.isMesh)return
     const g=m.geometry.clone().applyMatrix4(m.matrixWorld)
     const {position,normal,color}=g.attributes
     const iris=lenses.includes(m.material)
     meshes.push({
       position:Array.from(position.array),normal:Array.from(normal.array),
       color:color?Array.from(color.array):null,index:g.index?Array.from(g.index.array):null,
       iris,xy:iris?Array.from(m.geometry.attributes.position.array):null,mat:m.material.color?.toArray()
     })
   })
   if(!meshes.length||meshes.some(m=>!m.position.every(Number.isFinite)||!m.normal.every(Number.isFinite)
      ||m.index?.some(i=>i>=m.position.length/3)))throw Error('Invalid pose geometry')
   return meshes
 })
}`].join(';\n')
const js=buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:820,height:600}})
 const url='http://localhost:4587/'
 const errors=[]
 page.on('pageerror',e=>errors.push(e))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await page.goto(url)
 if(errors.length)throw errors[0]
 const poses=await page.evaluate(()=>JSON.stringify(window.exportPoses()))
 const file=process.argv[2]||'poses.json'
 writeFileSync(file,poses)
 console.log(file,JSON.parse(poses).map(meshes=>meshes.length),'meshes')
}finally{await browser.close()}
