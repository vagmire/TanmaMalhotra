// Test the actual end-of-match renderer on both sides of a shared result.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync(f,'utf8')
const src='import * as T from "./three.js";\n'+read('arena.js')+'\n'+read('graphics.js')+'\n'+read('client.js').replaceAll('requestAnimationFrame(frame)','')+`
window.showWinner=([kind,seat,who,long,mode])=>{
 renderAt=0;latest=last=performance.now();playing=active=true;round=null;state=null;solo=mode==='solo';auth=solo?null:{};
 const game=duel([kind,kind],true,0,kind);
 const people=[{name:long?'WWWWWWWWWWWWWWWW':'Tanmay',kind},{name:solo?'COMPUTER':'Vega',kind}];
 const d={game,me:seat,phase:'fight',people,series:[2,1],matchNo:3,matchId:'v'+kind};
 apply(d);frame(latest+45)
 game.winner=who;game.history=who===2?[0,1,2]:[0,1,who];game.t=1944;game.number=3;
 game.score=who===2?[1,1]:who?[1,2]:[2,1];game.players[0].hp=who?0:11;game.players[1].hp=who===1?11:0;
 game.stats[seat]={damage:197,dodges:3,uses:16,hits:10,heavy:1};
 if(mode==='cancel'){d.cancelled=true;d.reason='Opponent left';game.t=0;game.history=[]}
 apply({...d,phase:'over'});
 const sample=()=>{
   const b=actors[who]
   return b?[b.hp,b.wearTier,b.victoryPose,actors[1-who].g.visible,b.wonTime]:[]
 }
 frame(finishAt+120);const initial=sample()
 for(const t of [920,1020,1170,1320,1470,1620,1770])frame(finishAt+t);
 return {initial,end:sample(),hp:game.players.map(p=>p.hp)}
}
`
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-webgl','--disable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const url='http://localhost:4663/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 await p.addStyleTag({content:'#out{animation:none!important}'})
 for(const [w,h,kind,seat,who,long,mode] of [[844,390,0,0,0],[844,390,1,1,0],[390,844,1,0,0],[568,320,0,1,0,true],[320,568,1,1,0,true],[1280,720,0,0,1],[1024,768,1,1,1],[840,390,1,0,1,false,'solo'],[844,390,1,1,2],[640,360,0,1,2,false,'cancel']]){
  await p.setViewportSize({width:w,height:h})
  const pose=await p.evaluate(v=>window.showWinner(v),[kind,seat,who,long,mode])
  const name=await p.textContent('#winnerName')
  assert.equal(name,who===2?'':who?(mode==='solo'?'COMPUTER':'Vega'):long?'W'.repeat(16):'Tanmay')
  assert.equal(await p.textContent('#result'),mode==='cancel'?'CANCELLED':who===2?'DRAW':who===seat?'VICTORY':'DEFEAT')
  if(who<2){
   assert.equal(pose.hp[who],11);assert.equal(pose.initial[3],true)
   assert.deepEqual(pose.end.slice(0,4),[11,4,true,false])
   assert(pose.end[4]>.55)
   assert((await p.textContent('#winnerCreature')).includes(kind?'Aquoro':'Vulkar'))
  }
  const bad=await p.evaluate(()=>[...document.querySelectorAll('#out button,#winnerName,#winnerCreature,#score,#result')].filter(el=>{
   const r=el.getBoundingClientRect()
   return r.width&&(r.y<-.2||r.bottom>innerHeight+.2||r.left<-.2||r.right>innerWidth+.2||el.matches('button')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
  }).map(el=>el.id))
  console.log(w,h,kind,seat,who,name,bad)
  if(process.env.QA_SHOTS)await p.screenshot({path:process.env.QA_SHOTS+'/win'+[w,kind,seat,who].join('-')+'.png'})
  assert.deepEqual(bad,[])
 }
 assert.deepEqual(errors,[]);console.log('PASS winning name and creature, same-element poses, preserved wear, draw, cancellation, solo and online controls')
}finally{await browser.close()}
