// Exercise the shipped animation, combat, HUD and frame loop on a real clock.
// Only the input source and deterministic spawn seed change in the test bundle.
import {chromium,webkit} from 'playwright'
import fs from 'node:fs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync(f,'utf8')
const width=+(process.env.WIDTH||844),height=+(process.env.HEIGHT||390)
const seconds=+(process.env.DURATION||12),gpu=process.env.GPU==='1'
const profile=process.env.PROFILE==='1',tier=+(process.env.TIER??-1)
const client=read('client.js').replace('Date.now()%3','0')
 .replace("const ai=botInput(round,$('level').selectedIndex,brain);","const ai=drive(1);")
 .replace('let u=input();if(u.key>=0)pending.shift();step(round,[u,ai])','let u=drive(0);step(round,[u,ai]);checkBurstTick()')
 .replace('function frame(now){','function frame(now){window.started=performance.now();')
assert(client.includes('let u=drive(0)'))
const code='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+client+`
let records=[],resizes=0,burstTicks=0;
function drive(i){
 const t=round.t%330;
 // Warm the scene, then clash twice, once at rest and once while moving.
 // Heavy attacks and quick shots are cast by both players on the same tick.
 // Each cast runs past the last pulse. Release during recovery and
 // re-press for the moving clash. Never blend cooldown frames into it.
 const held=t>=36&&t<72||t>=245&&t<281;
 const z=t>=78&&t<108?.6:t>=114&&t<144?-.6:t>=240&&t<285?.45:0;
 const key=t===129?5:t===172||t===216?1:t===293?7:-1;
 return {x:0,z,key,held}
}
function checkBurstTick(){
 const t=(round.t-1)%330;
 if(round.rest||round.winner!==null)return;
 const offset=t>=245?t-245:t-36;
 if(offset<0||offset>=36)return;
 const active=offset<25;
 if(round.players.some(p=>!!p.jet!==active))throw Error('unexpected channel at tick '+round.t);
 if(active)burstTicks++
}
window.begin=()=>{
 const render=renderer.render.bind(renderer);
 const ratio=renderer.setPixelRatio.bind(renderer);
 renderer.setPixelRatio=(...a)=>{resizes++;return ratio(...a)};
 renderer.render=(...args)=>{
  const start=performance.now();
  render(...args);
  const end=performance.now();
  if(!round)return;
  const ps=round.players;
  records.push({ms:end,t:round.t,draw:end-start,js:start-window.started,fx:drawn,
   both:ps.every(p=>p.jet>0),clash:!!round.clash,heavy:round.t%330>=129&&round.t%330<171,
   width:renderer.domElement.width,height:renderer.domElement.height,
   calls:renderer.info?.render.calls,triangles:renderer.info?.render.triangles,resizes});
 };
 startSolo();intro=0
};
window.fetchRun=()=>({records,burstTicks,stats:round.stats,phase:state.phase,mode:$('quality').value,software:!!renderer.software})
`
const js=buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false,minify:!profile}).outputFiles[0].text
const useWebKit=process.env.WEBKIT==='1'
if(useWebKit)assert(!profile,'Profiler requires Chromium')
const b=useWebKit?await webkit.launch({executablePath:process.env.WEBKIT_BIN||undefined}):await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:gpu?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl','--disable-gpu']})
try{
 const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route('http://localhost:4678/',r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto('http://localhost:4678/')
 if(tier>=0)await p.selectOption('#quality',{index:tier})
 let dev
 if(profile){dev=await p.context().newCDPSession(p);await dev.send('Profiler.enable');await dev.send('Profiler.start')}
 if(process.env.MAP==='0')await p.tap('#gardenMap')
 if(process.env.PICKS==='2,3')await p.tap('#spark')
 await p.evaluate(()=>window.begin())
 await p.waitForTimeout(seconds*1000)
 const {records,burstTicks,stats,phase,mode,software}=await p.evaluate(()=>window.fetchRun())
 if(dev){
  const {profile}=await dev.send('Profiler.stop'),sums={}
  for(const n of profile.nodes){const k=n.callFrame.functionName||'anonymous';sums[k]=(sums[k]||0)+n.hitCount}
  console.log('samples',profile.samples.length,Object.entries(sums).sort((a,b)=>b[1]-a[1]).slice(0,18))
 }
 if(process.env.LOG)fs.writeFileSync(process.env.LOG,JSON.stringify(records))
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT})
 const fmt=n=>Number(n.toFixed(2))
 function report(name,accept){
  const a=records.slice(1).map((r,i)=>({...r,elapsed:r.ms-records[i].ms})).filter(accept)
  if(!a.length)return;
  const pct=(key,n)=>fmt(a.map(r=>r[key]).sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(n*a.length))])
  const average=a.reduce((s,r)=>s+r.elapsed,0)/a.length;
  console.log(name,JSON.stringify({frames:a.length,fps:fmt(1000/average),p50:pct('elapsed',.5),p95:pct('elapsed',.95),worst:pct('elapsed',1),over50:a.filter(x=>x.elapsed>50).length,draw50:pct('draw',.5),draw95:pct('draw',.95),js95:pct('js',.95),maxFX:pct('fx',1),minWidth:pct('width',0),maxWidth:pct('width',1),...(!software?{calls:pct('calls',1),tri:pct('triangles',1)}:{})}))
 }
 console.log({width,height,mode,software,phase,burstTicks,ticks:records.at(-1)?.t,resizes:records.at(-1)?.resizes,uses:stats.map(s=>s.uses),errors})
 report('whole',r=>true);report('clash',r=>r.clash&&r.both);report('heavy',r=>r.heavy);report('moving clash',r=>r.both&&r.clash&&r.t%330>=246&&r.t%330<=270)
 assert.deepEqual(errors,[]);assert(records.some(x=>x.both&&x.clash));assert(stats.every(s=>s.uses>0))
 if(seconds>=7)assert(burstTicks>=25,'first 25 ticks missing')
 if(seconds>=7)assert(stats.every(s=>s.heavy>0))
}finally{await b.close()}
