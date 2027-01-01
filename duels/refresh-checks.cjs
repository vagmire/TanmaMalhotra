// A reproducible timing trace, not a benchmark. Don't interpolate the FPS counter.
const fs=require('node:fs'),assert=require('node:assert/strict')
const s=fs.readFileSync(__dirname+'/client.js','utf8')
const code=s.slice(s.indexOf('let refreshAt='),s.indexOf('let titleWarm='))
function test(interval,hz,jitter,legacy=false){
 let last=0,at=0,now=10000,seed=52,drawn=0,gaps=0,max=0
 const due=Function('let renderAt=0;'+code+';return frameDue')()
 for(let i=0;i<10*hz;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  now=10000+i*1000/hz+seed/4294967296*jitter
  if(legacy){
   if(now+2<at&&(now-last<interval*.87||at-now>interval*.22))continue
   at=!at||now-at>2*interval?now+interval:Math.max(now+interval*.5,at+interval)
  }else if(!due(now,interval))continue
  if(last)max=Math.max(max,now-last)
  if(last&&now-last>45)gaps++
  drawn++;last=now
 }
 return {drawn,gaps,max:Math.round(max)}
}
for(const hz of [30,31,32,35,40,43,50,58,60,90,120]){
 const old=test(1000/30,hz,9,true),current=test(1000/30,hz,9)
 console.log(hz,'old',old,'new',current)
 assert(Math.abs(current.drawn-300)<=1)
 if([30,60,90,120].includes(hz))assert.equal(current.gaps,0)
}
for(const target of [20,30,60])for(const hz of [20,30,60,120]){
 const {drawn}=test(1000/target,hz,0)
 assert.equal(drawn,10*Math.min(target,hz))
}
const stalled=Function('let renderAt=0;'+code+';return frameDue')()
assert.deepEqual([1000,1016,1800,1816,1833].map(t=>stalled(t,1000/30)),[true,false,true,false,true])
