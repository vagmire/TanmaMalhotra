// Bundle-level test: two independent touch/desktop browsers, in-memory Worker DB.
import {chromium} from 'playwright'
import {routeWorker} from './worker-fixture.mjs'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--disable-gpu']})
const msgs=[[],[]],errors=[],url='http://127.0.0.1:4599/'
const until=async(fn,label)=>{
 const start=Date.now()
 while(!fn()){
  if(errors.length||Date.now()-start>30000)throw Error(label+' '+JSON.stringify(errors))
  await new Promise(r=>setTimeout(r,75))
 }
 console.log('PASS',label)
}
try{
 const pages=await Promise.all([0,1].map(async i=>{
  const c=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:844,height:390}})
  await routeWorker(c,d=>{if(d.game)msgs[i].push(d)})
  const p=await c.newPage()
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url)
  assert.equal(await p.inputValue('#map'),'1')
  if(i)await p.tap('#gardenMap')
  await p.tap(i?'#leaf':'#spark')
  await p.fill('#name',i?'Dawn':'Flint')
  await p.tap('#private')
  return p
 }))
 const [a,c]=pages
 await a.tap('#create');await a.waitForSelector('#copy')
 const code=(await a.textContent('#room')).slice(-8)
 await c.fill('#code',code);await c.tap('#join')
 const both=fn=>Promise.all(pages.map(fn))
 await both(p=>p.waitForFunction(()=>document.getElementById('status').textContent.includes('Briar')))
 await both(async p=>{
  assert.equal(await p.inputValue('#map'),'1')
  assert(await p.isDisabled('#map'))
  for(const size of [[568,320],[390,844],[844,390]]){
   await p.setViewportSize({width:size[0],height:size[1]})
   const covered=await p.evaluate(()=>Array.from(document.querySelectorAll('#roster button,#lobby button')).filter(b=>{
    const r=b.getBoundingClientRect()
    return r.width&&(!b.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5))||r.bottom>innerHeight||r.left<0||r.right>innerWidth)
   }).map(b=>b.id))
   assert.deepEqual(covered,[],size.join('x')+' lobby selection')
  }
 })
 await c.tap('#lava')
 await a.waitForFunction(()=>document.getElementById('flag1').textContent.includes('Vulkar'))
 await c.tap('#leaf')
 await a.waitForFunction(()=>document.getElementById('flag1').textContent.includes('Briar'))
 await both(p=>p.tap('#ready'))
 await until(()=>msgs.every((m,i)=>m.some(d=>d.phase==='fight'&&d.me===i&&d.game.arena===1&&d.game.players.map(p=>p.kind).join()==='2,3')),'host arena, lobby reselect, Voltra and Briar')
 const labels=[['Storm Cage','Arc Beam','Spark Bolt','Volt Claw','Blink'],['Thorn Surge','Vine Lash','Seed Shot','Leaf Blade','Vine Stride']]
 await both(async(p,i)=>{
  const skills=await p.evaluate(()=>['ult','fire','wave','burst','fly'].map(id=>document.getElementById(id).getAttribute('aria-label')))
  assert.deepEqual(skills,labels[i])
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('#meters img')).every(el=>el.complete&&el.naturalWidth===240))
 })
 await both(p=>p.keyboard.down('2'))
 await until(()=>msgs.every(m=>m.some(d=>d.game.players.every(p=>p.jet>0))),'simultaneous sustained attacks')
 await both(p=>p.keyboard.up('2'))
 await until(()=>msgs.every(m=>m.at(-1).game.players.every(p=>!p.jet)),'release')
 await both(p=>p.tap('#fly'))
 await until(()=>msgs.every(m=>m.some(d=>d.game.players.every(p=>p.cd[3]&&!p.flight&&!p.dive))),'both ground mobility cooldowns')
 await a.tap('#leave')
 await c.waitForSelector('#out')
 assert.deepEqual(errors,[])
}finally{await b.close()}
