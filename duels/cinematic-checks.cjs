// No GPU or DOM required: exercise the actual production flock steering
// and post-processing owner/fallback paths. Shader validation is separate.
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/graphics.js','utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
const {stepFlock,flock}=Function(section('function stepFlock(', 'const flockBuffer')+';return{stepFlock,flock}')();
const initial=flock.map(b=>[b.x,b.y,b.z]);
for(let tick=0;tick<3600;tick++){
 stepFlock(flock,.1);
 for(const b of flock){
  assert(Object.values(b).every(Number.isFinite));
  assert(Math.hypot(b.x,b.z)>=22-1e-8&&Math.hypot(b.x,b.z)<=34+1e-8,'outside arena')
  assert(b.y>=8&&b.y<=17,'above arena')
  assert(Math.hypot(b.vx,b.vy,b.vz)<=5.5+1e-8,'speed bound')
 }
}
assert(flock.some((b,i)=>Math.hypot(b.x-initial[i][0],b.y-initial[i][1],b.z-initial[i][2])>1));
const birds=[{x:27,z:0,y:11.8,vx:0,vy:0,vz:3,phase:0},{x:27.1,z:0,y:11.8,vx:0,vy:0,vz:3,phase:0}];
for(let tick=0;tick<6;tick++)stepFlock(birds,.1);
assert(Math.hypot(birds[0].x-birds[1].x,birds[0].z-birds[1].z)>.1,'separation grows');
const hooks=`
let created=0,disposed=0,drawn=0,direct=0,fail=false,scene={},camera={};
const console={warn(){}};
function makeCinematicPost(r){
 created++;
 return {draw(){drawn++;if(fail)throw Error('synthetic shader error')},dispose(){disposed++}}
}
`+src.slice(src.indexOf('let cinematicPost=null,'))+`
const gpu=()=>({capabilities:{isWebGL2:true},render(){direct++},setRenderTarget(){}});
const cpu={software:true,render(){direct++}};
return {gpu,cpu,renderCinematic,releaseCinematic,fail:()=>fail=true,count:()=>({created,disposed,drawn,direct})}
`;
const t=Function(hooks)(),a=t.gpu(),b=t.gpu();
t.renderCinematic(t.cpu,true);t.renderCinematic(a,false);
assert.deepEqual(t.count(),{created:0,disposed:0,drawn:0,direct:2});
t.renderCinematic(a,true);t.renderCinematic(a,true);assert.equal(t.count().created,1);
t.renderCinematic(b,true);assert.equal(t.count().disposed,1);
t.fail();t.renderCinematic(b,true);t.renderCinematic(b,true);
assert.deepEqual(t.count(),{created:2,disposed:2,drawn:4,direct:4});
t.releaseCinematic();assert.equal(t.count().disposed,2);
console.log('PASS 64,800 cosmetic boid updates, finite transforms, arena clearance, separation, renderer ownership, reuse and fallback');
