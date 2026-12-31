// Exercise the production socket fallback with a rejected handshake and an
// HTTP path that never fails, followed by a healthy replacement connection.
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/client.js','utf8')
const start=src.indexOf('function connect(){'),end=src.indexOf('async function openRoom(')
async function run(){
 let socketCount=0,http=0,time=0,auth=true,ws=null,nextSocket=0,via='HTTP';
 const performance={now:()=>time},location={protocol:'https:',origin:'https://game.invalid'};
 const post=async m=>{http++;return {echo:m.seq}};
 class WebSocket extends EventTarget{
  constructor(){super();socketCount++;this.readyState=0}
  open(){this.readyState=1;this.onopen()}
  close(){this.readyState=3;this.onclose();this.dispatchEvent(new Event('close'))}
  send(str){const {seq}=JSON.parse(str);if(seq===13){this.close();return}
   this.onmessage({data:JSON.stringify({echo:seq-1})})
   this.onmessage({data:JSON.stringify({echo:seq})})
  }
 }
 // CONNECTION CODE
 connect()
 assert.equal((await send({seq:1})).echo,1)
 ws.close()
 for(let seq=2;seq<=11;seq++){time+=400;assert.equal((await send({seq})).echo,seq)}
 assert.equal(http,11);assert.equal(socketCount,2)
 ws.open()
 assert.equal((await send({seq:12})).echo,12)
 assert.equal(via,'WS')
 await assert.rejects(send({seq:13}),/Socket closed/)
 assert.equal(via,'HTTP')
 assert.equal((await send({seq:14})).echo,14)
 console.log('PASS fallback while opening, backoff after failure, successful upgrade, stale replies and socket close')
}
Function('assert','return ('+run.toString().replace('// CONNECTION CODE',()=>src.slice(start,end))+')()')(assert).catch(e=>{console.error(e);process.exitCode=1})
