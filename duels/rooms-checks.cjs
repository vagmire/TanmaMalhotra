const source=require('node:fs').readFileSync(__dirname+'/service-checks.cjs','utf8').split('(async()=>{')[0].replace("const rpc=Function","const {rpc,watchFrame}=Function").replace("return rpc'","return {rpc,watchFrame}'")
async function test(){
 function client(d){
  let seq=0;
  return (op='input',data={})=>send({op,token:d.token,code:d.code,seq:++seq,receipt:seq-1,...data})
 }
 // Preserve an unused invite but invalidate all controls from the departing seat.
 const h=await send({op:'create',best:false}),a=client(h);
 let first=await send({op:'join',code:h.code,kind:1}),former=client(first);
 await a('ready');await former('leave');
 const waiting=await a();assert.equal(waiting.people.length,1);assert(!waiting.people[0].ready)
 const q=await send({op:'join',code:h.code,kind:1}),b=client(q);
 assert((await former('ready')).error);assert.equal((await b()).people.length,2)
 const view=(key)=>watchFrame(DB,h.code,key);
 assert.equal(await view(crypto.randomUUID()),null)
 assert(!(await b('enableView')).watchKey);
 const key=(await a('enableView')).watchKey;assert(key);
 assert.deepEqual(Object.keys(await view(key)).sort(),['game','matchId','paused','phase'])
 assert(!(await b()).watchKey);await a('disableView');assert.equal(await view(key),null);
 const enabled=await a('enableView');assert.notEqual(key,enabled.watchKey)
 let pairKey,gameId;const wins=[0,0];
 for(let i=0;i<8;i++){
  const kind=i%2;
  const p=await a('ready',{kind});assert(p.people[0].ready);
  const d=await b('ready',{kind:1-kind});assert.equal(d.matchNo,i+1);assert.equal(d.phase,'intro');
  assert.notEqual(d.matchId,gameId);gameId=d.matchId;pairKey??=d.rival;assert.equal(d.rival,pairKey)
  assert.deepEqual(d.game.players.map(v=>[v.kind,v.hp,v.energy]),[[kind,100,100],[1-kind,100,100]]);
  assert.deepEqual(d.series,wins);
  await a('input',{skip:true});await b('input',{skip:true});now+=400;
  let z;
  for(let n=0;n<175;n++){
   await a('input',{held:true,x:.6});z=await b();
   if(z.phase==='over')break;
   now+=100
  }
  assert.equal(z.phase,'over');assert.equal(z.game.winner,0);
  wins[0]++;assert.deepEqual(z.series,wins)
  const f=await view(enabled.watchKey);assert.equal(f.matchId,gameId);assert.equal(f.phase,'over');
  assert(!JSON.stringify(f).includes(pairKey));assert(!JSON.stringify(f).includes(h.token));
  const row=db.prepare('SELECT rev FROM duels_v5 WHERE code=?')
  const rev=row.get(h.code).rev;await view(enabled.watchKey);assert.equal(row.get(h.code).rev,rev)
 }
 await b('leave');assert.equal(await view(enabled.watchKey),null);await a('leave')
 now+=86400000;
 const [u,v]=await Promise.all([0,1].map(kind=>send({op:'rival',kind,rival:pairKey})));
 assert(u.token&&v.token);assert.equal(u.code,v.code);assert.notEqual(u.code,h.code);assert.notEqual(u.me,v.me)
 assert.equal(u.rival,pairKey);
 assert((await send({op:'rival',rival:'typo'})).error);
 const reserved=await send({op:'rival',rival:crypto.randomUUID()});
 assert((await send({op:'join',code:reserved.code})).error);
 const m=await send({op:'find'});assert.notEqual(m.code,reserved.code)
 assert((await send({op:'join',code:m.code})).error);
 const n=await send({op:'find'});assert.equal(n.code,m.code)
 const p=client(m),r=client(n);assert(!(await p('enableView')).watchKey);
 const start=await p('ready');assert.equal(start.readyMs,30000);
 let res,other;
 for(let k=0;k<60;k++){now+=500;res=await p();other=await r()}
 assert(res.requeue);assert(!other.requeue);assert(other.error)
 console.log('PASS private invite reuse and stale seat rejection, 8 rematches with reselection, series, read-only revocable observer, next-day pairing and public queue timeout')
}
Function('require','__dirname',source+';('+test.toString()+')().catch(e=>{console.error(e);process.exitCode=1})')(require,__dirname)
