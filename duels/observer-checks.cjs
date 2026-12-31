const fs=require('fs'), assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:');
const DB={prepare(sql){
 const stmt=db.prepare(sql);
 let args=[];
 return {bind(...values){args=values;return this},async first(){return stmt.get(...args)}, async run(){return {meta:stmt.run(...args)}}}
}};
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
let now=1000000,listener,output=[],closed;
class WebSocketPair{constructor(){this.client={};this.server={accept(){},addEventListener(ev,fn){listener=fn},send(s){output.push(JSON.parse(s))},close(code){closed=code}}}}
const {rpc,observer}=Function('Date','WebSocketPair','Response',read('arena.js')+'\n'+read('service.js').split('export default')[0]+'\nreturn {rpc,observer}')({now:()=>now},WebSocketPair,class {});
const send=m=>rpc({DB},m);
(async()=>{
const a=await send({op:'create',kind:0,name:'A',best:false}),b=await send({op:'join',code:a.code,kind:1,name:'B'});
const seat=p=>{let seq=0;return op=>send({op,token:p.token,code:p.code,seq:++seq})};
const h=seat(a),g=seat(b);
let d=await h('enableView');assert(d.watchKey?.length===36);observer(DB);
await listener({data:JSON.stringify({code:a.code,key:d.watchKey})});assert(output.at(-1).game===null);
await h('ready');await g('ready');for(let i=0;i<28;i++){
 now+=250;await h('input');await g('input');await listener({data:'watch'});
 assert(!closed);
 assert(!JSON.stringify(output.at(-1)).includes(d.watchKey));
}
const last=output.at(-1);assert.equal(last.phase,'fight');assert.equal(last.game.players.length,2);assert(last.matchId);
await h('disableView');now+=250;await listener({data:'watch'});assert.equal(closed,4003);
console.log('PASS simulated observer,',output.length,'frames across lobby/intro/fight, match ID and 4003 revocation')
})().catch(e=>{console.error(e);process.exitCode=1})
