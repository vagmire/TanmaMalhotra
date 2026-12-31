// Deterministic tests of production pointer handlers without a DOM or GPU.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync(__dirname+'/client.js','utf8');
const section = (a,b) => src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
const handlers = section('function toggleView(', 'function lens(')
  + section('function combatKey(', '\ncontrols();');
const sandbox = `
let playing=true,disconnected=false,round={players:[{angle:0}],rest:0},seatNo=0;
let free=false,manualUntil=0,orbit=0,pitch=0,zoom=1,lastTap=-1000,tapX=0,tapY=0,stick=[0,0],held=false,lift=0;
let rig={bearing:0},gestures=new Map(),keys=new Set(),pending=[],actions=[],hotkeys={};
const fake=()=>({style:{},captured:new Set(),hidden:false,setAttribute(){},addEventListener(){},
 setPointerCapture(id){this.captured.add(id)},hasPointerCapture(id){return this.captured.has(id)},releasePointerCapture(id){this.captured.delete(id)},
 getBoundingClientRect(){return {x:0,y:0,width:100,height:100}}});
const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,fake());return elements.get(id)};
const canvas=fake(),initialRenderer={domElement:canvas},listeners={},document={addEventListener(){}};
const addEventListener=(name,fn)=>listeners[name]=fn;
let presses=[],aims=[],sent=0;
const pointAim=(x,y)=>aims.push([x,y]),press=k=>presses.push(k),feedback=()=>{};
const expedite=()=>sent++;
` + handlers + `
controls();
const touch=(name,id,x,y,t,type='touch')=>canvas[name]({pointerId:id,clientX:x,clientY:y,timeStamp:t,pointerType:type,preventDefault(){}});
const pad=(name,id,x,y)=>$('stick')[name]({pointerId:id,clientX:x,clientY:y,preventDefault(){}});
const key=(name,k)=>listeners[name]({key:k,code:k,preventDefault(){}});
return {touch,pad,key,toggleView,presses,aims,read:()=>({stick:[...stick],sent,lastTap,mode:free})}
`;
const load=()=>Function(sandbox)();
const tap=(h,t,id=1)=>{h.touch('onpointerdown',id,50,50,t);h.touch('onpointerup',id,50,50,t+30)};
let a=load();
a.toggleView();tap(a,100);assert.equal(a.aims.length,1);
a.toggleView();tap(a,200);assert.equal(a.presses.length,0,'one tracking tap after free aim must not toggle flight');
tap(a,300);assert.deepEqual(a.presses,[3],'normal tracking double tap still toggles flight');
a=load();
tap(a,100);a.touch('onpointerdown',2,50,50,200);a.touch('onpointercancel',2,50,50,240);
tap(a,300);assert.equal(a.presses.length,0,'cancelled pointer invalidates double-tap history');
tap(a,380);assert.deepEqual(a.presses,[3]);
a=load();
a.pad('onpointerdown',7,100,100);
let state=a.read();assert(Math.abs(Math.hypot(...state.stick)-1)<1e-9,'diagonal joystick is radially bounded');
assert.equal(state.sent,1,'joystick movement starts immediately');
a.pad('onpointerup',7,100,100);assert.deepEqual(a.read().stick,[0,0]);assert.equal(a.read().sent,2,'release sent immediately');
a.key('keydown','d');assert.equal(a.read().sent,3,'keyboard motion starts immediately');
a.key('keyup','d');assert.equal(a.read().sent,4,'keyboard release sent immediately');
console.log('PASS free-aim/takeoff separation, cancelled touch history, radial stick and immediate movement packets');
