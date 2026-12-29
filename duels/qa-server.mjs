import {DatabaseSync} from 'node:sqlite';
import http from 'node:http';import fs from 'node:fs';import {WebSocketServer} from 'ws';
const db=new DatabaseSync(':memory:');
const DB={prepare(sql){let stmt=db.prepare(sql),args=[];return{bind(...a){args=a;return this},async run(){return {meta:stmt.run(...args)}},async first(){return stmt.get(...args)}}}};
// Local test adapter. Reuse the compiled Worker's RPC for all game events.
// The platform's WebSocketPair transport is tested separately after deployment.
let source=fs.readFileSync('worker/index.js','utf8')+'\nexport {rpc};';
let mod=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let srv=http.createServer(async(req,res)=>{
let body='';for await(let chunk of req)body+=chunk;
let r=await mod.default.fetch(new Request('http://127.0.0.1:4599'+req.url,{method:req.method,body:body||undefined,headers:req.headers}),{DB});
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
});new WebSocketServer({server:srv}).on('connection',ws=>{
 const stream={};
 ws.on('message',async data=>{
 const message=JSON.parse(data),reply=await mod.rpc({DB},message,0,stream);
 if(ws.readyState===1)ws.send(JSON.stringify({...reply,echo:message.seq}))
})});
srv.listen(4599,'127.0.0.1',()=>console.log('Ready for online tests at http://127.0.0.1:4599'));
