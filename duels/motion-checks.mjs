import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const errors=[];let p=await b.newPage({viewport:{width:760,height:390}})
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-440))})
const read=n=>fs.readFileSync(n,'utf8')
const code='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js').replace('function flare(p,kind,size){','function flare(p,kind,size){window.fl.push([...p.toArray(),size]);').replace('function stamp(geo,mat,pos,x,y,z,q){','function stamp(geo,mat,pos,x,y,z,q){if(geo===blade)window.cut.push([x,y,z]);if(geo===jetCore)window.core.push([...pos.toArray(),x,y,z]);').replace('antialias:false','antialias:false,preserveDrawingBuffer:true')+'\n'+read('client.js').replace('renderer.render(scene,camera)','if(window.renderPose)renderer.render(scene,camera)').replaceAll('requestAnimationFrame(frame)','')+`
window.test=(kind,k,wait,mode)=>{
  $('quality').selectedIndex=1;$('quality').onchange();
  seatNo=0;orbit=0;renderAt=0;round=duel([kind,1-kind]);active=true;playing=true;state={phase:'fight',people:[{name:'Player'},{name:'CPU'}]};snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
  const [a,c]=round.players;for(const b of duo.flat()){b.paddle=0;b.sustain=0;b.roll=0}
  a.x=-mode*.5;c.x=mode*.5;a.z=c.z=0;
  const action=k==='water2'?1:k.startsWith('cut')?2:k.startsWith('beam')?0:k==='water'||k==='cancel'?1:5;
  const results=[];let now=performance.now();latest=last=now;
  for(let t=0;t<=wait;t++){
    let key=t===0?action:t===1&&(k==='cutcancel'||k==='cancel')?7:-1;
    if(k==='interrupt'&&t===2) key=2;
    if(k==="water2"&&(t===0||t===14))key=1; const opp=k==="beamclash"?0:k==='interrupt'&&t===0?2:-1;
    step(round,[{...idle(),key:k==='interrupt'&&t===0?-1:key,held:k==='beam'||k==='beamclash'},{...idle(),key:opp}]);
    now+=1000/30;latest=performance.now()-(t===0?63:0);window.renderPose=t===0||t===Math.floor(wait/2)||t===wait;window.fl=[];window.cut=[];window.core=[];frame(now);
    const b=actors[0],mouth=b.jaw.localToWorld(V(0,.08,b.i?.76:1.13));
    const fx=window.fl.filter(([x,y,z,size])=>size===3.85);
    const hit=round.events.filter(e=>e.i===0&&e.k===2).length;
    const res={t,fx,clash:round.clash,ends:window.fl.filter(v=>v[3]===5.7||v[3]===4),cut:a.cut,hit,blades:window.cut.length,mouth:mouth.toArray(),shot:round.shots[0]?.x,render:fx[0],beam:window.core[0],HP:c.hp,angle:b.jaw.rotation.x};
    results.push(res);
  }
  return JSON.parse(JSON.stringify(results,(k,v)=>typeof v==='number'?Math.round(v*100)/100:v))
}

`
const js=buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
await p.route('http://localhost:4665/',r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}));await p.goto('http://localhost:4665/')
let count=0,frames=0;
for(let kind of [0,1])for(const [k,n,d] of [['cutcancel',9,4.7],['interrupt',10,4.7],['cut',9,4.7],['water',8,4.7],['water',12,13.6],['cancel',12,13.6],['beamrelease',7,4.7],['beam',9,4.7],['heavy',28,9],['beamclash',6,4.7],['beamclash',6,10.5],['water2',30,24]]) {
 const r=await p.evaluate(args=>window.test(...args),[kind,k,n,d])
 const last=r.at(-1)
 if(k==='cutcancel')assert(r.every(t=>!t.blades&&t.HP===100))
 if(k==='interrupt')assert(r.every(t=>t.blades<=3&&t.HP===100))
 if(k==='cut')assert(r[3].hit&&r[3].HP===[80,82][kind]&&r[3].blades===3)
 if(['water','cancel'].includes(k)){
  const path=r.filter(t=>t.render).map(t=>t.render[0])
  assert(Math.hypot(...r[0].mouth.map((v,i)=>v-r[0].render[i]))<.12)
  assert(path.length>=2&&path.slice(1).every((v,i)=>v>path[i]),JSON.stringify([kind,k,d,path]))
  assert.equal(last.HP,kind?90:88)
 }
 if(k==='beamrelease')assert.equal(r.filter(t=>t.beam).length,1)
 if(k==='beam')assert.equal(last.HP,92)
 if(k==='heavy')assert.equal(last.HP,kind?70:72)
 if(k==='beamclash')for(const t of r){
  assert(t.clash&&t.HP===100)
  assert.equal(t.ends.length,2)
  assert.deepEqual(t.ends[0].slice(0,3),t.ends[1].slice(0,3))
 }
 if(k==='water2')assert.equal(Math.max(...r.map(t=>t.fx.length)),2)
 frames+=r.length;count++
 console.log('PASS',kind,k,d)
}
assert.deepEqual(errors,[])
console.log('PASS',count,'scenarios',frames,'animation samples')
}finally{await b.close()}
