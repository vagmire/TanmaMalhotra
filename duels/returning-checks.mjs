// Two private seats only. Pass BENCH_URL to repeat on the published game.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const url=process.env.BENCH_URL||'http://127.0.0.1:4599'
const live=url.startsWith('https://')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-gpu','--disable-webgl'],
 proxy:live&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
const errors=[],frames=[[],[]]
const wait=(p,id,text)=>p.waitForFunction(([name,pattern])=>document.getElementById(name).textContent.includes(pattern),[id,text])
const watch=async (p,code)=>p.evaluate(async code=>{
 const data=await new Promise((res,rej)=>{
 const socket=new WebSocket(location.origin.replace('http','ws')+'/watch')
 const timer=setTimeout(()=>rej('observer timeout'),12000)
 socket.onopen=()=>socket.send(JSON.stringify({code,key:window.observerKey}))
 socket.onmessage=e=>{clearTimeout(timer);const d=JSON.parse(e.data);socket.close();res(d)}
 })
 return [data.phase,Object.keys(data).sort().join(),data.game?.players.length]
},code)
try{
 const [a,b]=await Promise.all([0,1].map(async i=>{
  const c=await browser.newContext({ignoreHTTPSErrors:process.env.QA_TRUST_PROXY==='1',isMobile:!!i,hasTouch:!!i,viewport:i?{width:640,height:360}:{width:844,height:390}})
  const p=await c.newPage();p.setDefaultTimeout(45000)
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.observerKey=t}}}))
  p.on('pageerror',e=>errors.push(e.message))
  p.on('websocket',ws=>ws.on('framereceived',e=>{const d=JSON.parse(e.payload);if(d.game&&d.people)frames[i].push([d.matchId,d.phase,d.game.players.map(p=>p.kind),d.series,d.game.players.map(p=>p.hp)])}))
  await p.goto(url,{timeout:75000});assert.equal(await p.title(),'Aetherborn 2.8.4')
  await p.selectOption('#quality',{index:3});return p
 }))
 await a.selectOption('#format','quick');await a.fill('#name','Vega');await a.click('#private');await a.click('#create')
 await wait(a,'status','Waiting');const code=(await a.textContent('#room')).slice(-8)
 await a.click('#copy')
 const invite=await a.evaluate(()=>window.observerKey)
 assert.equal(invite,'https://vagmire.github.io/TanmaMalhotra/aetherborn/?room='+code)
 await b.tap('#private');await b.fill('#inviteName','Tara');await b.fill('#code',invite)
 assert.equal(await b.inputValue('#code'),code);await b.tap('#tide');await b.tap('#join')
 await Promise.all([wait(a,'status','Tara'),wait(b,'status','Vega')])
 assert.equal(await b.inputValue('#format'),'quick')
 await a.click('#watch');await wait(a,'watch','Copy UE');await a.click('#watch')
 if(live)assert.deepEqual(await watch(a,code),['lobby','game,paused,phase',undefined])
 assert(await b.isHidden('#watch'))
 if(!live){
  for(const [width,height] of [[568,320],[640,360],[844,390],[390,844],[320,568],[1024,768]]){
   await a.setViewportSize({width,height});await a.waitForTimeout(160)
   const bad=await a.evaluate(()=>[...document.querySelectorAll('#lobby button,#panel .pick')].filter(el=>{
    const r=el.getBoundingClientRect();return r.width&&(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||r.x<0||r.right>innerWidth||r.bottom>innerHeight)
   }).map(el=>el.id))
   assert.deepEqual(bad,[],width+'x'+height)
   if(process.env.QA_SHOTS&&[568,844,390].includes(width))await a.screenshot({path:process.env.QA_SHOTS+'/lobby'+width+'.png'})
  }
  await a.setViewportSize({width:844,height:390})
 }
 console.log('PASS invite URL paste, names, two private seats and host view key')
 await a.click('#ready')
 await Promise.all([wait(a,'flag0','Ready ✓'),wait(b,'flag1','Ready ✓')])
 console.log('PASS ready acknowledged on both screens')
 await a.click('#ready')
 await Promise.all([wait(a,'flag0','Selecting'),wait(b,'flag1','Selecting')])
 console.log('PASS unready acknowledged on both screens')
 await Promise.all([a.click('#ready'),b.tap('#ready')])
 const both=fn=>Promise.all([a,b].map(fn))
 const fight=async()=>{await both(p=>p.waitForFunction(()=>!document.getElementById('hud').hidden&&!document.getElementById('skills').classList.contains('idle')))}
 await fight()
 if(live){const meta=await watch(a,code);assert.deepEqual(meta,['fight','game,matchId,paused,phase',2]);console.log('PASS published read-only private feed during combat')}
 for(let n=0;n<2;n++){
  // A full burst needs a real key release and about three seconds from
  // onset to the next cast. An endless keydown should never win this test.
  const finished=()=>frames.every(f=>f.at(-1)?.[1]==='over'&&f.at(-1)[3][0]===n+1)
  for(let attempt=0;attempt<10&&!finished();attempt++){
   await a.keyboard.down('2')
   try{await a.waitForTimeout(1200)}finally{await a.keyboard.up('2')}
   const until=Date.now()+2050
   while(!finished()&&Date.now()<until)await a.waitForTimeout(75)
  }
  assert(finished(),'repeated release and re-press failed to end match')
  await both(p=>p.waitForSelector('#out',{state:'visible'}))
  await Promise.all([wait(a,'result','VICTORY'),wait(b,'result','DEFEAT')])
  await both(async p=>{
   assert.equal(await p.textContent('#winnerName'),'Vega')
   assert.match(await p.textContent('#winnerCreature'),/Vulkar/i)
  })
  await both(p=>wait(p,'series','MATCH '+(n+1)))
  assert(frames.every(f=>f.some(t=>t[1]==='over'&&t[3][0]===n+1&&t[4][1]===0)))
  console.log('PASS match',n+1,'both results')
  if(!n){
   await b.tap('#change');await wait(b,'again','Vulkar')
   await Promise.all([a.click('#again'),b.tap('#again')]);await fight()
   assert(frames.every(f=>f.at(-1)[2].join()==='0,0'&&new Set(f.map(v=>v[0])).size===2))
   console.log('PASS same room and new creature on rematch')
  }
 }
 await both(p=>p.click('#return'))
 await both(p=>p.reload({timeout:75000}));await both(p=>p.waitForSelector('#rival'));await a.click('#rival');await wait(a,'room','RIVALS')
 await b.tap('#rival');await Promise.all([wait(a,'status','Tara'),wait(b,'status','Vega')])
 assert.equal(await a.textContent('#room'),await b.textContent('#room'))
 assert(!(await a.textContent('#room')).endsWith(code))
 await Promise.all([a.click('#ready'),b.tap('#ready')]);await fight()
 assert.deepEqual(errors,[]);console.log('PASS saved rivals reunite after closing the room and reloading both pages. Third fight started.')
 await a.click('#leave');await b.waitForSelector('#out');await b.tap('#return')
}finally{if(errors.length)console.log(errors.slice(0,3));await browser.close()}
