// Compare a Mid GPU frame with identical positions, full RGBA shadows
// and one draw per visible forest sector. Keep GL readback in QA only.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
const read=file=>fs.readFileSync(file,'utf8')
const source=read('graphics.js').replace('if(compactMode&&!arenaIndex)queueForest();','if(!referenceDraw&&compactMode&&!arenaIndex)queueForest();')
assert(source.includes('if(!referenceDraw&&compactMode'))
const hooks=`
let referenceDraw=false;
window.mobileProbe=()=>{
 trackFrame=()=>{};
 const tier=$('quality');tier.selectedIndex=1;tier.dispatchEvent(new Event('change'));
 if(!renderer.isWebGLRenderer||!compactMode)throw Error('Mobile WebGL required');
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const pixels=new Uint8Array(w*h*4),reference=new Uint8Array(w*h*4);
 const read=dest=>gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dest);
 let now=1000;latest=last=now;frame(now+=1000/30);
 const data=[];
 const tex=gl.texSubImage2D.bind(gl);
 let bytes=0,bufferBytes=0;
 const transfer=gl.bufferSubData.bind(gl);
 gl.bufferSubData=(...args)=>{
   const a=args[2];
   bufferBytes+=args[4]?args[4]*a.BYTES_PER_ELEMENT:a.byteLength;
   return transfer(...args)
 };
 gl.texSubImage2D=(...args)=>{
   const src=args.find(x=>ArrayBuffer.isView(x));
   if(src&&args[4]===shadeSize&&args[5]===shadeSize)bytes+=src.byteLength;
   return tex(...args)
 };
 for(const mode of ['clash','heavy','volcano','ring']){
   const heavy=mode!=='clash';
   seatNo=0;orbit=0;renderAt=0;round=duel(mode==='volcano'?[0,0]:[0,1],false,0,Number(mode==='ring'));active=true;playing=true;
   state={phase:'fight',people:[{name:'Player'},{name:'Peer'}]};
   snap=true;seen=0;clearFX();resetView();show('home',false);show('hud',true);display();
   latest=now+=1000/30;frame(now);
   for(let t=1;t<=26;t++){
    const u={...idle(),key:heavy&&t===1?5:-1,held:!heavy,z:t>10&&!heavy?.43:0};
    step(round,[u,u]);
    if(!(heavy?[12,18,24]:[2,11,20]).includes(t))continue;
    rig.fresh=true;orbit=t*.83;bytes=bufferBytes=0;
    latest=now+=1000/30;renderAt=0;frame(now);
    const {calls,triangles}=renderer.info.render;
    read(pixels);
    const compact=bytes,uploads=bufferBytes;
    let weighted=0,original=0;
    for(const b of actors){
      const rig=mobileRigs.get(b),attrs=rig.mesh.geometry.attributes;
      original+=24*(rig.flexEnd-rig.rigidEnd);weighted+=24*rig.flexCount;
      for(const part of rig.parts)if(part.order){
        for(const key of ['position','normal','color']){
          const src=part.geo.attributes[key].array,dst=attrs[key].array;
          for(let j=0;j<part.order.length;j++)for(let c=0;c<3;c++){
            if(dst[3*part.order[j]+c]!==src[3*j+c])throw Error('Mismatched rig attribute '+key)
          }
        }
      }
    }
    const masks=actors.map(({shade})=>{
      const old=shade.material,alpha=old.map.image.data;
      const data=new Uint8Array(alpha.length*4);data.fill(255);
      for(let j=0;j<alpha.length;j++)data[4*j+3]=alpha[j];
      const map=new T.DataTexture(data,shadeSize,shadeSize);
      map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
      shade.material=new T.MeshBasicMaterial({color:old.color,map,fog:false,transparent:true,depthWrite:false});
      return old
    });
    referenceDraw=true;bytes=0;
    beginPass();
    try{renderer.render(scene,camera)}finally{finishPass();referenceDraw=false}
    read(reference);
    actors.forEach(({shade},i)=>{
      shade.material.map.dispose();shade.material.dispose();shade.material=masks[i]
    });
    let changed=0,maxDiff=0;
    for(let j=0;j<pixels.length;j+=4){
     const delta=Math.max(Math.abs(pixels[j]-reference[j]),Math.abs(pixels[j+1]-reference[j+1]),Math.abs(pixels[j+2]-reference[j+2]));
     if(delta>2)changed++;maxDiff=Math.max(maxDiff,delta)
    }
    data.push({name:mode,t,calls,full:renderer.info.render.calls,triangles,raw:renderer.info.render.triangles,
      compact,rgba:bytes,uploads,weighted,original,changed,maxDiff,pixelCount:w*h,glError:gl.getError()})
   }
 }
 return data
}
`
const src=['import * as T from "./three.js";',read('arena.js'),source,read('client.js').replaceAll('requestAnimationFrame(frame)',''),hooks].join('\n')
const js=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,minify:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,480))})
 const url='http://localhost:4566/'
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:read('page.html').replace('/*GAME*/',()=>js)}))
 await p.goto(url)
 const rows=await p.evaluate(()=>window.mobileProbe())
 console.table(rows)
 assert.deepEqual(errors,[])
 for(const row of rows){
  assert.equal(row.glError,0)
  assert.equal(row.raw,row.triangles)
  assert(row.weighted>0&&row.weighted<row.original&&row.uploads>=row.weighted)
  assert.equal(row.compact,2*96*96)
  assert.equal(row.rgba,row.compact*4)
  assert(row.calls<=row.full)
  assert(row.changed/row.pixelCount<.0002)
 }
 assert(rows.some(r=>r.name==='clash'&&r.full-r.calls>=5))
 console.log('PASS matched visible forest geometry, one-channel shadow masks, frame parity')
}finally{await browser.close()}
