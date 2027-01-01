// Feed received-but-not-executed inputs and duplicate ticks through the
// real socket callback. Rendering a scheduled cast must not invent damage.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=n=>fs.readFileSync(n,'utf8')
const hooks=`
window.probe=(kind,slot)=>{
 const types=[kind,1-kind];if(slot)types.reverse()
 let now=3000;performance.now=()=>now;
 epoch++;release();state=round=null;disconnected=solo=false;pending=[];held=false
 auth={code:'test',token:'test'};seq=serial=0;renderAt=0;last=now;
 let game=duel(types);game.t=10
 const data=()=>({phase:'fight',people:[{name:'A'},{name:'B'}],game,me:slot,echo:seq,ack:seq,action:serial})
 apply(data())
 const sock={readyState:1,send(){},close(){}}
 playStream(epoch,sock)
 const receive=(extra={})=>sock.onmessage({data:JSON.stringify({...data(),...extra})})
 const draw=()=>{
  now+=1000/30
  const raw=JSON.stringify(round)
  frame(now)
  if(raw!==JSON.stringify(round))throw Error('animation mutated server state')
  return actors[slot]
 }
 draw()
 held=true;press(0)
 const result={before:draw().jet}
 // The first reply confirms the input, but the first paid tick is still pending.
 receive({queuedJet:true})
 result.ack=pending.length
 result.scheduled=Array.from({length:7},()=>draw().jet)
 result.beforeDamage=round.players[1-slot].hp
 step(game,[0,1].map(i=>({...idle(),held:i===slot})))
 receive()
 result.paid=draw().jet
 result.afterDamage=round.players[1-slot].hp
 held=false;result.lift=draw().jet
 held=true
 game.players[slot].jet=0
 receive();result.refused=draw().jet
 game.players[slot].beamRelease=true;receive({queuedJet:true})
 result.blocked=draw().jet
 release()
 // A duplicate snapshot with a new receipt used to rewind extrapolation.
 game=duel(types);game.t=33;const p=game.players[1-slot]
 p.vz=6;receive()
 const z=[]
 for(let i=0;i<11;i++){
   if(i===4||i===7)receive()
   draw();z.push(+actors[1-slot].pos.z.toFixed(3))
 }
 result.z=z
 const water=types.indexOf(1),lake=game.zones[1],w=game.players[water]
 Object.assign(w,{x:lake.x,z:lake.z,y:-1.6,vx:6,vz:0,swim:true,dive:40})
 game.t+=12;receive();snap=true
 if(water===slot)keys.add('d')
 const underwater=[]
 for(let i=0;i<8;i++){draw();underwater.push(+actors[water].pos.x.toFixed(3))}
 result.underwater=underwater
 result.inside=dist(lake,actors[water].pos)<=lake.r-.86+.001
 release()
 game=duel(types);game.t=100;game.pillars=[[0,0]]
 Object.assign(game.players[0],{x:-1.83,z:0,dash:5,dx:1,dz:0})
 Object.assign(game.players[1],{x:9,z:0})
 receive();snap=true
 result.pillar=sampleLocations(round.players,now+300,.033)[0].x
 game.t++;game.pillars=[]
 for(let i=0;i<2;i++)Object.assign(game.players[i],{x:i?2.4:-2.4,z:0,dash:5,dx:i?-1:1,dz:0})
 receive()
 const [a,b]=sampleLocations(round.players,now+300,.033)
 result.separation=b.x-a.x
 epoch++;expedite=null
 return result
}
`
const js=buildSync({stdin:{contents:['import * as T from "./three.js";',read('arena.js'),read('graphics.js'),read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n'),resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const url='http://localhost:4579/'
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 for(const kind of [0,1])for(const slot of [0,1]){
   const x=await p.evaluate(args=>window.probe(...args),[kind,slot]);console.log(kind,slot,JSON.stringify(x))
   assert.equal(x.ack,0);assert(x.before&&x.scheduled.every(Boolean)&&x.paid)
   assert(!x.lift&&!x.refused&&!x.blocked);assert.equal(x.beforeDamage,100);assert.equal(x.afterDamage,96)
   assert(x.z.slice(1).every((v,j)=>v>x.z[j]))
   assert(x.pillar<=-1.8199&&x.pillar>=-1.831&&x.separation>=4.699)
   assert(x.inside&&Math.abs(x.underwater[0]-x.underwater.at(-1))>.25)
 }
 assert.deepEqual(errors,[])
 console.log('PASS both seats, both streams, accepted versus rejected inputs, early lift, heat, repeated ticks and underwater motion')
}finally{await b.close()}
