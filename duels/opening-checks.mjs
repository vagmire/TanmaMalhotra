// Exercise the shipping bundle, including the two actual Blender renders.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import worker from './worker/index.js'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl']})
const url='http://localhost:7091/'
try{
 const html=await (await worker.fetch(new Request(url),{})).text()
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
 await page.goto(url)
 const sizes=[[844,390],[932,430],[640,360],[568,320],[390,844],[320,568],[744,1133],[1024,768],[1280,720],[1366,1024]]
 const decoded=await page.evaluate(()=>Promise.all(['--aquoro','--vulkar','--vista'].map(async name=>{
   const img=new Image(),v=getComputedStyle(document.documentElement).getPropertyValue(name).trim()
   img.src=v.slice(v.indexOf('data:'),v.lastIndexOf(')')).replace(/"$/,'')
   await img.decode()
   return [img.naturalWidth,img.naturalHeight]
 })))
 assert(decoded.every(([w,h])=>w>500&&h>500))
 console.log('Portrait and environment dimensions',decoded)
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height})
   const check=async selectors=>{
    const bad=await page.evaluate(ids=>ids.split(' ').filter(id=>{
      const o=document.getElementById(id),b=o.getBoundingClientRect()
      return b.width<20||b.height<20||b.left<-.01||b.right>innerWidth+.01||b.bottom>innerHeight+.01||b.top<-.01||
       !o.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
    }),selectors)
    assert.deepEqual(bad,[],width+'x'+height+' blocked '+bad)
   }
   await check('lava tide private name format map level quality solo find sound')
   await page.tap('#tide')
   assert.equal(await page.getAttribute('#tide','aria-pressed'),'true')
   if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/opening'+width+'.png'})
   await page.tap('#private')
   await check('lava tide cancel create code join inviteName map format quality')
   await page.tap('#cancel');await page.tap('#lava')
 }
 await page.tap('#tide')
 await page.selectOption('#map','1')
 await page.tap('#solo');await page.waitForSelector('#skip');await page.tap('#skip')
 await page.waitForFunction(()=>!document.getElementById('skills').classList.contains('idle'))
 assert.match(await page.innerText('#skills'),/Water Gun/)
 assert.deepEqual(errors,[])
 console.log('PASS opening, both picks, accessible controls, private and solo entry across '+sizes.length+' sizes')
}finally{await browser.close()}
