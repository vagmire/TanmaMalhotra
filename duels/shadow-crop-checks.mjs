// The mobile shadow quad must contain all nonzero texture samples,
// including bilinear support, for a complete turn at both blur radii.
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

 renderer={isWebGLRenderer:true};
 return function check(h){
  const b=v;b.foe=actors[1];actors[1].foe=v;
  round=duel([0,1]);time=.6;
  Object.assign(b,{hp:100,hit:0,attack:0,jet:0,age:1,duration:0,evade:0,impact:1});
  b.pos.set(0,h,0);b.g.scale.setScalar(1.03);b.shade.scale.setScalar(1.03);b.shade.visible=true;b.flying=!!h;
  let unbounded=0,clipped=0,outlier;
  for(let k=0;k<90;k++){
    time+=1/30;b.g.rotation.y=k*Math.PI/45;animate(b,1/30);
    const sh=b.shade,uv=sh.geometry.attributes.uv,n=shadeSize,rgba=sh.material.map.image.data;
    const x0=uv.getX(0),x1=uv.getX(1),y0=uv.getY(2),y1=uv.getY(0);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(!rgba[4*(x+n*y)+3])continue
      if(x-.5<x0*n||x+1.5>x1*n||y-.5<y0*n||y+1.5>y1*n)unbounded++;
      if(Math.max(0,x-.5)<x0*n||Math.min(n,x+1.5)>x1*n||Math.max(0,y-.5)<y0*n||Math.min(n,y+1.5)>y1*n){
        clipped++;if(!outlier)outlier=[k,x,y,x0*n,x1*n,y0*n,y1*n]
      }
    }
  }
  return {h,unbounded,clipped,outlier}
 }
 `].join('\n'))
const probe=create(T)
for(const height of [0,3]){
 const report=probe(height)
 console.log(report)
 assert(report.unbounded>0,'missed shadow edge case')
 assert.equal(report.clipped,0,'shadow leaks beyond the padded support')
}
console.log('PASS shadow coverage through 180 ground and flight poses')
