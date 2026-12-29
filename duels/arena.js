// Authoritative simulation. All durations are 30 Hz ticks.
const clip=(v,n=1)=>Math.min(n,Math.max(-n,Number.isFinite(v)?v:0));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const timers=[5,14,29,8,0,115,0,10],costs=[4,7,11,0,0,27,0,0];
// Keep the enlarged fighters clear of one another while leaving room for a melee approach.
const bodyGap=4.7,cutReach=6.15;
function fighter(i,kind,offset=0){
 return {kind,x:i?5:-5,z:i?offset:-offset,y:0,vx:0,vz:0,angle:i?-Math.PI/2:Math.PI/2,hp:100,energy:100,stamina:100,flight:false,height:3.7,dive:0,inv:0,hit:0,attack:0,cast:0,jet:0,dash:0,lock:0,wind:0,cd:Array(8).fill(0)}
}
function pools(){return [-1,1].map(i=>({x:5*i,z:7.55*i,type:'lake',r:5.68,life:999999}))}
function lake(g,p){return g.zones.find(a=>a.type==='lake'&&dist(a,p)<a.r-.7)}
function mobilityCooldown(p){return p.kind?(p.dive?8:46):4}
// A ray against the arena's short stone columns. Low strikes stop at the
// near face. Attacking over the top and breaking cover remain viable.
function coverDistance(g,p,q){
 const d=dist(p,q);
 if(!d)return Infinity;
 let stop=Infinity;
 const dx=(q.x-p.x)/d,dz=(q.z-p.z)/d;
 for(const [x,z] of g.pillars){
  const along=(x-p.x)*dx+(z-p.z)*dz,across=(x-p.x)*dz-(z-p.z)*dx;
  if(Math.abs(across)>.98)continue;
  const half=Math.sqrt(Math.max(0,.98*.98-across*across));
  const from=Math.max(0,along-half),to=Math.min(d,along+half);
  if(from>to)continue;
  const base=p.y+(q.y-p.y)*(p.y>q.y?to:from)/d;
  if(base<.56)stop=Math.min(stop,from)
 }
 return stop
}
function duel(types,best=true,seed=0){
 const offset=[0,1.8,-1.8][seed%3];
 return {best,seed,history:[],stats:types.map(()=>({hits:0,uses:0,damage:0,dodges:0,heavy:0})),number:1,score:[0,0],rest:0,t:0,serial:0,players:types.map((k,i)=>fighter(i,k,offset)),zones:pools(),pillars:[[-8,4],[8,-4],[0,10],[0,-10]],events:[],shots:[],winner:null}
}
function step(g,inputs){
 if(g.winner!==null)return;
 g.t++;
 if(g.rest){
  if(!--g.rest){
   const next=duel(g.players.map(p=>p.kind),g.best,g.seed+g.number);
   for(const key of ['players','zones','shots','pillars','events'])g[key]=next[key];
   g.number++;g.start=g.t;g.clash=false
  }
  return
 }
 const P=g.players,D=[0,0],K=[0,0];
 function event(i,k,x=P[i].x,z=P[i].z){g.events.push({i,k,x,z,id:++g.serial,t:g.t});if(g.events.length>18)g.events.shift()}
 function zone(type,x,z,r,life,owner){
  if(g.zones.length>=24)g.zones.splice(2,1);
  g.zones.push({type,x,z,r,life,owner})
 }
 function hit(i,d,push=0,credit=true){
  const q=P[1-i];if(q.inv||q.dive){if(q.inv&&!q.saved){q.saved=true;g.stats[1-i].dodges++;event(1-i,9)}return}
  if(credit)g.stats[i].hits++;D[1-i]+=d;K[1-i]+=push
 }
 for(let i=0;i<2;i++){
  const p=P[i],u=inputs[i],k=u.key,n=Math.hypot(u.x,u.z),x=u.x/Math.max(1,n),z=u.z/Math.max(1,n);
  p.cd=p.cd.map(t=>Math.max(0,t-1));
  for(const name of ['lock','inv','dive','hit','attack','cast','jet'])if(p[name])p[name]--;
  if(!p.inv)p.stamina=Math.min(100,p.stamina+.54);
  if(!u.held&&k!==0)p.jet=0;
  if(!p.jet)p.energy=Math.min(100,p.energy+.47);
  const water=lake(g,p);
  // Expire the dive before accepting fresh input. The same lockout applies
  // to manual and automatic resurfacing.
  if(p.dive===1){p.dive=0;p.cd[3]=mobilityCooldown(p);event(i,10)}
  if(k===3&&!p.cd[3]){
   if(!p.kind){p.flight=!p.flight;p.cd[3]=mobilityCooldown(p);event(i,3)}
   else if(p.dive){p.dive=0;p.cd[3]=mobilityCooldown(p);event(i,10)}
   else if(water&&p.energy>=15){p.energy-=15;p.dive=75;p.cd[3]=mobilityCooldown(p);p.cut=p.jet=p.wind=0;event(i,3)}
  }
  if(k===7&&p.cd[7]<=4)p.buffer=g.t+4;
  if(p.buffer>=g.t&&!p.cd[7]&&p.stamina>=24){
   let s=p.x*Math.cos(p.angle)-p.z*Math.sin(p.angle)>0?-1:1;
   p.dx=n>.1?u.x/n:s*Math.cos(p.angle);p.dz=n>.1?u.z/n:-s*Math.sin(p.angle);
   p.stamina-=24;p.inv=7;p.dash=6;p.saved=false;p.cd[7]=10;p.cut=p.wind=p.jet=p.lock=p.buffer=0;event(i,7)
  }
  if(p.flight)p.height=Math.max(1.6,Math.min(7,p.height+clip(u.lift)*.15));
  p.swim=!!(water&&p.kind);p.y+=((p.flight?p.height:p.dive?-1.6:p.swim?-.55:0)-p.y)*.22;
  const speed=(p.flight?9:p.dive?11:p.swim?9.7:7.5)*(p.wind?.46:p.jet?.78:1);
  p.vx+=(x*speed-p.vx)*.36;p.vz+=(z*speed-p.vz)*.36;
  if(p.dash){p.vx=p.dx*(12+3*p.dash);p.vz=p.dz*(12+3*p.dash);p.dash--}
  p.x+=p.vx/30;p.z+=p.vz/30;
  if(p.dive&&water){
   const d=dist(p,water),r=water.r-.86;
   if(d>r){
    const nx=(water.x-p.x)/d,nz=(water.z-p.z)/d;
    p.x=water.x-nx*r;p.z=water.z-nz*r;slide(p,nx,nz)
   }
  }
  else if(p.dive)p.dive=0;
 }
 // Remove blocked inward velocity, retaining the tangent so movement can
 // slide along obstacles without extrapolating a dash through solid ground.
 function slide(p,x,z){
  const inward=p.vx*x+p.vz*z;
  if(inward<0){p.vx-=inward*x;p.vz-=inward*z}
 }
 function separate(a,b,r,m){
  let d=dist(a,b);if(d>=r)return;
  let x=d?(a.x-b.x)/d:1,z=d?(a.z-b.z)/d:0;
  if(m===1)slide(a,x,z);
  a.x+=x*(r-d)*m;a.z+=z*(r-d)*m;
  if(m===.5){b.x-=x*(r-d)*m;b.z-=z*(r-d)*m}
 }
 for(let j=0;j<6;j++){
  if(!P.some(p=>p.dive)&&Math.abs(P[0].y-P[1].y)<2.6)separate(P[0],P[1],bodyGap,.5);
  for(const p of P){
   if(p.y<1.6&&!p.dive)for(const [x,z] of g.pillars)separate(p,{x,z},1.82,1);
   let r=Math.hypot(p.x,p.z);if(r>15){slide(p,-p.x/r,-p.z/r);p.x*=15/r;p.z*=15/r}
  }
 }
 for(let i=0;i<2;i++){
  const p=P[i],q=P[1-i],u=inputs[i],d=dist(p,q);
  p.swim=!!(p.kind&&lake(g,p));
  if(!q.dive&&!g.zones.some(a=>a.type==='steam'&&dist(a,q)<a.r))p.angle=Math.atan2(q.x-p.x,q.z-p.z);
  p.aim=p.angle+clip(u.aim)*Math.PI;
  if(p.cut&&!--p.cut){event(i,2);if(d<cutReach&&Math.abs(p.y-q.y)<3.6&&coverDistance(g,p,q)>d&&Math.cos(p.dir-Math.atan2(q.x-p.x,q.z-p.z))>.39)hit(i,p.kind?18:20,19)}
  if(p.wind&&!--p.wind){
   event(i,5,p.tx,p.tz);p.cast=18;p.lock=6;
   if(p.kind)g.shots.push({id:++g.serial,k:1,i,x:p.x,z:p.z,y:1,a:p.dir,life:49});
   else zone('lava',p.tx,p.tz,3.7,61,i);
   continue
  }
  if([1,2,5].includes(u.key)&&!p.cd[u.key]){p.next=u.key;p.exp=g.t+6}
  const k=p.exp>=g.t?p.next:u.held||u.key===0?0:-1;
  if(k<0||p.dive||p.dash||p.wind||p.lock||p.cd[k]||p.energy<costs[k])continue;
  p.exp=0;p.energy-=costs[k];p.cd[k]=timers[k];p.lock=[1,4,7,0,0,0][k];p.attack=9;p.jet=0;g.stats[i].uses++;
  if(k===5){
   p.wind=p.kind?14:16;p.dir=p.aim;p.tx=p.x+Math.sin(p.aim)*Math.min(17,d);p.tz=p.z+Math.cos(p.aim)*Math.min(17,d);g.stats[i].heavy++;event(i,11,p.tx,p.tz)
  }else if(k===1){
   event(i,1);g.shots.push({id:++g.serial,k:0,i,x:p.x,z:p.z,y:p.y+2.4,a:p.aim,life:32})
  }else if(k===2){event(i,12);p.cut=3;p.dir=p.aim;p.vx+=Math.sin(p.aim)*10;p.vz+=Math.cos(p.aim)*10}
  else{p.jet=5;p.pulse=true;event(i,0)}
 }
 const on=P.map((p,i)=>{
  if(!p.jet){delete p.jetRange;return false}
  const q=P[1-i],d=dist(p,q);
  const range=Math.min(14,d),end={x:p.x+Math.sin(p.aim)*range,z:p.z+Math.cos(p.aim)*range,y:q.y};
  p.jetRange=Math.min(range,coverDistance(g,p,end));
  return p.jetRange>=d&&Math.cos(p.aim-Math.atan2(q.x-p.x,q.z-p.z))>.965
 });
 g.clash=!!(on[0]&&on[1]&&P[0].kind!==P[1].kind);
 function steam(x,z){if(!g.zones.some(a=>a.type==='steam'&&dist(a,{x,z})<2))zone('steam',x,z,2.15,34)}
 if(g.clash)steam((P[0].x+P[1].x)/2,(P[0].z+P[1].z)/2);
 for(let i=0;i<2;i++){
  let p=P[i],q=P[1-i];
  if(p.jet&&p.pulse&&on[i]&&!g.clash){
    const wet=lake(g,q)&&q.y<1;
    hit(i,p.kind?4:wet?3:4,p.kind?6:0);
    if(!p.kind&&!wet&&!q.dive&&!q.inv)q.burn=22;
    p.pulse=false;
  }
 }
 // Resolve a newly applied burn on the same tick for either seat.
 for(let i=0;i<2;i++){
  const p=P[i];
  if(p.burn){
    if(p.dive||lake(g,p)&&p.y<1)p.burn=0;
    else if(!--p.burn)hit(1-i,2,0,false)
  }
 }
 for(let s of g.shots){
  const q=P[1-s.i],v=s.k?.61:P[s.i].kind?1.18:1.02;
  const prev={x:s.x,z:s.z,y:s.y-1.8};
  s.y+=(q.y+1.8-s.y)*Math.min(1,v/Math.max(.01,dist(q,s)));s.x+=Math.sin(s.a)*v;s.z+=Math.cos(s.a)*v;s.life--;
  if(!s.k&&Number.isFinite(coverDistance(g,prev,{x:s.x,z:s.z,y:s.y-1.8}))){s.life=0;continue}
  if(s.k)g.pillars=g.pillars.filter(([x,z])=>Math.hypot(x-s.x,z-s.z)>2.8);
  if(s.k&&s.life%6===0)zone('water',s.x,s.z,2,68,s.i)
 }
 for(let s of g.shots)for(let o of g.shots)if(o.life&&s.life&&o.i!==s.i&&!s.k&&!o.k&&P[0].kind!==P[1].kind&&dist(s,o)<1.16){s.life=o.life=0;steam(s.x,s.z)}
 g.shots=g.shots.filter(s=>{
  if(!s.life||Math.hypot(s.x,s.z)>18)return false;
  let q=P[1-s.i];
  if((s.k?dist(q,s)<3.3&&q.y<3.25:Math.hypot(s.x-q.x,s.z-q.z,s.y-q.y-1.8)<1.52)){hit(s.i,s.k?30:P[s.i].kind?10:12,s.k?27:P[s.i].kind?8:3);return false}
  return true
 });
 for(const a of g.zones.slice())if(a.type==='lava'){
  if(g.zones.some(b=>['water','lake'].includes(b.type)&&dist(a,b)<b.r)){a.type='stone';steam(a.x,a.z);continue}
  let q=P[1-a.owner];if(dist(q,a)<a.r&&q.y<4.4){if(a.life===61)hit(a.owner,28,23);else if((61-a.life)%15===0)hit(a.owner,2,0,false)}
  g.pillars=g.pillars.filter(([x,z])=>dist(a,{x,z})>a.r)
 }
 g.zones=g.zones.filter(a=>a.type==='lake'||--a.life>0);
 for(let i=0;i<2;i++)if(D[i]){
  const p=P[i];g.stats[1-i].damage+=Math.min(p.hp,D[i]);p.hp=Math.max(0,p.hp-D[i]);p.hit=6;
  if(D[i]>=15)p.cut=p.wind=p.jet=0;
  p.vx-=Math.sin(p.angle)*K[i];p.vz-=Math.cos(p.angle)*K[i];event(i,8)
 }
 if(P.some(p=>!p.hp)){
  const w=P[0].hp===P[1].hp?2:P[0].hp?0:1;g.history.push(w);g.lastWin=w;if(w<2)g.score[w]++;
  if(g.best&&g.number<3&&Math.max(...g.score)<2)g.rest=54;
  else g.winner=g.score[0]===g.score[1]?2:g.score[0]>g.score[1]?0:1
 }
}
