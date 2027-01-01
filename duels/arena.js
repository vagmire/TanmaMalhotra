// Authoritative simulation. All durations are 30 Hz ticks.
const clip=(v,n=1)=>Math.min(n,Math.max(-n,Number.isFinite(v)?v:0));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// One thermal budget spans taps, a held cast and interruptions. The fifth
// pulse gets its full five-tick tail, followed by 66 ticks of recovery.
const beamLimit=5,beamRecovery=66;
const timers=[5,14,29,8,0,115,0,10],costs=[4,7,11,0,0,27,0,0];
// Keep the enlarged fighters clear of one another while leaving room for a melee approach.
const bodyGap=4.7,cutReach=6.15,roundTicks=75*30;
// Short-lived particles and channel pulses expire in 600 ms. Retain a
// discrete launch cue across one delayed snapshot, never another hit.
function cueAlive(t,e){
 return t-e.t<=18||t-e.t<=45&&(e.interrupted||e.k===1||e.k===5||e.k===11||e.k===12)
}
function fighter(i,kind,offset=0){
 return {kind,x:i?5:-5,z:i?offset:-offset,y:0,vx:0,vz:0,angle:i?-Math.PI/2:Math.PI/2,hp:100,energy:100,stamina:100,flight:false,afloat:false,height:3.7,dive:0,exposed:false,chain:[],inv:0,hit:0,attack:0,cast:0,jet:0,beamHeat:0,beamCool:0,beamRelease:false,dash:0,lock:0,wind:0,cd:Array(8).fill(0)}
}
// Arena 1 restores the first basalt arena's pools and four cover positions.
// Share the same measurements with both renderers and the server.
function pools(arena=0){
 const [x,z,r]=arena===1?[10,6,3.7]:[5,7.55,5.68];
 return [-1,1].map(i=>({x:x*i,z:z*i,type:'lake',r,life:999999}))
}
function lake(g,p){return g.zones.find(a=>a.type==='lake'&&dist(a,p)<a.r-.7)}
function mobilityCooldown(p){return p.kind===2?51:p.kind===3?60:p.kind===1?(p.dive?8:46):4}
function mobilityCost(p){return p.kind===3?12:p.kind===2||p.kind===1&&!p.dive?15:0}
function beamReach(kind){return kind===2?15.5:kind===3?12.5:14}
function windTicks(kind){return kind===2?15:kind===3?13:kind===1?14:16}
function waveUser(kind){return kind===1||kind===3}
function moveSpeed(p){
 const ground=p.kind===2?8.1:p.kind===3?(p.stride?10.65:7.15):7.5;
 const base=p.flight?9:p.dive?11:p.swim?9.7:p.afloat?5.8:p.shallows?ground*.79:ground;
 return base*(p.wind?.46:p.jet?.78:1)
}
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
function duel(types,best=true,seed=0,arena=0){
 arena=arena===1?1:0;
 const offset=[0,1.8,-1.8][seed%3];
 return {best,seed,arena,left:roundTicks,timedOut:false,history:[],stats:types.map(()=>({hits:0,uses:0,damage:0,dodges:0,heavy:0})),number:1,score:[0,0],rest:0,t:0,serial:0,players:types.map((k,i)=>fighter(i,k,offset)),zones:pools(arena),pillars:arena?[[-7,5],[7,-5],[0,9],[0,-9]]:[[-8,4],[8,-4],[0,10],[0,-10]],events:[],shots:[],winner:null}
}
function shotSpeed(s,kind){return s.k?(kind===3?.76:.61):kind===2?1.39:kind===3?.95:kind===1?1.18:1.02}
// Both the server and the bounded visual preview use this sweep. Only
// the server supplies live projectiles and damage or terrain callbacks.
function advanceShots(g,zone,steam,hit){
 const P=g.players;
 const previous=[];
 let wave=false;
 for(let s of g.shots){
  const q=P[1-s.i],v=shotSpeed(s,P[s.i].kind);
  const prev={x:s.x,z:s.z,y:s.y-1.8};
  previous.push(prev);
  s.y+=(q.y+1.8-s.y)*Math.min(1,v/Math.max(.01,dist(q,s)));s.x+=Math.sin(s.a)*v;s.z+=Math.cos(s.a)*v;s.life--;
  if(!s.k&&Number.isFinite(coverDistance(g,prev,{x:s.x,z:s.z,y:s.y-1.8}))){s.life=0;continue}
  if(s.k){
   wave=true;
   if(P[s.i].kind===1&&s.life%6===0)zone('water',s.x,s.z,2,68,s.i)
  }
 }
 // All low shots test the same cover this tick. Breaking a pillar mid-loop
 // let Ember through only when the wave's owner was processed first.
 if(wave)g.pillars=g.pillars.filter(([x,z])=>!g.shots.some(s=>s.k&&Math.hypot(x-s.x,z-s.z)<=(s.crest?2.1:2.8)));
 // Sweep relative positions in 3D. A horizontal crossing alone must not
 // cancel a shot flying well above the other, even while a dragon lands.
 if(P[0].kind!==P[1].kind)for(let i=0;i<g.shots.length;i++)for(let j=i+1;j<g.shots.length;j++){
  const s=g.shots[i],o=g.shots[j];
  if(!s.life||!o.life||s.k||o.k||s.i===o.i)continue;
  const a=previous[i],b=previous[j],x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
  const dx=s.x-o.x-x,dy=s.y-o.y-y,dz=s.z-o.z-z;
  const t=Math.max(0,Math.min(1,-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)));
  if(Math.hypot(x+t*dx,y+t*dy,z+t*dz)<1.16){
   s.life=o.life=0;
   steam((a.x+b.x+(s.x+o.x-a.x-b.x)*t)/2,(a.z+b.z+(s.z+o.z-a.z-b.z)*t)/2)
  }
 }
 g.shots=g.shots.filter(s=>{
  if(!s.life||Math.hypot(s.x,s.z)>18)return false;
  let q=P[1-s.i];
  const kind=P[s.i].kind;
  if(s.k){
   // Thorn Surge is faster but follows a narrower line. Both waves
   // can be aimed high at a flying target when the windup begins.
   const reach=kind===3?(s.crest?2.2:2.85):(s.crest?2.4:3.3);
   if(dist(q,s)<reach&&q.y<(s.crest?7.35:3.25)){
    hit(s.i,kind===3?(s.crest?23:28):(s.crest?24:30),kind===3?14:27,true,s.a);
    return false
   }
  }else if(Math.hypot(s.x-q.x,s.z-q.z,s.y-q.y-1.8)<1.52){
   hit(s.i,[12,10,9,12][kind],[3,8,2,0][kind],true,s.a);return false
  }
  return true
 });
}

function step(g,inputs){
 if(g.winner!==null)return;
 g.t++;
 if(g.rest){
  if(!--g.rest){
   const next=duel(g.players.map(p=>p.kind),g.best,g.seed+g.number,g.arena);
   for(const key of ['players','zones','shots','pillars','events'])g[key]=next[key];
   g.number++;g.start=g.t;g.clash=false;g.left=roundTicks;g.timedOut=false
  }
  return
 }
 g.left=Math.max(0,roundTicks-(g.t-(g.start||0)));
 const P=g.players,D=[0,0],K=[0,0],Z=[0,0];
 const hidden=p=>p.dive&&!p.exposed;
 function event(i,k,x=P[i].x,z=P[i].z){
  const e={i,k,x,z,id:++g.serial,t:g.t};
  g.events.push(e);if(g.events.length>18)g.events.shift();
  return e
 }
 function zone(type,x,z,r,life,owner){
  if(g.zones.length>=24)g.zones.splice(2,1);
  g.zones.push({type,x,z,r,life,owner})
 }
 function hit(i,d,push=0,credit=true,direction=P[i].aim??P[i].angle){
  const q=P[1-i];if(q.inv||hidden(q)){if(q.inv&&!hidden(q)&&!q.saved){q.saved=true;g.stats[1-i].dodges++;event(1-i,9)}return}
  if(credit)g.stats[i].hits++;D[1-i]+=d;K[1-i]+=Math.sin(direction)*push;Z[1-i]+=Math.cos(direction)*push
 }
 for(let i=0;i<2;i++){
  const p=P[i],u=inputs[i],k=u.key,n=Math.hypot(u.x,u.z),x=u.x/Math.max(1,n),z=u.z/Math.max(1,n);
  p.cd=p.cd.map(t=>Math.max(0,t-1));
  for(const name of ['lock','inv','dive','hit','attack','cast','jet'])if(p[name])p[name]--;
  if(!p.inv)p.stamina=Math.min(100,p.stamina+.54);
  p.chain??=[];
  // Initialize pre-upgrade rooms without changing any other cooldown.
  p.beamHeat??=0;p.beamCool??=0;p.beamRelease??=false;
  if(!u.held&&k!==0){
    p.jet=0;p.channel=false;
    // Transport timeouts may stop a jet but never count as a finger lift.
    if(u.held===false&&!u.beamStale)p.beamRelease=false
  }
  if(p.beamCool&&!--p.beamCool)p.beamHeat=0;
  if(p.beamHeat===beamLimit&&!p.jet){p.channel=false;p.pulse=false}
  // A partial burst cools after 66 unused ticks. An exhausted one cannot
  // shorten its recovery by tapping, switching moves or dodging.
  if(p.beamHeat<beamLimit&&!p.jet&&!p.channel&&p.beamCool>beamRecovery)
   p.beamCool=beamRecovery;
  if(p.dive<=1)p.exposed=false;
  if(!p.jet)p.energy=Math.min(100,p.energy+.47);
  const water=lake(g,p);
  if(p.kind>=2){
   p.flight=false;p.dive=0;p.exposed=false;p.shallows=!!water;
   if(p.stride)p.stride--
  }
  // Expire the dive before accepting fresh input. The same lockout applies
  // to manual and automatic resurfacing.
  if(p.dive===1){p.dive=0;p.cd[3]=mobilityCooldown(p);event(i,10)}
  if(k===3&&!p.cd[3]){
   if(!p.kind){p.flight=!p.flight;p.cd[3]=mobilityCooldown(p);event(i,3)}
   else if(p.kind>=2){
    // Blink crosses three short collision-checked segments. Vine Stride
    // boosts ordinary steering. Neither grants dodge invulnerability.
    if(p.energy>=mobilityCost(p)&&!p.dash&&!p.wind){
     p.energy-=mobilityCost(p);p.cd[3]=mobilityCooldown(p);p.stride=p.kind===2?3:30;
     if(p.kind===2){
      p.blinkX=n>.1?x/Math.hypot(x,z):Math.sin(p.angle);
      p.blinkZ=n>.1?z/Math.hypot(x,z):Math.cos(p.angle)
     }
     event(i,3)
    }
   }
   else if(p.dive){p.exposed=false;p.dive=0;p.cd[3]=mobilityCooldown(p);event(i,10)}
   else if(water&&p.energy>=15){p.energy-=15;p.dive=75;p.exposed=p.channel=false;p.cd[3]=mobilityCooldown(p);p.chain.length=p.cut=p.jet=p.wind=0;event(i,3)}
  }
  // Preserve the dodge vector at the press, including during recovery and
  // packet retries. Normalize here so direction cannot change dash speed.
  if(k===7&&p.cd[7]<=4&&!(p.buffer>=g.t)){
   const useSnapshot=Number.isFinite(u.dx)&&Number.isFinite(u.dz);
   const dx=useSnapshot?clip(u.dx):u.x,dz=useSnapshot?clip(u.dz):u.z;
   const len=Math.hypot(dx,dz),s=p.x*Math.cos(p.angle)-p.z*Math.sin(p.angle)>0?-1:1;
   p.evadeX=len>.1?dx/len:s*Math.cos(p.angle);
   p.evadeZ=len>.1?dz/len:-s*Math.sin(p.angle);
   p.buffer=g.t+4
  }
  if(p.buffer>=g.t&&!p.cd[7]&&p.stamina>=24){
   if(p.kind===2)p.stride=0;
   p.dx=p.evadeX;p.dz=p.evadeZ;
   p.stamina-=24;p.inv=7;p.dash=6;p.saved=p.channel=false;p.cd[7]=10;
   p.chain.length=p.cut=p.wind=p.jet=p.lock=p.buffer=0;event(i,7)
  }
  if(p.flight)p.height=Math.max(1.6,Math.min(7,p.height+clip(u.lift)*.15));
  // Vulkar keeps his head and folded wing tips above water. Resolve
  // contact on the simulation clock, including knockback and air landings.
  const floating=!p.kind&&!p.flight&&!!water,wasWet=p.afloat||p.swim;
  const air=p.y>.11;
  p.swim=!!(water&&p.kind===1);
  const floor=p.dive?-1.6:p.swim?-.55:floating?-1.02:p.shallows?-.23:0;
  if(!p.kind&&!p.flight&&air&&water){
   // A descending dragon gains momentum then brakes with the wings.
   p.sink=Math.min(.72,(p.sink||.13)+.065);
   p.y=Math.max(-.53,p.y-p.sink)
  }else{
   p.sink=0;
   p.y+=((p.flight?p.height:floor)-p.y)*.22
  }
  p.afloat=!!(floating&&p.y<=.11);
  if(!wasWet&&(p.afloat||p.swim)||air&&!p.flight&&p.y<=.11){
   p.touch=g.t;p.splash=p.afloat||p.swim?air?2:1:0
  }else if(wasWet&&!p.afloat&&!p.swim){
   p.touch=g.t;p.splash=3
  }
  const speed=moveSpeed(p);
  p.vx+=(x*speed-p.vx)*.36;p.vz+=(z*speed-p.vz)*.36;
  if(p.kind===2&&p.stride){p.vx=24*p.blinkX;p.vz=24*p.blinkZ}
  if(p.dash){p.vx=p.dx*(12+3*p.dash);p.vz=p.dz*(12+3*p.dash);p.dash--}
  p.x+=p.vx/30;p.z+=p.vz/30;
  if(p.dive&&water){
   const d=dist(p,water),r=water.r-.86;
   if(d>r){
    const nx=(water.x-p.x)/d,nz=(water.z-p.z)/d;
    p.x=water.x-nx*r;p.z=water.z-nz*r;slide(p,nx,nz)
   }
  }
  else if(p.dive){p.dive=0;p.exposed=false}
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
  if(m===.5){
   b.x-=x*(r-d)*m;b.z-=z*(r-d)*m;
   // Inelastic contact between equal masses. Keep the common translation
   // and both tangential components, without jitter or a double bounce.
   const closing=Math.min(0,(a.vx-b.vx)*x+(a.vz-b.vz)*z)*.5;
   a.vx-=x*closing;a.vz-=z*closing;b.vx+=x*closing;b.vz+=z*closing
  }
 }
 const contact=!P.some(p=>p.dive)&&Math.abs(P[0].y-P[1].y)<2.6;
 for(let j=0;j<6;j++){
  if(contact)separate(P[0],P[1],bodyGap,.5);
  for(const p of P){
   if(p.y<1.6&&!p.dive)for(const [x,z] of g.pillars)separate(p,{x,z},1.82,1);
   let r=Math.hypot(p.x,p.z);if(r>15){slide(p,-p.x/r,-p.z/r);p.x*=15/r;p.z*=15/r}
  }
 }
 // A wall and pillar can oppose the normal on landing or surfacing.
 // Try the smallest lateral turn around either body to clear both constraints.
 if(contact&&dist(...P)<bodyGap-.005){
  escape:for(let j=1;j<=60;j++)for(const side of [-1,1])for(let i=0;i<2;i++){
   const p=P[i],q=P[1-i],a=Math.atan2(p.z-q.z,p.x-q.x)+side*j*Math.PI/60;
   const nx=Math.cos(a),nz=Math.sin(a),x=q.x+bodyGap*nx,z=q.z+bodyGap*nz;
   if(Math.hypot(x,z)>15||p.y<1.6&&g.pillars.some(([u,v])=>Math.hypot(u-x,v-z)<1.82))continue;
   p.x=x;p.z=z;slide(p,nx,nz);slide(q,-nx,-nz);break escape
  }
 }
 // Decide both attacks before checking aim or contact. A submerged fighter
 // who fires on a cut's contact tick is vulnerable regardless of seat order.
 const strikes=inputs.map((u,i)=>{
  const p=P[i];
  // Register taps *before* the release branch. Do not replace a queued
  // attack with a later one. A dodge, dive or interrupt clears the chain.
  if([1,2,5].includes(u.key)&&!p.cd[u.key]&&p.energy>=costs[u.key]&&
      p.chain.length<3&&!p.chain.includes(u.key))p.chain.push(u.key);
  if(p.dash||p.wind||p.lock)return -1;
  // A sustained input is only active while held. Never replay a released
  // beam from the discrete action queue. Revalidate each tap on execution.
  while(p.chain.length&&(p.cd[p.chain[0]]||p.energy<costs[p.chain[0]]))p.chain.shift();
  const k=p.chain.length?p.chain.shift():u.held||u.key===0?0:-1;
  if(k<0||p.cd[k]||p.energy<costs[k])return -1;
  if(k===0&&(p.beamRelease||p.beamHeat>=beamLimit))return -1;
  if(p.dive){
   // Shooting from depth immediately removes immunity and forces a surface
   // within 0.6 s. This remains a real underwater attack during that time.
   p.exposed=true;p.dive=Math.min(19,p.dive)
  }
  return k
 });
 for(let i=0;i<2;i++){
  const p=P[i],q=P[1-i],u=inputs[i],d=dist(p,q);
  const pool=lake(g,p);
  const wetBefore=p.swim||p.afloat;
  p.swim=!!(p.kind===1&&pool);
  if(p.kind>=2)p.shallows=!!pool;
  p.afloat=!!(!p.kind&&!p.flight&&p.y<=.11&&pool);
  if(wetBefore!==(p.swim||p.afloat)){
    p.touch=g.t;p.splash=wetBefore?3:1
  }
  if(!hidden(q)&&!g.zones.some(a=>a.type==='steam'&&dist(a,q)<a.r))p.angle=Math.atan2(q.x-p.x,q.z-p.z);
  p.aim=p.angle+clip(u.aim)*Math.PI;
  if(p.cut&&!--p.cut){event(i,2);if(d<cutReach&&Math.abs(p.y-q.y)<3.6&&coverDistance(g,p,q)>d&&Math.cos(p.dir-Math.atan2(q.x-p.x,q.z-p.z))>.39)hit(i,[20,18,17,21][p.kind],[19,19,10,22][p.kind],true,p.dir)}
  if(p.wind&&!--p.wind){
   event(i,5,p.tx,p.tz);p.cast=18;p.lock=6;
   if(waveUser(p.kind))g.shots.push({id:++g.serial,k:1,i,x:p.x,z:p.z,y:1,a:p.dir,life:p.kind===3?41:49,crest:!!p.crest});
   else if(p.kind===2)zone('storm',p.tx,p.tz,4.4,50,i);
   else zone('lava',p.tx,p.tz,3.7,61,i);
   continue
  }
  const k=strikes[i];
  if(k<0)continue;
  p.energy-=costs[k];p.cd[k]=timers[k];p.lock=[1,4,7,0,0,0][k];p.attack=9;p.jet=0;
  // One held attack is a single accuracy attempt, independently of its
  // damage pulse count. A missed first pulse can still be tracked onto target.
  if(k!==0||!p.channel){g.stats[i].uses++;p.channelHit=false}
  p.channel=k===0;
  if(k===5){
   // Lock the wave profile at windup so landing or climbing later does
   // not silently change its target area. The tall wave is narrower.
   p.crest=waveUser(p.kind)&&q.y>=2.8;
   p.wind=windTicks(p.kind);p.dir=p.aim;p.tx=p.x+Math.sin(p.aim)*Math.min(17,d);p.tz=p.z+Math.cos(p.aim)*Math.min(17,d);g.stats[i].heavy++;event(i,11,p.tx,p.tz)
  }else if(k===1){
   event(i,1);g.shots.push({id:++g.serial,k:0,i,x:p.x,z:p.z,y:p.y+2.4,a:p.aim,life:32})
  }else if(k===2){event(i,12);p.cut=3;p.dir=p.aim;p.vx+=Math.sin(p.aim)*10;p.vz+=Math.cos(p.aim)*10}
  else{
    p.jet=timers[0];p.pulse=true;event(i,0);
    p.beamCool=timers[0]+beamRecovery;
    if(++p.beamHeat===beamLimit){
      p.cd[0]=p.beamCool;
      p.beamRelease=true
    }
  }
 }
 const on=P.map((p,i)=>{
  // At low energy keep the channel open while the next pulse charges.
  // Expire this one-tick tail before energy regen. Only paid pulses hit,
  // and a recharging stream cannot block a powered stream.
  p.lowPower=!!(!p.jet&&p.channel&&inputs[i].held);
  if(p.lowPower){p.jet=1;p.pulse=false}
  if(!p.jet){delete p.jetRange;return false}
  const q=P[1-i],d=dist(p,q);
  const range=Math.min(beamReach(p.kind),d),end={x:p.x+Math.sin(p.aim)*range,z:p.z+Math.cos(p.aim)*range,y:q.y};
  p.jetRange=Math.min(range,coverDistance(g,p,end));
  const dx=q.x-p.x,dz=q.z-p.z,ax=Math.sin(p.aim),az=Math.cos(p.aim);
  // Fixed world-space width avoids a cone that grows to 3.7 units at max
  // range. A glancing ray cannot hit through cover protecting the target.
  return p.jetRange>=d&&dx*ax+dz*az>=0&&Math.abs(dx*az-dz*ax)<(p.kind===2?1.05:p.kind===3?1.6:1.35)&&
    !Number.isFinite(coverDistance(g,p,q))
 });
 g.clash=!!(on[0]&&on[1]&&P[0].kind!==P[1].kind&&P[0].lowPower===P[1].lowPower);
 function steam(x,z){if(!g.zones.some(a=>a.type==='steam'&&dist(a,{x,z})<2))zone('steam',x,z,2.15,34)}
 if(g.clash)steam((P[0].x+P[1].x)/2,(P[0].z+P[1].z)/2);
 for(let i=0;i<2;i++){
  let p=P[i],q=P[1-i];
  if(p.jet&&p.pulse&&on[i]&&!g.clash){
    const wet=lake(g,q)&&q.y<1;
    // Vine Lash pulls toward melee range. Arc Beam rewards precise
    // tracking at distance without granting a permanent stun.
    hit(i,p.kind?4:wet?3:4,p.kind===3?-4:p.kind===1?6:0,!p.channelHit);
    if(!hidden(q)&&!q.inv)p.channelHit=true;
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
 advanceShots(g,zone,steam,hit);
 for(const a of g.zones)if(a.type==='storm'){
  // A vertical, telegraphed strike also reaches high fliers. Secondary
  // pulses at 0.5 and 1.0 s reward leaving the marked area promptly.
  const q=P[1-a.owner];
  if(dist(q,a)<a.r){
   if(a.life===50)hit(a.owner,23,6,true,dist(q,a)>.15?Math.atan2(q.x-a.x,q.z-a.z):P[a.owner].dir);
   else if(a.life===35||a.life===20)hit(a.owner,3,0,false)
  }
 }
 for(const a of g.zones.slice())if(a.type==='lava'){
  if(g.zones.some(b=>['water','lake'].includes(b.type)&&dist(a,b)<b.r)){a.type='stone';steam(a.x,a.z);event(a.owner,13,a.x,a.z);continue}
  let q=P[1-a.owner];if(dist(q,a)<a.r&&q.y<4.4){if(a.life===61)hit(a.owner,28,23,true,dist(q,a)>.15?Math.atan2(q.x-a.x,q.z-a.z):P[a.owner].dir);else if((61-a.life)%15===0)hit(a.owner,2,0,false)}
  g.pillars=g.pillars.filter(([x,z])=>dist(a,{x,z})>a.r)
 }
 g.zones=g.zones.filter(a=>a.type==='lake'||--a.life>0);
 for(let i=0;i<2;i++)if(D[i]){
  const p=P[i];g.stats[1-i].damage+=Math.min(p.hp,D[i]);p.hp=Math.max(0,p.hp-D[i]);p.hit=6;
  const interrupted=D[i]>=15&&p.wind>3&&p.hp>0;
  if(D[i]>=15){
   p.chain.length=p.cut=p.jet=0;p.channel=p.lowPower=false;
   // A heavy is committed in the last 100 ms. No invulnerability:
   // damage and displacement still apply. Earlier hits cancel as usual.
   if(!p.hp||p.wind>3)p.wind=0
  }
  // Combine impacts as vectors on the server. The target may be looking
  // elsewhere by the time a projectile arrives.
  p.vx+=K[i];p.vz+=Z[i];const impact=event(i,8);
  if(interrupted)impact.interrupted=true
 }
 // Resolve both players' damage before the clock verdict. A KO on the
 // last tick wins outright. Equal remaining health records a drawn round.
 const ko=P.some(p=>!p.hp);
 if(ko||!g.left){
  g.timedOut=!ko;
  const w=P[0].hp===P[1].hp?2:P[0].hp>P[1].hp?0:1;g.history.push(w);g.lastWin=w;if(w<2)g.score[w]++;
  if(g.best&&g.number<3&&Math.max(...g.score)<2)g.rest=54;
  else g.winner=g.score[0]===g.score[1]?2:g.score[0]>g.score[1]?0:1
 }
}

// Single-player decisions only. The bot produces the same inputs as a human
// and cannot bypass attack timing, resources, cover or collision checks.
function botInput(g,level,brain,random=Math.random){
 const [p,b]=g.players,t=g.t,d=dist(p,b),a=b.angle;
 const ai={x:0,z:0,key:-1,held:false};
 if(g.rest){brain.volley=null;brain.next=t+28;brain.breakUntil=brain.pressure=brain.held=brain.react=brain.dive=brain.flank=brain.strafe=brain.cross=0;return ai}
 const forward=Math.sin(a),along=Math.cos(a);
 function move(toward,side=0){ai.x=forward*toward+along*side;ai.z=along*toward-forward*side}
 function sidestep(){return b.x*along-b.z*forward>0?-1:1}
 const wet=lake(g,b),blocked=Number.isFinite(coverDistance(g,b,p));
 const hidden=p.dive&&!p.exposed;
 // Estimate lateral velocity over several visible frames. A turn, a dive
 // or a dodge breaks the estimate. Never read future movement or inputs.
 const obscured=hidden||g.zones.some(z=>z.type==='steam'&&dist(z,p)<z.r);
 // Easy normally waits seven ticks to react. Learn only an unmistakable
 // repeated volley from one location, using already visible cast events.
 // Changing attacks, losing sight, moving or pausing resets the read.
 if(!level){
   let v=brain.volley;
   if(obscured||blocked||v&&(dist(p,v)>1.25||t-v.t>25))v=null;
   if(!obscured&&!blocked)for(const e of g.events){
     if(e.i!==0||e.t!==t)continue;
     if(e.k===1)v={t,x:p.x,z:p.z,count:(v?.count||0)+1};
     else if([0,3,7,11,12].includes(e.k))v=null
   }
   brain.volley=v
 }
 const repeated=!level&&brain.volley?.count>=3;
 const cross=clip(p.vx*along-p.vz*forward,10);
 brain.cross=obscured||p.dash?0:.75*(brain.cross||0)+.25*cross;
 const orbit=level>0&&Math.abs(brain.cross)>4.5;
 const punish=level===2&&(p.cast||p.lock>2||p.cd[7]>0&&!p.inv);
 function lead(k){
  if(!level||obscured||blocked||d<2||Math.abs(brain.cross)<1.25)return 0;
  const travel=k===1?d/(30*shotSpeed({k:0},b.kind)):k===5?windTicks(b.kind)/30+(waveUser(b.kind)?d/(30*shotSpeed({k:1},b.kind)):0):.10;
  const radians=clip(brain.cross*travel/d,k===5?.95:.30);
  return radians*(level===2?.93:.54)/Math.PI
 }
 const hazard=g.zones.find(z=>z.owner===0&&dist(b,z)<z.r&&(z.type==='lava'&&b.y<4.4||z.type==='storm'&&z.life>=20));
 const shot=g.shots.find(s=>{
  if(s.i!==0||s.k&&b.y>=(s.crest?7.35:3.25))return false;
  const x=b.x-s.x,z=b.z-s.z,dx=Math.sin(s.a),dz=Math.cos(s.a),v=x*dx+z*dz;
  return v>0&&v<(s.k?7.4:10)&&Math.abs(x*dz-z*dx)<(s.k?3.65:2)
 });
 const heavy=p.wind>0&&p.wind<=10&&!waveUser(p.kind)&&Math.hypot(b.x-p.tx,b.z-p.tz)<4.5&&(p.kind===2||!wet);
 const danger=hazard||heavy||shot||p.jet&&d<13&&!blocked||p.cut&&d<cutReach+.5;
 // One reaction check per danger window, rather than rerolling every frame.
 if(!danger)brain.react=0;
 else if(!brain.react)brain.react=t+[7,4,2][level];
 if(b.dive){
  move(d>6?1:-.4,.35);
  if(!b.exposed&&b.dive<59&&!hidden&&!hazard&&!blocked&&level>0&&!b.cd[1]&&b.energy>=costs[1]){
   ai.key=1;ai.aim=lead(1);brain.next=t+10
  }else if(!b.exposed&&b.dive<49&&!b.cd[3]&&!hazard){ai.key=3;brain.next=t+3}
  return ai
 }
 const ready=k=>!b.cd[k]&&b.energy>=costs[k]&&(k!==0||!b.beamRelease);
 const close=Math.abs(p.y-b.y)<3.4&&ready(2);
 // Recognize a pursuing opponent from visible closing velocity and
 // contact at melee range. Keep a short memory when contact stops motion.
 const closing=-(p.vx*forward+p.vz*along);
 if(hidden)brain.pressure=0;
 else if(level&&!obscured&&!blocked&&d<11&&Math.abs(p.y-b.y)<3.55&&
         (closing>3.5||d<6.2&&(p.jet||p.cut||p.attack))){
   if(!(t<brain.pressure))brain.next=Math.min(brain.next,t+(level===2?3:7));
   brain.pressure=t+37
 }
 const pressured=!obscured&&!blocked&&t<brain.pressure;
 const rush=(g.seed+g.number+(brain.turn||0))%3!==0&&close&&b.energy>14&&!b.wind&&!hidden&&!blocked&&brain.next-t<15;
 const retreat=b.energy<15||b.hp<28&&d<6&&!close;
 const range=rush?5.05:p.flight?9:7.4;
 move(retreat?-1:d>range?.92:d<range-.65?-.6:0,Math.sin(t*.054+g.number)*.48);
 // Hold lateral momentum against a high flier. At this distance a grounded
 // melee rush cannot connect and a stationary target invites repeated Ember.
 if(level&&p.y-b.y>3.55&&!retreat){
  if(!brain.strafe||t>=brain.strafe){brain.strafe=t+33;brain.way=sidestep()}
  move(d>11?.56:d<7?-.5:0,brain.way*.87)
 }
 // Against a circling opponent, cut the corner, then counter the
 // next exposed attack. Stay mobile instead of chasing along the same arc.
 if(orbit&&!retreat&&p.y-b.y<=3.55&&!b.wind)
  move(d>8?.82:d<5?-.35:.13,Math.sign(brain.cross)*.73);
 if(hidden){move(0,.68);return ai}
 const seek=b.kind===1&&!wet&&b.hp<50&&!b.cd[3]&&t>=(brain.dive||0)&&!rush;
 if(seek){
  const target=g.zones.filter(z=>z.type==='lake').sort((u,v)=>dist(u,b)-dist(v,b))[0];
  if(target){ai.x=clip(target.x-b.x);ai.z=clip(target.z-b.z)}
 }
 if(blocked){
  if(!brain.flank||t>=brain.flank){brain.side=sidestep();brain.flank=t+15}
  move(.15,brain.side)
 }
 if(hazard){ai.x=clip(b.x-hazard.x);ai.z=clip(b.z-hazard.z)}
 if(pressured&&!hazard&&!retreat){
   // Retreat along a diagonal while the claw strike is unavailable.
   // At the edge turn tangentially instead of walking into the wall.
   if((!close||!b.cd[1]&&!p.cd[2])&&d<8.1)move(Math.hypot(b.x,b.z)>12?.05:-.86,.65*sidestep());
   if(!b.wind&&!b.lock&&close&&d<cutReach-.35)
     brain.next=Math.min(brain.next,t+(level===2?0:2))
 }
 // When a foe with a ready slash charges, sidestep before the
 // three-tick contact window and regain room to fire a counter.
 if(pressured&&!p.cd[2]&&closing>3.5&&d<7.5&&d>6&&
     !b.wind&&!b.dash&&!b.cd[7]&&b.stamina>=34&&t>=(brain.breakUntil||0)){
   brain.breakUntil=t+28;
   if(random()<(level===2?.79:.56)){
     move(-.57,sidestep());ai.key=7;brain.held=0;brain.next=t+(level===2?6:9);return ai
   }
 }
 if(pressured&&p.cut&&!b.wind&&!b.dash&&!b.cd[7]&&b.stamina>=24&&d<6.5&&
    p.cut===(level===2?2:1)&&random()<(level===2?.82:.58)){
    move(0,sidestep());ai.key=7;brain.held=0;brain.next=t+(level===2?6:9);return ai
 }
 if(repeated&&!hazard&&!b.wind&&!b.dash){
   // Strafe the predictable firing lane. Save the dodge for an actual
   // incoming shot and close with a short counter instead of a blind rush.
   const side=sidestep();
   move(d>11?.48:d<7?-.42:0,.92*side);
   if(shot&&!b.cd[7]&&b.stamina>=24&&t-brain.volley.t===2){
     move(.16,side);ai.key=7;brain.held=0;
     brain.next=Math.min(brain.next,t+8);return ai
   }
 }
 if(b.dash)return ai;
 if(danger&&brain.react<=t){
  brain.react=t+18;
  if(!b.wind&&b.stamina>=24&&!b.cd[7]&&random()<[.32,.64,.86][level]){
   ai.key=7;
   if(!hazard)move(p.jet&&d>7?.5:0,sidestep());
   brain.next=Math.min(brain.next,t+9);brain.held=0;return ai
  }
 }
 if(b.beamRelease&&b.jet<=1)brain.held=0;
 ai.held=t<brain.held&&!blocked&&d<=beamReach(b.kind)&&!b.wind&&(!b.beamRelease||b.jet>1);
 if(b.wind||b.lock||t<brain.next&&!(punish&&brain.next-t<=7))return ai;
 // Do not spend a heavy on an airborne, submerged or lake-protected target.
 const heavyClear=ready(5)&&d<=(waveUser(b.kind)?18:16)&&b.energy>=32&&
  (b.kind||p.y<4.4&&!g.zones.some(z=>['water','lake'].includes(z.type)&&dist(z,p)<z.r));
 if(b.kind===1&&wet&&b.hp<55&&b.energy>=24&&!b.cd[3]&&t>=(brain.dive||0)&&danger){
  ai.key=3;brain.dive=t+165
 }else if(!b.kind&&!b.cd[3]&&(!b.flight&&(hazard||blocked||random()<.12)||b.flight&&d<6&&!hazard))ai.key=3;
 else if(b.kind>=2&&!b.cd[3]&&!b.dash&&b.energy>=mobilityCost(b)+14&&
    (retreat||hazard||!blocked&&rush&&d>6.6&&d<16||b.kind===3&&blocked)){
   if(retreat)move(-.84,.45*sidestep());
   else if(!blocked&&!hazard)move(.95,0);
   ai.key=3
 }
 else if(!blocked&&close&&d<cutReach-.3)ai.key=2;
 else if(pressured&&ready(1))ai.key=1;
 else if(pressured&&ready(0)&&d<12)ai.key=0;
 else if(heavyClear&&!p.inv&&(!level||d>9||p.cd[2]>17||!p.attack&&!pressured))ai.key=5;
 else if(!blocked&&punish&&ready(1))ai.key=1;
 else if(!blocked){
  if(ready(1)&&(d>12||p.wind||random()<.5))ai.key=1;
  else if(ready(0)&&d<=beamReach(b.kind))ai.key=0;
  else if(ready(1))ai.key=1
 }
 if(ai.key<0){brain.next=t+3;return ai}
 if(ai.key!==3)brain.turn=(brain.turn||0)+1;
 if([1,2,5].includes(ai.key))ai.aim=lead(ai.key);
 if(ai.key===0){brain.held=t+13+level*3;ai.held=true}
 else{brain.held=0;ai.held=false}
 const delay=ai.key===3?10:repeated?15:pressured?(level===2?7:9):[46,30,19][level];
 brain.next=t+delay+Math.floor(random()*9);
 return ai
}
