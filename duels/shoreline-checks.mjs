// Evaluate the production Three.js rig, camera and ground aperture in Node.
// Counts vertex occlusion by terrain, not pixel visibility through other meshes.
import * as T from './three.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=n=>readFileSync(n,'utf8')
const g=read('graphics.js'),c=read('client.js')
function section(text,start,end){
 const first=text.indexOf(start),last=text.indexOf(end,first)
 assert(first>=0&&last>first,'missing production source '+start)
 return text.slice(first,last)
}
// Skip canvas setup and atlas generation. The scene, pose, aperture sizes
// and both cameras are the same as in the browser.
const create=Function('T',[
 'const document={getElementById(){return {}}}, innerWidth=844,innerHeight=390;',
 read('arena.js'),section(g,'const $ =','try{ renderer='),
 section(g,'function size(','const meadow='),'const meadow={texture:null};',g.slice(g.indexOf('const fieldMaterial=')),
 section(c,'let orbit=','function manualView()'),section(c,'function manualView()','\n'),
 section(c,'function lens(','function lineOfSight()'),
 `const free=false,focus=V(),seatNo=0;let zoom=1;
 const actors=[beast(0),beast(1)],state={phase:'fight'};let round;
 const b=actors[1],v=actors[0];b.foe=v;v.foe=b;
 const eyeMeshes=[];b.eyes.forEach(e=>e.traverseVisible(o=>{if(o.isMesh)eyeMeshes.push(o)}));
 const point=V();
 return function sample(map,side,phi,margin,aim,n,mode){
  round=duel([0,1],false,0,map);
  const pool=round.zones[side],r=pool.r-margin;
  const x=pool.x+Math.sin(phi)*r,z=pool.z+Math.cos(phi)*r;
  const [a,w]=round.players;
  Object.assign(a,{x:x+(x>0?-8:8),z});Object.assign(w,{x,z,y:-1.6,dive:44,swim:true,angle:aim??(x>0?-1:1)*pi/2});
  v.pos.set(a.x,a.y,a.z);b.pos.set(w.x,w.y,w.z);
  v.g.scale.setScalar(1.03);b.g.scale.setScalar(1.03);b.g.rotation.y=w.angle;
  Object.assign(b,{hp:100,hit:0,attack:0,impact:10,flying:false,swim:true,paddle:1,cast:0,inv:0,stroke:n*2.1,bank:0,turn:0,
   evade:n===3?3:0,move:[0,0,0,0,1,0,2,5,5][n],jet:n===5?4:0,age:n>3?.19:10,duration:.6,wind:n===8?6:0});
  w.cut=n===6?2:0;time=1+n*.4;animate(b,1/30);b.g.updateMatrixWorld(true);
  mapView=!!mode;camera.aspect=844/390;rig.fresh=true;rig.heading=0;
  if(mode)arenaShot(1,1/30,round.players);else fightShot(1/30,round.players);
  camera.lookAt(focus);camera.updateMatrixWorld();
  let hidden=0,total=0,my=0;
  for(const m of eyeMeshes){
   const pos=m.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
    const y=point.y;my+=y;
    if(y<0){
      point.lerp(camera.position,-y/(camera.position.y-y));
      if((point.x-pool.x)**2+(point.z-pool.z)**2>=(pool.r-.21)**2)hidden++;
    }
    total++;
   }
  }
  return {hidden,total,meanY:my/total,unchanged:b.pos.x===x&&b.pos.z===z&&b.pos.y===-1.6&&w.y===-1.6&&w.dive===44};
 }`
].join('\n'))
const sample=create(T)
let obscured=0,partial=0,centerDeep=0,frames=0
for(const m of [0,1])for(const side of [0,1])for(let j=0;j<=8;j++)for(let n=0;n<3;n++)for(let camera=0;camera<2;camera++){
 const r=sample(m,side,j*Math.PI/4,j===8?(m?3.7:5.68):.86,null,n,camera)
 assert(r.total>0&&Number.isFinite(r.meanY)&&r.unchanged)
 frames++;obscured+=r.hidden===r.total;partial+=r.hidden>0&&r.hidden<r.total
 if(j===8&&r.meanY<0)centerDeep++
}
console.log({frames,obscured,partial,centerDeep})
assert.equal(obscured+partial,0);assert.equal(centerDeep,24)
let worst=0,views=0
for(const m of [0,1])for(const margin of [.86,1.65,2.3,2.9,3.6,5.68]){
 if(m&&margin>3.7)continue
 for(let i=0;i<4;i++)for(let j=-1;j<3;j++)for(let n=0;n<9;n++)for(let camera=0;camera<2;camera++){
   const r=sample(m,1,i*Math.PI/2,margin,j*Math.PI/2,n,camera)
   assert(r.total>0&&Number.isFinite(r.meanY)&&r.unchanged)
   views++;worst=Math.max(worst,r.hidden/r.total)
 }
}
console.log('Additional views including roll, burst, slash and windup',views,'worst hidden fraction',worst)
assert(worst<.5)
