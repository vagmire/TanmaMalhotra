import {chromium} from 'playwright'
import fs from 'node:fs'
import {buildSync} from 'esbuild'
const read=f=>fs.readFileSync(f,'utf8')
const mode=+(process.env.TIER??3),seconds=+(process.env.SECONDS_TEST??15)
const launch={executablePath:process.env.CHROMIUM||undefined,args:process.env.NO_GPU==='1'?['--disable-webgl','--disable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}
const b=await chromium.launch(launch)
try{
const width=+(process.env.WIDTH||760),height=+(process.env.HEIGHT||390)
const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const code='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js')+`
window.draws=[];window.checkState=()=>[state?.phase,round?.t,renderer.getPixelRatio(),renderer.software||false,renderer.info?.render.calls,renderer.info?.render.triangles];
window.launchBench=kind=>{
 select(kind);
 const original=renderer.render.bind(renderer);
 renderer.render=(...args)=>{
   const start=performance.now();
   original(...args);
   if(playing)window.draws.push([performance.now(),performance.now()-start])
 };
 startSolo();intro=0;
}
`
const js=buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false,minify:!process.env.PROFILE}).outputFiles[0].text
await p.route('http://localhost:4568/',r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
await p.goto('http://localhost:4568/')
console.log('default',await p.locator('#quality').inputValue())
if(mode>=0)await p.selectOption('#quality',{index:mode})
await p.selectOption('#level',{index:0})
await p.evaluate(k=>window.launchBench(k),+(process.env.KIND||0));await p.waitForTimeout(1600)
let dev
if(process.env.PROFILE){dev=await p.context().newCDPSession(p);await dev.send('Profiler.enable');await dev.send('Profiler.start')}
const a=await p.evaluate(()=>{window.draws=[];return window.checkState()})
await p.waitForTimeout(seconds*1000)
const [draws,z]=await p.evaluate(()=>[window.draws,window.checkState()])
if(dev){
 const {profile}=await dev.send('Profiler.stop')
 console.log('samples',profile.samples.length,profile.nodes.sort((a,b)=>b.hitCount-a.hitCount).slice(0,10).map(n=>[n.callFrame.functionName,n.hitCount]))
}
const elapsed=draws.at(-1)[0]-draws[0][0],times=draws.slice(1).map((v,i)=>v[0]-draws[i][0]).sort((x,y)=>x-y),pct=(a,n)=>a[Math.floor(n*a.length)]
const cost=draws.map(v=>v[1]).sort((x,y)=>x-y)
console.log(JSON.stringify({width,height,a,z,intervals:times.length,elapsed,fps:times.length*1000/elapsed,p50:pct(times,.5),p95:pct(times,.95),worst:times.at(-1),draw50:pct(cost,.5),draw95:pct(cost,.95),errors}))
if(a[0]!=='fight'||z[0]!=='fight'||errors.length)process.exitCode=1
}finally{await b.close()}
