import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=f=>fs.readFileSync(f,'utf8')
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
try{
 const pg=await b.newPage({viewport:{width:760,height:390}});const errors=[];pg.on('pageerror',e=>errors.push(e.message));
 const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js').replace('function erupt(p,c,water,u,ultimate){','function erupt(p,c,water,u,ultimate){window.eruptions++;')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','').replace('renderer.render(scene,camera)','if(window.draw)renderer.render(scene,camera)')+`
 window.test=()=>{
  const result={};window.eruptions=0;
  const start=(phase='fight',kind=0)=>{
    round=state=null;renderAt=0;active=true;playing=true;solo=false;
    const game=duel([kind,1-kind],false);apply({game,phase,me:0,remaining:4800,people:[{name:'Host',kind},{name:'Guest',kind:1-kind}]});
    last=latest=performance.now();return game
  };
  const render=()=>{frame(last+50)};
  start('intro');result.intro=[];
  for(const m of [4800,4600,4400,4200,3900,3400,2800,2000,1200,500]){
   state.remaining=m;render();const [a,b]=actors;
   result.intro.push([m,time,a.wings[0].rotation.z,a.body.position.y,a.pos.y,b.pos.y,!!lake(round,b.pos)])
  }
  let g=start();
  function rgba(){
    renderer.render(scene,camera);
    const cc=renderer.domElement;return cc.getContext('2d').getImageData(0,0,cc.width,cc.height).data
  }
  render();let pixels=rgba();
  g.zones.push({type:'steam',x:5,z:0,r:2.15,life:32});paintCombat();
  let pixels2=rgba(),dif=0;
  for(let i=0;i<pixels.length;i++)if(pixels[i]!==pixels2[i])dif++;
  result.steam=[pixels.length,dif,drawn,fxCache.filter(o=>o.material===mistMat&&o.visible).length];
  g=start();g.players[1].z=7.55;
  for(let i=0;i<21;i++)step(g,[{...idle(),key:!i?5:-1},idle()]);
  render();result.lava=[g.players[1].hp,g.zones.map(a=>a.type),window.eruptions];
  function fire(alt,add){
   const g=start('fight',1),p=g.players[0],q=g.players[1];Object.assign(q,{flight:alt>0,y:alt,height:alt||3.7});
   p.aim=p.angle=Math.PI/2;
   render();free=true;rig.bearing=p.angle;
   const at=actors[1].pos.clone().add(V(0,add,0)).project(camera);
   pointAim((at.x+1)*innerWidth/2,(1-at.y)*innerHeight/2);
   const aim=input().aim;
   for(let t=0;t<17;t++)step(g,[{...idle(),key:t===0?1:-1,aim},idle()]);
   return [alt,add,+at.x.toFixed(2),+at.y.toFixed(2),+(aim*180).toFixed(1),q.hp]
  }
  result.aim=[fire(0,0),fire(0,1.8),fire(0,3),fire(3.7,1.8),fire(7,1.8)];
  g=start();g.players[1].hp=10;for(let t=0;t<15;t++)step(g,[{...idle(),key:t===0?1:-1},idle()]);
  apply({...state,phase:'over',game:g});render();result.ko=[g.winner,actors[1].g.visible,actors[1].roll];
  const overlap=start();rtt=680;solo=false;snap=false;
  Object.assign(overlap.players[0],{x:-3.43,z:0,vx:7.5,angle:pi/2});Object.assign(overlap.players[1],{x:3.43,z:0,vx:-7.5,angle:-pi/2});
  keys.add('d');render();
  for(let i=0;i<8;i++)render();
  result.predicted=dist(actors[0].pos,actors[1].pos);keys.clear();rtt=0;
  // Test the near-vertical crossing where the old camera jumped 35 degrees.
  {
  mapView=false;
  const g=start();const [p,q]=g.players;
  Object.assign(p,{x:4.99,z:0,y:3.7,flight:true});Object.assign(q,{x:5,z:0});
  solo=false;frame(last+34);result.dodge=[];
  for(let i=0;i<12;i++){
    const prevAngle=rig.heading;
    step(g,[{...idle(),key:i===0?7:-1,z:1},{...idle(),key:i===0?7:-1,z:-1}]);
    frame(last+34);result.dodge.push([i,Math.round((rig.heading-prevAngle)*180/Math.PI),+(p.z-q.z).toFixed(2)]);
  }
  }
  return result
 }
 `
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,write:false,minify:true}).outputFiles[0].text
await pg.route('http://localhost:4551/',r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}));await pg.goto('http://localhost:4551/');
const r=await pg.evaluate(()=>window.test())
assert.equal(r.ko[1],true)
assert(r.intro[0].at(-1)&&new Set(r.intro.map(t=>t[2])).size>=5)
assert(r.aim.every(t=>t[4]===0&&t[5]===90),JSON.stringify(r.aim))
assert(r.steam[1]>0&&r.steam[3]>0)
assert(r.lava[0]===100&&r.lava[1].includes('stone')&&!r.lava[2])
assert(r.predicted>=4.69999)
assert(r.dodge.every(a=>Math.abs(a[1])<=9))
assert.deepEqual(errors,[])
console.log('PASS visible steam, quench, KO, intro, body aim, predicted gap and crossing',JSON.stringify(r))
}finally{await b.close()}
