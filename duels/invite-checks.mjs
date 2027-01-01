// Use only an unlisted private match. Test the public invitation address
// with separate touch and desktop browser contexts and real WebSockets.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const address='https://vagmire.github.io/TanmaMalhotra/aetherborn/'
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--disable-gpu'],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
const pages=[],frames=[],issues=[],snapshot=[[],[]]
async function joinPage(url,i){
 const p=await b.newPage({viewport:{width:844,height:390},ignoreHTTPSErrors:true,isMobile:i===1,hasTouch:i===1})
 pages.push(p)
 p.setDefaultTimeout(40000)
 p.on('websocket',w=>w.on('framereceived',({payload})=>{let g=JSON.parse(payload);if(g.game&&g.phase==='fight')snapshot[i].push(g.game)}))
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error'&&/refused|frame-ancestors/i.test(m.text()))issues.push(m.text().slice(0,150))})
 if(!i)await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}}))
 const res=await p.goto(url,{timeout:60000})
 assert(res.ok(),String(res.status()))
 assert.equal(await p.title(),'AETHERBORN · Elemental Duels')
 assert.equal(await p.locator('meta[property="og:site_name"]').getAttribute('content'),'AETHERBORN')
 const f=p.frameLocator('iframe')
 frames[i]=f
 await f.locator('#tide').waitFor()
 assert.equal(await f.locator('title').textContent(),'Aetherborn 2.9.0')
 assert.equal(p.url(),url)
 return f
}
try{
 const host=await joinPage(address,0)
 await host.locator('#name').fill('MapHost')
 await host.locator('#gardenMap').click();assert.equal(await host.locator('#map').inputValue(),'0')
 await host.locator('#ringMap').click()
 await host.locator('#private').click()
 await host.locator('#create').click()
 await host.locator('#status').getByText(/Waiting/).first().waitFor()
 const code=(await host.locator('#room').textContent()).slice(-8)
 await host.locator('#copy').click()
 const url=await host.locator('body').evaluate(()=>window.copied)
 assert.equal(url,address+'?room='+code)
 assert(!url.includes('chatgpt'))
 console.log('PASS copied URL uses the branded address')
 await host.locator('body').evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('Denied')}})
 await host.locator('#copy').click()
 assert.equal(await host.locator('#shareLink').inputValue(),url)
 await host.locator('#shareClose').click()
 const guest=await joinPage(url,1)
 assert.equal(await guest.locator('#code').inputValue(),code)
 await guest.locator('#inviteName').fill('MapGuest')
 await guest.locator('#tide').tap();await guest.locator('#join').tap()
 await host.locator('#status').getByText(/MapGuest/).first().waitFor()
 assert.equal(await guest.locator('#map').inputValue(),'1')
 console.log('PASS clipboard denied fallback, room autofill, real guest join and map')
 await Promise.all([host.locator('#ready').click(),guest.locator('#ready').tap()])
 await Promise.all(frames.map(f=>f.locator('#skills:not(.idle) #fire').waitFor()))
 // The HUD can become interactive while a socket is still connecting.
 // Verify both transport paths before testing a simultaneous WebSocket cast.
 const deadline=Date.now()+9000
 while(snapshot.some(frames=>frames.length<2)){
   if(Date.now()>deadline)throw Error('No paired fight snapshots on invitation')
   await pages[0].waitForTimeout(60)
 }
 const box=await guest.locator('#fire').boundingBox()
 const cdp=await pages[1].context().newCDPSession(pages[1])
 const touch=down=>cdp.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:down?[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]:[]})
 await Promise.all([pages[0].keyboard.down('2'),touch(true)])
 await pages[0].waitForTimeout(6200)
 await Promise.all([pages[0].keyboard.up('2'),touch(false)])
 await pages[0].waitForTimeout(1700)
 console.log('Samples per seat',JSON.stringify(snapshot.map(seat=>({
   count:seat.length,uses:seat.at(-1)?.stats.map(v=>v.uses),
   active:seat.filter(g=>g.players.some(p=>p.jet)).map(g=>[g.t,...g.players.map(p=>p.jet)])
 }))))
 for(const seat of snapshot){
  const both=seat.filter(g=>g.players.every(p=>p.jet>0))
  assert(both.length>=2&&both.at(-1).t-both[0].t<25)
  const spent=seat.filter(g=>g.players.every(p=>!p.jet&&p.beamRelease&&!p.cd[0]))
  assert(spent.length&&spent.every(g=>g.stats.every(s=>s.uses===1)))
  assert(seat.at(-1).players.every(p=>!p.beamRelease))
  assert(seat.every(g=>g.arena===1))
  assert(seat.filter(g=>g.t>both[0].t&&g.t<both.at(-1).t).every(g=>g.players.every(p=>p.jet>0)))
  assert(seat.at(-1).players.every(p=>!p.jet))
 }
 assert.deepEqual(issues,[])
 console.log('PASS real two-seat limited bursts and releases, no interior dropouts, snapshots',snapshot.map(s=>s.length))
} finally{
 await Promise.allSettled(frames.map(async f=>{for(const id of ['leave','back','return'])if(await f.locator('#'+id).isVisible()){await f.locator('#'+id).click({timeout:1500});break}}))
 await b.close()
}
