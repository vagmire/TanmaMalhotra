// Synthetic clocks test the counter only. Use stress.mjs for elapsed time.
const assert=require('node:assert/strict'),fs=require('node:fs')
const s=fs.readFileSync(__dirname+'/client.js','utf8')
const meter=s.slice(s.indexOf('let fpsAt='),s.indexOf('// Warm shaders'))
const text={textContent:''},doc={hidden:false,addEventListener(){}}
const check=Function('$','document',meter+`
let playing=true,actors=[{jet:1},{jet:1}],round={number:1};
return {measureFrames,round,actors,clearMeter,get count(){return dualCount}}
`)(()=>text,doc)
let t=100
function run(n,ms){
 for(let i=0;i<n;i++)check.measureFrames(t+=ms)
}
run(60,40)
assert.equal(text.textContent,'25 FPS · Dual 25')
assert.equal(check.count,59)
check.actors[1].jet=0
run(31,40)
assert.equal(check.count,59)
check.actors[1].jet=1
run(181,20)
assert.equal(text.textContent,'50 FPS · Dual 50')
assert.equal(check.count,239)
check.round.number++;run(1,40)
assert.equal(text.textContent,'')
assert.equal(check.count,0)
check.actors[1].jet=0;run(30,40)
assert.equal(text.textContent,'25 FPS')
check.actors[1].wind=3;run(15,40)
assert.equal(check.count,14)
doc.hidden=true;run(1,40)
assert.equal(text.textContent,'');assert.equal(check.count,0)
console.log('PASS local render cadence, rolling dual attack intervals, gap exclusion and round reset')
