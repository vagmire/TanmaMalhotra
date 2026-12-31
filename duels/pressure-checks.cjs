// Compare repeatable inputs only. These are not human win rates.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {botInput,step,duel,dist}=Function(fs.readFileSync(__dirname+'/arena.js','utf8')+';return {botInput,step,duel,dist}')();
const rng=s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
const n=12;
for(const mode of ['direct','tap'])for(const level of (mode==='direct'?[1,2]:[0,1,2])){
 const count={wins:0,losses:0,draws:0};
 for(let a=0;a<2;a++)for(let h=0;h<2;h++)for(let j=0;j<n;j++){
   const game=duel([h,1-h],false,j,a),[p,b]=game.players,brain={next:55},random=rng(234+j);
   while(game.winner===null){
    const u={x:0,z:0,held:false,key:-1,lift:0,aim:0};
    if(mode==='tap'&&!(game.t%6)&&!p.cd[0]&&p.energy>=4)u.key=0;
    if(mode==='direct'){
      u.x=Math.sin(p.angle);u.z=Math.cos(p.angle);u.held=true;
      u.key=!p.cd[2]&&dist(p,b)<6?2:!p.cd[1]?1:-1;
      if(u.key!==-1&&p.energy<(u.key===2?11:7))u.key=-1;
    }
    const ai=botInput(game,level,brain,random);
    step(game,[u,ai]);
   }
   count[['wins','losses','draws'][game.winner]]++;
 }
 console.log('Player script',mode,'level',level,count);
 if(mode==='tap')assert.equal(count.wins,0);
 if(mode==='direct'&&level===2)assert(count.losses>=2*n);
}
// Holding a single button, and separately tapping only the fast projectile.
// Use the same seeds on both maps and count actual match outcomes.
for(const mode of ['hold','gun']){
 let wins=0;
 for(let a=0;a<2;a++)for(let h=0;h<2;h++)for(let j=0;j<15;j++){
   const game=duel([h,1-h],false,j,a),p=game.players[0],brain={next:55},random=rng(234+j);
   while(game.winner===null){
     const u={x:0,z:0,key:mode==='gun'&&!p.cd[1]?1:-1,held:mode==='hold'};
     step(game,[u,botInput(game,0,brain,random)]);
   }
   wins+=game.winner===0
 }
 console.log('Stationary Easy player wins out of 60',mode,wins);
 if(mode==='hold')assert.equal(wins,0);
 else assert(wins<30,'Repeated quick shots alone usually beat Easy');
}
