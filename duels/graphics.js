    const $ = (id) => document.getElementById(id),
      V = (...a) => new T.Vector3(...a),
      pi = Math.PI,
      tau = 2 * pi;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
    // The arena root is identity. Posed fighters supply their own matrix
    // trees once per frame, shared by the shadow, batch and raster passes.
    scene.matrixAutoUpdate=false;
    let renderer;
try{ renderer=new T.WebGLRenderer({antialias:false,powerPreference:"high-performance"})}
catch{const c=document.createElement("canvas");renderer=softwareRenderer(c,c.getContext("2d",{alpha:false,willReadFrequently:true}))}
    document.body.prepend(renderer.domElement);
    function size(ratio) {
      camera.aspect=innerWidth/innerHeight;
      camera.updateProjectionMatrix();
      if(renderer.isWebGLRenderer){
        // Resizing with setPixelRatio then setSize reallocates twice.
        renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio);
      }else{
        renderer.setPixelRatio(ratio);
        renderer.setSize(innerWidth,innerHeight)
      }
    }
    // Lazily created fighters may be selected while the CPU canvas is active.
    // Choose their texture format from the real GL context once.
    const coverageFormat=renderer?.capabilities?.isWebGL2?T.RedFormat:T.LuminanceFormat;
    scene.fog = new T.FogExp2(0x79527b, 0.028);
    function group(parent, x = 0, y = 0, z = 0) {
      let g = new T.Group();
      parent.add(g);
      g.position.set(x, y, z);
      return g;
    }
    function mat(color, emissive = 0) {
      return new T.MeshStandardMaterial({
        color,
        emissive,
        roughness: 0.56,
        metalness: 0.18,
        flatShading: false,
        side: T.DoubleSide,
      });
    }
    const light = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide });
    function obj(g, geo, m, x = 0, y = 0, z = 0) {
      let o = new T.Mesh(geo, m);
      g.add(o);
      o.position.set(x, y, z);
      return o;
    }
    const orb = new T.IcosahedronGeometry(1, 1),
      rock = new T.DodecahedronGeometry(1),
      spike = new T.ConeGeometry(1, 1, 6),
      box = new T.BoxGeometry();
    function ell(g, m, x, y, z, a, b, c, geo = orb) {
      let o = obj(g, geo, m, x, y, z);
      o.scale.set(a, b, c);
      return o;
    }
    function horn(g, m, a, b, r) {
      let d = b.clone().sub(a),
        o = ell(g, m, ...a.clone().lerp(b, 0.5).toArray(), r, d.length(), r, spike);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      return o;
    }
    let seed = 520;
    function rnd() {
      return (seed = (seed * 16807) % 2147483647) / 2147483647;
    }
    const hemi = new T.HemisphereLight(0xffeee4, 0x9c7ca3, 1.9);
    scene.add(hemi);
    function sun(c, x, y, z, k) {
      let l = new T.DirectionalLight(c, k);
      l.position.set(x, y, z);
      scene.add(l);
    }
    sun(0xffe0cd, 2, 3, 7, 1.25);
    sun(0xffc29b, -6, 9, 4, 2.1);
    sun(0x94dfff, 5, 4, -4, 3);
    // Ground and sky originally output display-coded RGB directly. Decode
    // them only into the optional linear scene target; direct rendering
    // keeps the original appearance without running the transfer.
    const cinematicLinear={value:0};
    const decodeDisplay=`
      uniform float cinematicLinear;
      vec3 cinematicColor(vec3 col){
       if(cinematicLinear<.5)return col;
       return mix(col/12.92,pow(max(vec3(0.0),(col+.055)/1.055),vec3(2.4)),step(vec3(.04045),col));
      }
    `;
    const sky = obj(scene,new T.SphereGeometry(119,24,12),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{cinematicLinear,classic:{value:0}},
      vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`${decodeDisplay}
uniform float classic;varying vec3 v;void main(){
       vec3 d=normalize(v);
       vec3 col=mix(vec3(.97,.96,.77),vec3(.21,.67,.96),smoothstep(-.14,.28,d.y));
       if(classic>.5)col=mix(vec3(1.,.52,.32),vec3(.15,.096,.36),smoothstep(-.07,.44,d.y));
       col+=vec3(.98,.76,.39)*pow(max(0.,dot(d,normalize(vec3(-.45,.23,-.9)))),32.);
       gl_FragColor=vec4(cinematicColor(col),1.);
      }`
    }));
    const basalt=mat(0x607470),gold=light(0xffcf84),ice=light(0x66eeff),hot=light(0xff6626),dark=mat(0x101326);
    const sentinels=[],basin={value:V(0,0,-1)},secondLake={value:V(0,0,-1)};
    function ring(g,r,w,m,y){
      const o=obj(g,new T.RingGeometry(r-w,r,64),m,0,y,0);o.rotation.x=-pi/2;return o
    }
    // Paint in world coordinates once. Both rendering paths sample this
    // same atlas, so shorelines and the playable meadow end in the same place.
    const meadow=(()=>{
      const map=document.createElement('canvas'),N=1024,span=64;
      map.width=map.height=N;
      const c=map.getContext('2d',{willReadFrequently:true});
      c.setTransform(N/span,0,0,N/span,N/2,N/2);
      function oval(x,z,w,d,f,a=0){
        c.fillStyle=f;c.beginPath();c.ellipse(x,z,w,d,a,0,tau);c.fill()
      }
      function blob(x,z,w,d,q,f){
        c.fillStyle=f;c.beginPath();
        for(let j=0;j<=80;j++){
          const a=tau*j/80,r=1+.029*Math.sin(5*a+q)+.04*Math.cos(3*a-q)+.022*Math.cos(9*a+q)+.01*Math.sin(16*a);
          c.lineTo(x+Math.cos(a)*r*w,z+Math.sin(a)*r*d)
        }
        c.closePath();c.fill()
      }
      const base=c.createRadialGradient(-2,-3,1,0,0,29);
      ['#eee199','#afc96b','#74b658','#4a945a','#28654d','#20494d','#163c4a'].forEach((t,j)=>base.addColorStop(j/6,t));
      c.fillStyle=base;c.fillRect(-32,-32,64,64);
      for(let j=0;j<450;j++){
        const x=rnd()*52-26,z=rnd()*52-26,w=.6+3*rnd();
        blob(x,z,w,w*(.43+.53*rnd()),j,j%2?'#f1eb7624':'#175d5220')
      }
      // A lightly worn path weaving through the clearing.
      c.lineCap='round';
      const trail=new Path2D('M -17 6 C -12 3 -8 -3 -4 -1 S 5 3 11 -2 Q 13 -4 17 -7');
      for(const [width,colour] of [[4.8,'#dddc8644'],[3.5,'#eed58055'],[2.4,'#e6bb6b77'],[1.8,'#ffe2a476']]){
        c.lineWidth=width;c.strokeStyle=colour;c.stroke(trail)
      }
      for(let j=0;j<32;j++){
        const a=tau*j/32,d=3.8+2*rnd();
        blob(d*Math.cos(a),.63*d*Math.sin(a),1+rnd()*2,.7+2.1*rnd(),j,'#cdab6a61')
      }
      blob(.5,0,6.45,3.89,.7,'#e0b676');
      blob(-.3,.3,5.43,3.32,2.17,'#ebc982');
      for(let j=0;j<124;j++){
        const a=tau*rnd(),r=rnd()*6.34;
        oval(r*Math.cos(a),.6*r*Math.sin(a),.17+rnd()*.91,.06+rnd()*.42,j%4?'#fde1995e':'#b67f512b',-.32)
      }
      for(let j=0;j<4100;j++){
        const x=rnd()*39-19.5,z=rnd()*39-19.5;
        oval(x,z,.045+.35*rnd(),.018+.1*rnd(),j%3?'#2b49331b':'#fff39649',rnd()*1.3-.7)
      }
      // Mottled canopy shadows, longer toward the forest floor.
      for(let j=0;j<330;j++){
        const a=j*2.4,d=12+9*rnd(),x=d*Math.cos(a),z=d*Math.sin(a);
        oval(x,z,1+rnd()*.97,.41+rnd()*.8,'#092e3e25',-.52)
      }
      for(let j=0;j<1680;j++){
        const a=j*2.4,d=j<680?15.14+rnd()*1.82:5.27+rnd()*13,x=d*Math.cos(a),z=d*Math.sin(a);
        if(Math.hypot(x,z*1.9)<6.5)continue;
        const size=.086+rnd()*.19;
        for(let k=-1;k<=1;k++)oval(x+k*size*.41,z,size*.24,size,k===1?'#a8ce5bc6':k?'#548044ac':'#d8e96ba5',k*.66)
        if(j%7===0){
          const f=['#fff8e7','#ffd452','#fda68a','#f1b9ff','#ffce66'][j%5];
          for(let k=0;k<4;k++)oval(x+rnd()*.6,z+rnd()*.6,.04+rnd()*.071,.08,f)
        }
      }
      // Glacier-fed lagoons. The stream is shallow, and turquoise shades
      // transition to deeper blue inside the circular swim threshold.
      for(const side of [-1,1]){
        const x=5*side,z=7.55*side;
        c.save();c.scale(side,side);
        const stream=new Path2D('M 5 11 C .8 15 7.5 15 4 18.4');
        for(const [w,f] of [[4.45,'#2b7460'],[4.12,'#aabb7e'],[3.92,'#d2f6d2'],[3.63,'#4fdace'],[2.62,'#1787a9']]){
          c.lineWidth=w;c.strokeStyle=f;c.stroke(stream)
        }
        for(let j=0;j<108;j++){
          const u=rnd(),v=1-u,b0=v*v*v,b1=3*v*v*u,b2=3*v*u*u,b3=u*u*u;
          const cx=5*b0+.8*b1+7.5*b2+4*b3,cz=11*b0+15*(b1+b2)+18.4*b3;
          const dx=(rnd()-.5)*3.11;
          oval(cx+dx,cz,.04+rnd()*.19,.02+rnd()*.055,j%3?'#a3ffeb69':'#e6fdfbbd',.24*Math.sin(6*u))
        }
        c.restore();
        for(const [r,f] of [[6.07,'#5a8548'],[5.88,'#989c6c'],[5.71,'#ead9a3'],[5.56,'#fff1c5'],[5.43,'#c0fbe5'],[5.35,'#68e8d4']]){
         blob(x,z,r,r,side,f)
        }
        const pool=c.createRadialGradient(x-.52,z+.52,.74,x,z,5.33);
        for(const [r,f] of [[0,'#125082'],[.42,'#096f99'],[.77,'#0da9b9'],[.91,'#27c8c1'],[1,'#68e8d4']])pool.addColorStop(r,f);
        blob(x,z,5.33,5.33,side,pool);
        for(let j=0;j<192;j++){
          const a=tau*rnd(),d=3+2.32*rnd(),w=rnd()*.42+.09;
          const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
          oval(px,pz,w,w*.76,'#00375d49',a);oval(px-.06,pz-.07,w*.8,w*.58,'#afeeb853',a)
        }
        // Broken concentric ripples, caustic arcs and reflected highlights.
        for(let j=0;j<122;j++){
          const a=tau*rnd(),d=1.4+3.59*rnd();
          c.beginPath();c.arc(x,z,d,a,a+.1+rnd()*.53);
          c.lineWidth=.022+.042*rnd();c.strokeStyle=j%3?'#b2f8ff37':'#4cd8c744';c.stroke()
        }
        for(let j=0;j<160;j++){
          const a=tau*rnd(),r=Math.sqrt(rnd())*5.23;
          oval(x+Math.cos(a)*r,z+Math.sin(a)*r,.08+rnd()*.53,.02+.062*rnd(),j%7?'#a4fff937':'#d7fffdce',rnd()*.32-.16)
        }
        // Let the inlet cross the shore instead of cutting the
        // cascades off behind a closed ring of sand.
        c.save();c.scale(side,side);
        c.beginPath();c.moveTo(3.96,11.73);c.bezierCurveTo(3.91,12.6,3.27,13.52,3.35,14.42);
        c.lineWidth=2.6;
        const inlet=c.createLinearGradient(4,11.57,4,14.86);
        for(const [u,t] of [[0,'#229fb300'],[.3,'#2bbbbe'],[.8,'#1787a9'],[1,'#1787a900']])inlet.addColorStop(u,t);
        c.strokeStyle=inlet;c.stroke();
        for(let j=0;j<22;j++)oval(2.84+1.85*rnd(),11.8+rnd()*2.71,.16,.039,'#b1f6e18c',-.17);
        c.restore();
        for(let j=0;j<57;j++){
          const a=j*2.4,d=5.55+rnd()*.59,w=rnd()**2*.44+.079;
          const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
          if(pz*side>12.18&&Math.abs(px*side-3.67)<1.46)continue;
          oval(px,pz,w,w*.72,'#416960',a);oval(px-.04,pz-.08,w*.84,w*.59,'#acb88c',a);
          if(j%3===0)oval(px-.02,pz-.16,w*.43,w*.4,'#bbc579',a)
        }
      }
      for(let j=0;j<97;j++){
        const a=j*2.4,r=19+rnd()*9;oval(Math.cos(a)*r,Math.sin(a)*r,1.64+rnd(),1.44,'#123c3f57',a)
      }
      const texture=new T.CanvasTexture(map);texture.flipY=false;
      const pixels=new Uint32Array(c.getImageData(0,0,N,N).data.buffer);
      return {texture,pixels}
    })();
    const fieldMaterial=new T.ShaderMaterial({
     uniforms:{atlas:{value:meadow.texture},basin,secondLake,clock:{value:0},cinematicLinear},
     vertexShader:'varying vec2 coord; void main(){coord=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`${decodeDisplay}
uniform sampler2D atlas;uniform vec3 basin,secondLake;uniform float clock;varying vec2 coord;
       void main(){
        vec2 off=coord-basin.xy,off2=coord-secondLake.xy;
        if(dot(off,off)<basin.z||dot(off2,off2)<secondLake.z)discard;
        vec3 col=texture2D(atlas,.5+coord/64.).rgb;
        if(col.b>col.r+.16&&col.b>.51){
          float sparkle=sin(coord.y*12.+clock*2.7+sin(coord.x*2.))+cos(coord.x*4.-clock*1.6);
          col+=vec3(.65,.56,.34)*smoothstep(1.78,1.96,sparkle);
        }
        gl_FragColor=vec4(cinematicColor(col),1.);
       }`
    });
    fieldMaterial.userData.ground=true;
    obj(scene,new T.PlaneGeometry(64,64),fieldMaterial,0,-.015,0).rotation.x=-pi/2;
    const waterBeyond=new T.MeshBasicMaterial({color:0x27789a,fog:false});
    const horizon=obj(scene,new T.PlaneGeometry(270,270),waterBeyond,0,-4.2,0);
    horizon.rotation.x=-pi/2;horizon.userData.gpuOnly=true;
    // Let opaque surfaces reject background fragments before sky shading.
    horizon.renderOrder=10;sky.renderOrder=11;
    // Build coloured facets into one buffer per sector. A whole foreground
    // grove can be culled without leaving pieces in front of a fighter.
    function grove(parent,fn){
      const xyz=[],rgb=[];
      function facet(a,b,c,col){
        xyz.push(...a,...b,...c);
        for(let i=0;i<3;i++)rgb.push(col.r,col.g,col.b)
      }
      function shape(x,y,z,w,h,d,color,form=0){
        const count=form===2?6:7,rim=[],base=new T.Color(color);
        const offsets=form===2?[[1,-.52],[.001,1]]:form===1?[[.87,-1],[1,.45],[.68,1]]:[[.64,-.77],[1,-.1],[.81,.5],[.31,.95]];
        const phase=rnd();
        for(let r=0;r<offsets.length;r++){
          const ring=[];
          for(let j=0;j<count;j++){
            const a=tau*j/count+phase+.14*r,s=offsets[r][0]*(.83+rnd()*.26);
            ring.push([x+w*Math.sin(a)*s,y+h*(offsets[r][1]+rnd()*.12),z+d*Math.cos(a)*s])
          }
          if(r)for(let j=0;j<count;j++){
           const k=(j+1)%count,l=.12*Math.cos(tau*j/count+phase)+.13*rnd();
           const tone=base.clone().multiplyScalar((form===2?.8:.19+r*.243)+l);
           facet(rim[j],ring[j],rim[k],tone);facet(ring[j],ring[k],rim[k],tone.clone().multiplyScalar(1.15))
          }
          rim.splice(0,rim.length,...ring)
        }
        if(form!==2)for(let j=0;j<count;j++)facet(rim[j],[x,y+h,z],rim[(j+1)%count],base.clone().multiplyScalar(1.28))
      }
      fn(shape,facet);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
      m.userData.elementLight=true;
      // The static groves have baked vertex colours and no changing lights.
      geo.userData.landscape=true;return obj(parent,geo,m)
    }
    function wood(x,z,radius,fn){
      const layer=group(scene,x,0,z);layer.userData.viewRadius=radius;
      sentinels.push(layer);grove(layer,fn).geometry.userData.solid=radius>5;return layer
    }
    // The furthest ridge peeks through gaps in the trees. Split every
    // snowline at a different height so it follows the rock spurs.
    grove(scene,(shape,facet)=>{
      for(let layer=0;layer<2;layer++){
        const count=122,d=layer?54:70;
        const tint=new T.Color(layer?0x6296a1:0x83aec5);
        const rows=[];
        for(let j=0;j<count;j++){
          const a=tau*j/count;
          const peak=1-Math.abs(Math.sin(4*a+.42*Math.sin(7*a)+layer));
          const h=(layer?6.2:11)+(layer?8:13)*peak+1.6*Math.sin(12*a)+2*rnd();
          function point(rad,y,shift=0){return [Math.sin(a+shift)*rad,y,Math.cos(a+shift)*rad]}
          rows.push([point(d-7,-3),point(d-4,h*.53),point(d-2,Math.min(h,h*.65+2.3*rnd())),point(d,h,.01*Math.sin(a*6))])
        }
        for(let j=0;j<count;j++){
          const cur=rows[j],prev=rows[(j+count-1)%count];
          const shade=.64+rnd()*.42;
          for(let k=0;k<3;k++){
            const snow=k===2&&cur[3][1]>16;
            const color=snow?new T.Color(0xe7ffff):tint.clone();
            facet(cur[k],prev[k],cur[k+1],color.clone().multiplyScalar(shade+.06*k));
            facet(prev[k],prev[k+1],cur[k+1],color.clone().multiplyScalar(shade+.13*k))
          }
        }
      }
    });
    // Douglas firs with flared bark, irregular tiers and folded branches.
    // The facets receive baked sunlight so the mobile path does no extra
    // lighting or leaf transparency passes.
    function fir(x,z,h,d,facet,j){
      const c=new T.Color([0x347d57,0x2d8469,0x47835a,0x618d46,0x287668][j%5]);
      const bark=new T.Color(0x76523e);
      const phase=rnd()*tau,s=.026*h,tilt=.33*rnd()-.14;
      const foot=[],stem=[],tip=[x,h*.83,z];
      for(let k=0;k<6;k++){
        const a=phase+tau*k/6,tx=s*Math.sin(a),tz=s*Math.cos(a);
        foot.push([x+tx*(1.52+.91*(k%2)),-.16,z+tz*1.9]);
        stem.push([x+tx*.76,h*.14,z+tz*.76])
      }
      for(let k=0;k<6;k++){
        const n=(k+1)%6;
        const col=bark.clone().multiplyScalar(.48+.43*rnd());
        facet(foot[k],stem[k],foot[n],col);
        facet(stem[k],stem[n],foot[n],col);
        facet(stem[k],tip,stem[n],col)
      }
      const levels=h>8?5:4;
      for(let l=0;l<levels;l++){
        const f=l/(levels-1),r=d*(1.01-.55*f),base=h*(.195+.52*f);
        const count= l<3?9:7,offset=phase+.91*l;
        const point=[x+f*tilt,Math.min(h,base+h*.327),z],joints=[],ends=[];
        for(let k=0;k<count;k++){
          const a=offset+k*tau/count,u=r*(.8+.37*rnd()),th=a+tau*.55/count;
          joints.push([x+f*tilt+.62*r*Math.sin(a),base+r*(.16+.23*rnd()),z+.62*r*Math.cos(a)]);
          ends.push([x+f*tilt+u*Math.sin(th),base-r*(.025+.21*rnd()),z+u*Math.cos(th)])
        }
        for(let k=0;k<count;k++){
          const n=(k+1)%count;
          const br=.45+.56*f+.17*rnd()+.21*Math.cos(offset+k*tau/count+.7);
          const col=c.clone().multiplyScalar(br);
          facet(joints[k],point,joints[n],col);
          facet(joints[k],joints[n],ends[k],col.clone().multiplyScalar(.81));
          if(l<3)facet(joints[n],ends[n],ends[k],col.clone().multiplyScalar(.53))
        }
      }
    }
    for(let k=0;k<18;k++){
      const angle=tau*k/18,x=22.4*Math.sin(angle),z=22.4*Math.cos(angle);
      const sector=wood(x,z,6.6,(shape,facet)=>{
        // Atmospheric silhouettes visible between the foreground firs.
      for(let i=0;i<20;i++){
        const a=angle+.34*(rnd()-.5),d=32+9*rnd(),x=Math.sin(a)*d-22.4*Math.sin(angle),z=Math.cos(a)*d-22.4*Math.cos(angle);
        const w=1.3+1.2*rnd(),h=4+7*rnd()+2*Math.sin(7*a);
        const dx=Math.cos(a)*w,dz=-Math.sin(a)*w;
        const col=new T.Color(0x4c918b).lerp(new T.Color(0x90c4ce),(d-32)*.095).multiplyScalar(.75+.3*rnd());
        facet([x+dx,-2,z+dz],[x-dx,-2,z-dz],[x,h,z],col);
        facet([x+.65*dx,h*.4,z+.65*dz],[x-.65*dx,h*.4,z-.65*dz],[x,h+.8,z],col)
      }
        for(let j=0;j<6;j++){
          const a=angle+(.39-.17*(j%3)*2)*tau/18+.083*rnd();
          const r=j<3?23.8+rnd()*2.8:18.2+rnd()*3.7;
          const tx=r*Math.sin(a),tz=r*Math.cos(a);
          if(tx*tz>0&&Math.abs(tx)<9.1&&r<23.8)continue;
          if(tx*tz>0&&Math.abs(tx)<5.4&&r<26)continue;
          const h=j<3?9.5+rnd()*6.7:5.1+7.7*rnd();
          fir(tx-x,tz-z,h,h*(.145+.061*rnd()),facet,7*j+k)
        }
      });
      sector.userData.wood=true
    }
    grove(scene,(shape,facet)=>{
      // Fir roots, ground cover and glacier rubble form a broken bank.
      for(let j=0;j<60;j++){
        const a=tau*j/60,r=18.63+1.38*Math.cos(7*a)+rnd()*2.31,x=r*Math.cos(a),z=r*Math.sin(a);
        if(Math.abs(x)<6.34&&x*z>0)continue;
        const w=.47+rnd()*1.65,h=.13+rnd()**2*1.91;
        shape(x,-.1,z,w,h,w*.87,j%5?0x437e53:0x748c83,1)
      }
      for(let j=0;j<290;j++){
        const a=j*2.4,r=15.42+rnd()*2.03,x=r*Math.cos(a),z=r*Math.sin(a);
        if(Math.abs(x)<6.12&&x*z>0)continue;
        const w=.23+.44*rnd(),p=[x,.01,z];
        for(let n=-2;n<=2;n++){
          const dx=Math.cos(a+n*1.3)*w,dz=Math.sin(a+n*1.3)*w;
          const h=w*(1.27-.25*Math.abs(n)),side=n%2===0;
          facet(p,[x+dx,h,z+dz],[x+.61*dx-.21*dz,h*.46,z+.61*dz+.21*dx],new T.Color(side?0x93bf43:0x43964a))
        }
        if(j%3===0)facet([x-.13,.38,z],[x,.58,z],[x+.13,.36,z],new T.Color(j%2?0xfff6be:0xfd9e82))
      }
    });
    const motes = new T.BufferGeometry(),
      points = [],
      cols = [];
    for (let i = 0; i < 550; i++) {
      let x = rnd() * 36 - 18;
      points.push(x, rnd() * 14 - 1, rnd() * 24 - 17);
      cols.push(...new T.Color(x < 0 ? 0xff9841 : 0x86eeff).toArray());
    }
    motes.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    motes.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    const dust = new T.Points(motes, new T.PointsMaterial({ vertexColors: true, size: 0.065 }));
    scene.add(dust);

    const names = ["Vulkar", "Aquoro", "Voltra", "Briar"],
      tones = ["#ff9756", "#6ceaff", "#ffdb42", "#93f875"];
    // Parallel-transport frames keep the scales aligned through bends.
    function serpent(parent){
      const mesh=new T.BufferGeometry(),n=16,rows=53;
      const cs=Array.from({length:n},(_,i)=>Math.cos(tau*i/n)),sn=cs.map((_,i)=>Math.sin(tau*i/n));
      const tangent=V(),right=V(),up=V(),normal=V();

      const positions=new T.BufferAttribute(new Float32Array(rows*n*3),3);
      const normals=new T.BufferAttribute(new Float32Array(rows*n*3),3);
      positions.setUsage(T.DynamicDrawUsage);normals.setUsage(T.DynamicDrawUsage);
      const colors=[],index=[];
      for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
        const angle=i*tau/n,k=j*n+i,l=j*n+(i+1)%n;
        const h=Math.sin(angle),band=(j+Math.round(h*3))%8;
        const color=h<-.57?(j%2?0xffda87:0xd28143):h<-.36?0xf97425:
          band<2&&h>.1?0x631033:band===2&&h>.15?0xffb52e:h>.84?0xff7220:0xe73b23;
        colors.push(...new T.Color(color).toArray());
        if(j<rows-1)index.push(k,l,k+n,l,l+n,k+n)
      }
      mesh.setIndex(index);mesh.setAttribute("position",positions);mesh.setAttribute("normal",normals);mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      // Eight points per ring, at every articulated tail joint.
      const low=[];
      for(let y=0;y<rows-1;y+=2)for(let x=0;x<n;x+=2){
        const a=y*n+x,b=y*n+(x+2)%n;
        low.push(a,b,a+2*n,b,b+2*n,a+2*n)
      }
      packBody(mesh,low,budgetBodies);
      const material=inkLight;
      const tube=obj(parent,mesh,material);tube.frustumCulled=false;
      return path=>{

        for(let j=0;j<rows;j++){
          tangent.subVectors(path[Math.min(52,j+1)],path[Math.max(0,j-1)]).normalize();
          right.set(tangent.z,0,-tangent.x).normalize();
          up.crossVectors(tangent,right).normalize();const r=.506*(1-(j/53)**2)+.048;
          for(let i=0;i<n;i++){
            normal.copy(right).multiplyScalar(cs[i]).addScaledVector(up,sn[i]);
            normals.setXYZ(j*n+i,normal.x,normal.y,normal.z);
            normal.multiplyScalar(r).add(path[j]);
            positions.setXYZ(j*n+i,normal.x,normal.y,normal.z)
          }
        }
        positions.needsUpdate=normals.needsUpdate=true
      }
    }
    // Parametric surfaces for tapered anatomy, sails and shell plates.
    function patch(parent,material,n,m,point){
      const p=[],idx=[];
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        p.push(...point(i/n,j/m).toArray());
        let a=j*(n+1)+i,b=a+n+1;
        if(i<n&&j<m)idx.push(a,a+1,b,b,a+1,b+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(p,3));
      geo.setIndex(idx);geo.computeVertexNormals();geo.userData.patchSize=[n,m];
      return obj(parent,geo,material);
    }
    function sweep(parent,material,s,points,flatten=1){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(s*x,y,z)));
      const n=2*(points.length-1),frames=curve.computeFrenetFrames(n,false);
      const tube=patch(parent,material,6,n,(a,u)=>{
        const j=Math.round(u*n),k=Math.min(points.length-2,Math.floor(j/2));
        const r=T.MathUtils.lerp(points[k][3],points[k+1][3],j/2-k);
        let offset=frames.normals[j].clone().multiplyScalar(r*Math.cos(tau*a)).addScaledVector(frames.binormals[j],r*Math.sin(tau*a));
        offset.y*=flatten;
        return curve.getPoint(u).add(offset);
      });
      tube.geometry.userData.radius=Math.max(...points.map(p=>p[3]));
      return tube
    }
    function profile(parent,material,rows){
      const path=new T.CatmullRomCurve3(rows.map(([z,y,w])=>V(z,y,w)));
      const height=new T.CatmullRomCurve3(rows.map(([z,y,w,h])=>V(z,h,0)));
      patch(parent,material,20,rows.length*2,(a,u)=>{
        const p=path.getPoint(u);
        return V(p.z*Math.cos(a*tau),p.y+height.getPoint(u).y*Math.sin(a*tau),p.x)
      })
    }
    const shadowPixels=new Uint8Array(64*64*4);
    for(let j=0;j<4096;j++)shadowPixels.set([255,255,255,255*Math.max(0,1-(((j%64)-31.5)**2+((j>>6)-31.5)**2)/1024)**2],4*j);
    const contact=new T.DataTexture(shadowPixels,64,64);contact.needsUpdate=true;
    // Convex corneas with an amber slit or deep lagoon iris. Painting in local
    // space keeps the highlights readable even at the combat camera distance.
    const lenses=[0,1].map(id=>new T.ShaderMaterial({
      uniforms:{water:{value:id}},
      vertexShader:`varying vec2 xy;
        void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 xy;
        uniform float water;
        void main(){
          vec2 p=xy;float r=length(p);
          vec3 rim=vec3(.004,.005,.024);
          vec3 high=mix(vec3(.46,.023,.004),vec3(.028,.021,.19),water);
          vec3 low=mix(vec3(1.,.72,.035),vec3(.006,.96,.83),water);
          vec3 c=mix(low,high,smoothstep(-.74,.61,p.y));
          float pupil=length((p-vec2(0.,.065))/vec2(mix(.34,.565,water),.677));
          c=mix(rim,c,smoothstep(.96,1.,pupil));
          c=mix(c,rim,smoothstep(.797,.87,r));
          c+=vec3(.14,.16,.24)*(1.-smoothstep(.12,.5,length((p-vec2(0.,.54))*vec2(.69,1.5))));
          float glint=min(length(p-vec2(-.31,.36))-.223,length(p-vec2(.33,.106))-.086);
          c=mix(c,vec3(1.),1.-smoothstep(-.022,.022,glint));
          c+=vec3(.68,.73,.47)*(1.-smoothstep(.045,.11,length(p-vec2(.22,-.622))));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    const cornea=new T.SphereGeometry(1,14,8);
// Combine rigid surfaces once per articulated joint. Keep corneas, dynamic
// scales and transparent surfaces separate. Lighting runs at vertices.
const inkLight=new T.ShaderMaterial({
 side:T.DoubleSide,vertexColors:true,uniforms:{pulse:{value:0}},
 vertexShader:`varying vec3 col;uniform float pulse;
 #ifdef RIGID_JOINTS
 attribute float jointIndex;
 uniform mat4 jointEye[RIGID_JOINTS];
 uniform mat3 jointNormal[RIGID_JOINTS];
 #endif
 void main(){
 #ifdef RIGID_JOINTS
 int joint=int(jointIndex);
 vec3 n=normalize(jointNormal[joint]*normal);
 vec4 eye=jointEye[joint]*vec4(position,1.);
 #else
 vec3 n=normalize(normalMatrix*normal);
 vec4 eye=modelViewMatrix*vec4(position,1.);
 #endif
 float rim=abs(dot(n,normalize(-eye.xyz)));
 float l=dot(n,normalize(vec3(-.47,.8,.44)));
 float tone=.52+.31*smoothstep(-.32,-.14,l)+.36*smoothstep(.24,.52,l);
 col=color*mix(.31,tone,smoothstep(.02,.22,rim))+
 vec3(.085,.14,.22)*(1.-smoothstep(.1,.46,rim))*max(0.,n.y);
 col=mix(col,vec3(1.,.94,.82),pulse);
 gl_Position=projectionMatrix*eye;
 }`,
 fragmentShader:`varying vec3 col;
 void main(){gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
});
// Preserve the articulated hierarchy. Keep a second index set with
// fewer subdivisions for CPU rendering. All seams reuse original vertices.
const reducedBodies=new WeakMap();
// The extra CPU detail level samples existing bind vertices. Only refresh
// deformed positions/normals when this level is requested, once per pose.
// WebGL and normal CPU frames never evaluate a third skin.
const budgetBodies=new class extends WeakMap {
 get(full){
  const low=super.get(full);
  if(!low)return;
  const src=full.attributes,to=low.attributes,key=src.position.version;
  if(low.userData.pose!==key){
   const order=low.userData.sources;
   const p=src.position.array,n=src.normal.array,a=to.position.array,b=to.normal.array;
   for(let i=0,k=0;i<order.length;i++,k+=3){
    const j=order[i]*3;
    a[k]=p[j];a[k+1]=p[j+1];a[k+2]=p[j+2];
    b[k]=n[j];b[k+1]=n[j+1];b[k+2]=n[j+2]
   }
   low.userData.pose=key
  }
  return low
 }
}();
function packBody(full,indices,levels){
 const low=new T.BufferGeometry(),order=new Map();
 low.setIndex(indices.map(v=>{if(!order.has(v))order.set(v,order.size);return order.get(v)}));
 for(const [name,attribute] of Object.entries(full.attributes)){
  const arr=new Float32Array(order.size*3);
  for(const [index,target] of order)arr.set(attribute.array.subarray(index*3,index*3+3),target*3);
  low.setAttribute(name,new T.BufferAttribute(arr,3))
 }
 if(levels===budgetBodies){
  low.userData.sources=Uint32Array.from(order.keys());
  low.userData.pose=full.attributes.position.version
 }
 levels.set(full,low)
}
// Use the original corners of detail-one icosahedra so the gauntlets,
// pads and nodules still follow their original joint and material.
const orbCorners=(()=>{
 const original=orb.attributes.position.array,out=[],base=new T.IcosahedronGeometry(1,0).attributes.position.array;
 for(let i=0;i<base.length;i+=3){
  let nearest=Infinity,best=0;
  for(let j=0;j<original.length;j+=3){
   const d=(original[j]-base[i])**2+(original[j+1]-base[i+1])**2+(original[j+2]-base[i+2])**2;
   if(d<nearest){nearest=d;best=j/3}
  }
  out.push(best)
 }
 return out
})();
function budgetPatch(out,map,position,grid,radius){
 const [nx,ny]=grid;
 // Keep round structural joints and the face. Taper small spines and
 // narrow highlights with triangular sections. Keep all control rings.
 const dx=nx===6?(radius>.19?1:2):nx===2?1:nx===12?3:nx>=32?4:2;
 const dy=ny===1?1:2;
 function face(a,b,c){
  const i=3*a,j=3*b,k=3*c;
  // Many crests terminate in a single point with six coincident samples.
  if(position[i]===position[j]&&position[i+1]===position[j+1]&&position[i+2]===position[j+2])return;
  if(position[k]===position[j]&&position[k+1]===position[j+1]&&position[k+2]===position[j+2])return;
  if(position[k]===position[i]&&position[k+1]===position[i+1]&&position[k+2]===position[i+2])return;
  out.push(a,b,c)
 }
 for(let y=0;y<ny;y+=dy)for(let x=0;x<nx;x+=dx){
  const a=y*(nx+1)+x,b=a+Math.min(ny-y,dy)*(nx+1),h=Math.min(nx-x,dx);
  face(map[a],map[a+h],map[b]);face(map[b],map[a+h],map[b+h])
 }
}
function consolidate(root){
 const parts=[];
 for(const o of root.children.slice()){
  if(o.isGroup)consolidate(o);
  if(o.isMesh&&(o.material.isMeshStandardMaterial||o.material.isMeshBasicMaterial&&!o.material.map)&&!o.material.vertexColors&&!o.material.transparent)parts.push(o)
 }
 if(!parts.length)return;
 const positions=[],normals=[],colors=[],indices=[],simple=[],budget=[],seen=new Map();
 for(const o of parts){
  o.updateMatrix();
  const geo=o.geometry.clone().applyMatrix4(o.matrix),pos=geo.attributes.position.array,norm=geo.attributes.normal.array;
  const c=o.material.color.clone(),wash=geo.attributes.enamel;
  if(o.material.emissive)c.add(o.material.emissive);else c.multiplyScalar(1.32);
  const base=indices.length,grid=geo.userData.patchSize,remap=grid||o.geometry===cornea?[]:null;
  for(let j=0;j<(geo.index?.count??pos.length/3);j++){
   const k=(geo.index?geo.index.array[j]:j)*3;
   const key=[pos[k],pos[k+1],pos[k+2],norm[k],norm[k+1],norm[k+2],o.material.id,wash?wash.array[k]:0].join(',');
   let ix=seen.get(key);
   if(ix===undefined){
    ix=positions.length/3;seen.set(key,ix);
    positions.push(pos[k],pos[k+1],pos[k+2]);normals.push(norm[k],norm[k+1],norm[k+2]);
    if(wash)colors.push(wash.array[k],wash.array[k+1],wash.array[k+2]);else colors.push(c.r,c.g,c.b)
   }
   indices.push(ix);if(remap)remap[k/3]=ix
  }
  if(grid){
    const [nx,ny]=grid,dx=nx>=12?2:1,dy=ny>=4&&ny%2===0?2:1;
    for(let y=0;y<ny;y+=dy)for(let x=0;x<nx;x+=dx){
      const a=y*(nx+1)+x,b=a+dy*(nx+1),h=Math.min(nx-x,dx);
      simple.push(remap[a],remap[a+h],remap[b],remap[b],remap[a+h],remap[b+h])
    }
  }else for(let i=base;i<indices.length;i++)simple.push(indices[i]);
  if(grid)budgetPatch(budget,remap,positions,grid,geo.userData.radius);
  else if(o.geometry===cornea){
   // Keep every latitude along the dark outline behind the iris.
   const outline=[0,1,3,5,7,9,11,13,14];
   for(let y=0;y<8;y++)for(let x=1;x<outline.length;x++){
    const a=y*15+outline[x-1],b=y*15+outline[x];
    if(y>0)budget.push(remap[b],remap[a],remap[b+15]);
    if(y<7)budget.push(remap[a],remap[a+15],remap[b+15])
   }
  }else if(o.geometry===orb&&(o.scale.x<.35||o.scale.y<.2))for(const k of orbCorners)budget.push(indices[base+k]);
  else for(let i=base;i<indices.length;i++)budget.push(indices[i]);
  root.remove(o);geo.dispose()
 }
 const g=new T.BufferGeometry();
 for(const [attr,data] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(attr,new T.Float32BufferAttribute(data,3));
 g.setIndex(indices);obj(root,g,inkLight);
 if(simple.length<indices.length)packBody(g,simple,reducedBodies);
 if(budget.length<indices.length)packBody(g,budget,budgetBodies);
}
    // Two-bone linear skinning. The parent is fixed in bind space and
    // the child bends about its socket. Precompute influences on consolidated
    // vertices, including the compact CPU mesh. Rigid roots never get updated.
    function bindBend(joint,i,j,x,y,weight){
      const skins=[];
      for(const part of joint.children){
        if(!part.isMesh)continue;
        part.frustumCulled=false;
        for(const geo of [part.geometry,reducedBodies.get(part.geometry)]){
          if(!geo)continue;
          const {position,normal}=geo.attributes,p=position.array,n=normal.array;
          const offsets=[],weights=[];
          for(let k=0;k<p.length;k+=3){
            const w=weight(p[k],p[k+1],p[k+2]);
            if(w>0){offsets.push(k);weights.push(w)}
          }
          if(!offsets.length)continue;
          position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
          const offset=Uint32Array.from(offsets);
          geo.userData.bendOffsets=offset;
          skins.push({position,normal,p,n,bind:p.slice(),rest:n.slice(),offset,w:Float32Array.from(weights)})
        }
      }
      return angle=>{
        const a=Math.cos(angle)-1,b=Math.sin(angle);
        for(const {position,normal,p,n,bind,rest,offset,w} of skins){
          for(let h=0;h<offset.length;h++){
            const l=offset[h]+i,r=offset[h]+j,u=bind[l]-x,v=bind[r]-y;
            const c=a*w[h],s=b*w[h];
            p[l]=bind[l]+u*c-v*s;p[r]=bind[r]+u*s+v*c;
            n[l]=rest[l]*(1+c)-rest[r]*s;n[r]=rest[l]*s+rest[r]*(1+c)
          }
          position.needsUpdate=normal.needsUpdate=true
        }
      }
    }
    function beast(i) {
      const fire = i === 0, ground=i>=2, lynx=i===2,
        g = group(scene),
        body = group(g, 0, 1, 0),
        skin = mat(fire ? 0xbd2815 : 0x1285b4),
        armor = mat(fire ? 0x501323 : 0x082f53),
        edge = mat(fire ? 0xef531a : 0x25bfd9),
        glow = i===2?light(0xffd54c):i===3?light(0x81ef5b):fire?hot:ice,
        bone = mat(fire ? 0xffcc80 : 0xc4fcff),
        wingMat = mat(fire ? 0xbc2716 : 0x168ec0, fire ? 0x480b02 : 0x003356);
      const wings = [],
        legs = [],
        tail = [];
      const carapace=group(body),paws=[],ears=[],eyes=[],sails=[],brows=[],gold=mat(0xffae42,0x512204),ink=mat(0x070d23),shine=light(0xfffdeb);
      gold.roughness=.29;gold.metalness=.52;
      // Ring topology keeps a rounded pupil silhouette under flat triangle
      // shading as well as the full procedural iris on WebGL.
      const lensDome=patch(new T.Group(),ink,24,8,(a,v)=>{
        const x=Math.cos(a*tau),y=-Math.sin(a*tau);
        const pupil=Math.sqrt(.48/(3*x*x+1.45*y*y));
        const r=[0,.27,pupil*.82,pupil*.999,pupil*1.001,.73,.89,.975,1][Math.round(v*8)];
        return V(x*r,y*r,Math.sqrt(Math.max(0,1-r*r)))
      }).geometry;
      // Sample the two contours on either side of the pupil separately,
      // or flat CPU triangle shading bleeds the iris into the pupil.
      const lensIndex=[],rings=[0,2,3,4,5,8];
      for(let j=1;j<rings.length;j++)for(let i=0;i<24;i++){
        const a=rings[j-1]*25+i,b=rings[j]*25+i;
        if(j>1)lensIndex.push(a,a+1,b);
        lensIndex.push(b,a+1,b+1)
      }
      packBody(lensDome,lensIndex,budgetBodies);
      // Loft a tapered crest from [lateral, depth, lower edge, upper edge,
      // thickness] sections. Bind the colour bands directly into the crest
      // so the markings survive joint motion without extra decal passes.
      function plume(root,side,sections,colors){
        const wash=[],palette=colors.map(c=>new T.Color(c));
        const arc=sections.length-1;
        const piece=patch(root,ink,8,arc,(a,t)=>{
          const [x,z,lo,hi,width]=sections[Math.round(t*arc)];
          const n=Math.round(a*8),k=Math.min(n,8-n);
          const c=palette[k];
          wash.push(c.r,c.g,c.b);
          return V(side*x-width*Math.sin(tau*a),lo+(hi-lo)*[0,.188,.57,.861,1][k],z)
        });
        piece.geometry.setAttribute('enamel',new T.Float32BufferAttribute(wash,3))
      }
      let fan,throat;
      const head=group(body,0,fire?1.45:.67,fire?.76:1.23),jaw=group(head,0,fire?-.19:-.28,.22);
      if(ground){
        // Both ground rigs share the ankle solve and wrist joints. Every
        // plate, petal and lock is baked into its nearest articulated joint.
        const ivory=mat(0xffefcb),night=mat(lynx?0x201931:0x173c38),accent=light(lynx?0x56fff8:0xffcf50),
          honey=mat(lynx?0xff8b15:0xeb9957),toffee=mat(0x8d3c39),rose=mat(0xf65689),jade=mat(0x0fb27c);
        const flash=[0x1c1026,0x342042,0x251830,0x13d6dc,0xe1ffff],
          flame=[0x7d351b,0xdf6810,0xffb00b,0xffe04f,0xfffbce],
          snow=[0xb36646,0xe5a04d,0xffe8aa,0xffefce,0xffffff],
          fern=[0x0a3940,0x106148,0x13a462,0x6ccc52,0xd4ff9d];
        const gem=new T.OctahedronGeometry();
        skin.color.setHex(lynx?0xffb414:0xd77639);
        armor.color.setHex(lynx?0x21192c:0x066953);
        bone.color.setHex(0xfff0bf);
        edge.color.setHex(lynx?0xffe35a:0x41d384);
        head.scale.setScalar(lynx?1.256:1.167);
        // A folded blade with an embossed midrib. The surface is faceted
        // down the long axis, with both sides tapered to one terminal point.
        function blade(root,from,to,width,ridge,tones){
          const wash=[],colors=tones.map(value=>new T.Color(value));
          const surface=patch(root,night,4,6,(x,v)=>{
            const f=2*x-1,fan=Math.sin(pi*v)**.76;
            const c=colors[Math.round(x*4)];
            wash.push(c.r,c.g,c.b);
            return V(...from).lerp(V(...to),v).addScaledVector(width,fan*f)
              .addScaledVector(ridge,fan*(1.17-.77*Math.abs(f)))
          });
          surface.geometry.setAttribute('enamel',new T.Float32BufferAttribute(wash,3))
        }
        function blossom(root,x,y,z,size){
          const petal=[0xffcdc6,0xf86292,0xff98a8,0xff719a,0xfff6dd];
          for(let j=0;j<7;j++){
            const a=tau*j/7,c=Math.cos(a),s=Math.sin(a);
            blade(root,[x,y,z],[x+size*s,y+size*(.53+.57*c),z-size*c*.91],
              V(size*c*.327,size*s*-.14,size*s*.31),V(0,size*.22,size*.12),petal);
          }
          ell(root,gold,x,y+size*.205,z+size*.158,size*.308,size*.32,size*.26);
          ell(root,ivory,x,y+size*.326,z+size*.326,size*.175,size*.185,size*.104,gem)
        }
        profile(head,skin,lynx?
          [[-.93,.053,.026,.014],[-.616,.068,.749,.666],[-.12,.082,.983,.844],[.346,.046,.904,.737],[.711,-.027,.717,.468],[.909,-.102,.46,.301],[1.009,-.182,.014,.021]]:
          [[-1.027,.101,.03,.04],[-.613,.126,.809,.761],[-.035,.079,.991,.83],[.364,.026,.856,.72],[.688,-.026,.638,.47],[.902,-.051,.436,.293],[1.204,-.121,.26,.191],[1.343,-.123,.034,.027]]);
        jaw.position.set(0,-.262,.208);
        profile(jaw,ivory,[[-.904,.01,.02,.017],[-.576,-.121,.648,.351],[-.03,-.126,.817,.29],
          [.378,-.121,.726,.25],[.732,-.112,.413,.166],[lynx?.946:1.101,-.055,.031,.021]]);
        throat=group(head,0,-.246,.166);
        ell(throat,toffee,0,-.121,.473,.575,.269,.424);
        ell(jaw,rose,0,.057,.611,.311,.06,.198);
        if(!lynx)profile(head,ivory,[[.227,-.233,.708,.18],[.623,-.211,.583,.211],[.923,-.201,.391,.186],[1.197,-.163,.252,.131],[1.329,-.138,.123,.081]]);
        for(const s of [-1,1]){
          if(lynx)ell(head,ivory,s*.275,-.177,.891,.361,.212,.244);
          sweep(head,night,s,lynx?[[0,-.324,1.12,.012],[.287,-.338,1.028,.033],[.534,-.306,.862,.036],[.728,-.192,.591,0]]:
            [[0,-.279,1.317,.012],[.269,-.282,1.141,.019],[.443,-.251,.952,.026],[.682,-.202,.624,0]]);
          const eye=group(head,s*(lynx?.758:.738),lynx?.131:.153,lynx?.737:.636);eyes.push(eye);
          eye.rotation.order='YXZ';eye.rotation.y=s*.943;
          if(lynx){
            sweep(head,night,s,[[.297,.087,.946,.017],[.596,.137,.683,.193],[.777,.278,.439,.193],[.929,.351,.121,.139],[.992,.647,-.324,0]]);
            sweep(head,accent,s,[[.606,-.188,.869,.021],[.849,-.152,.499,.063],[.968,.031,.248,.043],[.981,.271,.047,0]]);
          }
          ell(eye,ink,0,0,.006,lynx?.391:.345,lynx?.328:.373,.154,cornea);
          ell(eye,lenses[lynx?1:0],0,-.013,.064,lynx?.349:.301,lynx?.281:.329,.171,lensDome);
          const brow=group(head);brows.push(brow);
          sweep(brow,night,s,[[.218,.256,.927,.015],[.442,.356,.828,.087],[.746,.491,.624,.101],[.942,.594,.173,0]]);
          sweep(brow,lynx?gold:jade,s,[[.247,.344,.911,0],[.471,.472,.783,.087],[.736,.589,.48,.123],[.958,.687,.071,0]]);
          const ear=group(head,s*.647,.482,-.097);ears.push(ear);
          sweep(brow,lynx?ivory:gold,s,[[.271,.36,.928,.017],[.471,.513,.848,.049],[.704,.687,.516,.033],[.862,.696,.233,0]]);
          if(lynx){
            // Broad triangular ears end in two long, dark, swept tufts.
            sweep(ear,night,s,[[-.119,-.062,-.041,.349],[.045,.196,-.017,.38],[.225,.581,-.089,.282],[.328,.993,-.241,.117],[.398,1.252,-.37,0]]);
            blade(ear,[-.174*s,-.047,.243],[.343*s,1.001,-.176],V(.291*s,-.043,0),V(0,0,.214),[0xfee770,0xef7432,0x923035,0xff9843,0xffee9b]);
            sweep(ear,ink,s,[[.285,.646,-.136,.123],[.333,1.108,-.304,.119],[.427,1.351,-.498,.054],[.503,1.551,-.813,0]]);
            sweep(ear,accent,s,[[.472,.693,.023,.008],[.526,.891,-.093,.073],[.523,1.166,-.364,0]]);
            for(let j=0;j<3;j++){
              const h=.353-.362*j;
              plume(head,s,[[.673,.362,h-.17,h-.069,.044],[.906,-.036,h-.269,h+.125,.189],
                [1.176,-.326,h-.261,h+.137,.171],[1.311,-.595,h-.037,h+.11,.111],
                [1.47-j*.083,-1.025+.074*j,h+.291-j*.224,h+.291-j*.224,0]],j===1?snow:j?flame:flash)
            }
            for(let k=0;k<2;k++)sweep(head,ivory,s,[[.407,-.187-.072*k,1.041,.028],[.926,-.143-.132*k,.756,.028],[1.601,.047-.404*k,.227,0]]);
            for(let n=0;n<3;n++)ell(head,toffee,s*(.441-.079*n),-.183-.043*(n%2),1.081+.03*n,.022,.022,.021,gem);
            sweep(head,ivory,s,[[.445,-.211,.968,.077],[.468,-.335,.964,.061],[.431,-.484,.907,0]]);
          }else{
            ell(ear,armor,s*.161,-.171,-.133,.286,.378,.247);
            ell(ear,honey,s*.287,-.169,-.011,.146,.209,.161);
            for(let j=0;j<3;j++)ell(head,ivory,s*(.902+.047*j),-.144+.064*j,.473-.135*j,.054,.045,.052,gem);
            for(let j=0;j<3;j++){
              const h=.511-.308*j;
              plume(head,s,[[.529,.41,h-.066,h,.015],[.826,.084,h-.251,h+.104,.12],
                [.94,-.302,h-.236,h+.187,.141],[.963,-.591,h-.121,h+.178,.096],[.954,-1.182,h-.024,h-.024,0]],fern)
            }
          }
        }
        ell(head,night,0,lynx?-.053:-.086,lynx?1.087:1.309,lynx?.161:.142,.103,.103);
        ell(head,lynx?accent:ivory,0,lynx?.019:-.009,lynx?1.126:1.34,.071,.036,.038,gem);
        fan=group(body,0,-.041,-.453);
        if(lynx){
          plume(head,1,[[0,.957,.253,.269,.021],[0,.646,.368,.848,.196],[0,.172,.563,1.218,.264],
            [0,-.316,.711,1.102,.249],[0,-.875,1.399,1.399,0]],flame);
          ell(head,night,0,.513,.828,.185,.244,.077,gem);
          ell(head,accent,0,.513,.876,.107,.18,.049,gem);
          // An arched lightning ruff on the shoulders and a forked streamer.
          for(const s of [-1,1])for(let j=0;j<4;j++){
            const h=1.424-j*.345;
            plume(carapace,s,[[.317,.241,h-.286,h+.105,.227],[.577,-.183,h-.539,h+.274,.315],
              [.689,-.697,h-.385,h+.308,.332],[.774,-1.024,h-.103,h+.231,.179],
              [.807,-1.647+j*.101,h+.704-.27*j,h+.704-.27*j,0]],j%2?flash:j?snow:flame)
          }
          sweep(fan,night,1,[[0,0,.157,.303],[0,-.341,-.596,.225],[0,-.432,-1.132,.167],[0,-.174,-1.528,.131],[0,.338,-1.772,.121],[0,.55,-2.011,.141]]);
          sweep(fan,accent,1,[[0,-.268,-1.446,.152],[0,-.152,-1.539,.142],[0,-.097,-1.577,.138]]);
          for(const s of [-1,1])plume(fan,s,[[0,-1.633,.012,.182,.134],[.126,-1.983,.214,.832,.168],
            [.313,-2.384,.318,.975,.198],[.482,-2.303,.17+s*.28,.783+s*.28,.128],[.581,-2.841,.568+s*.75,.568+s*.75,0]],s>0?flame:flash);
        }else{
          // Leaf scales overlap down the spine with individual raised keels.
          // Each row narrows again at the root of the flexible tail.
          const forest=[0x032939,0x057957,0x89e34f,0x0a8854,0x053d3c],
            moss=[0x144642,0x1a9960,0xd6ed66,0x4aaf45,0x036350];
          for(let r=0;r<5;r++)for(let j=-3;j<=3;j++){
            const a=.467*j+.086*(r%2),c=Math.cos(a),s=Math.sin(a),
              y=1.544-.306*r,z=.187-.203*r,R=[.905,1.103,1.171,1.159,.992][r];
            blade(carapace,[s*R,y-.256*(1-c),z-c*R*.72],[s*R*1.159,y-.698-.332*(1-c),z-c*R- .377],
              V(.389*c,0,.401*s),V(.259*s,.123,-.314*c),(r+j)%2?forest:moss);
          }
          for(let j=-2;j<=2;j++)blade(head,[0,.559,.207],[j*.617,1.432-.148*Math.abs(j),-1.122+.21*Math.abs(j)],
            V(.277,0,j*.162),V(0,.226,0),j%2?moss:forest);
          blossom(head,0,.772,.347,.919);
          blossom(head,.632,.637,.077,.479);blossom(head,-.632,.637,.077,.479);
          for(const s of [-1,1])blade(head,[0,.201,.919],[.299*s,.851,.461],V(.141*s,-.024,0),V(0,.041,.083),moss);
          ell(head,gold,0,.354,.839,.134,.185,.124,gem);
          sweep(fan,armor,1,[[0,.029,.117,.547],[0,-.197,-.672,.527],[0,-.473,-1.341,.411],[0,-.498,-2.044,.23],[0,-.301,-2.515,.156],[0,.153,-2.691,.12],[0,.442,-2.438,.096],[0,.263,-2.13,.027]]);
          for(let j=0;j<5;j++){
            const z=-.811-.31*j,y=-.213-.063*j;
            plume(fan,1,[[0,z+.415,y+.043,y+.197,.19],[0,z+.077,y-.219,y+.557,.398-.04*j],
              [0,z-.213,y-.188,y+.508,.328-.039*j],[0,z-.445,y+.019,y+.32,.195-.023*j],[0,z-.693,y+.158,y+.158,0]],fern)
          }
          blossom(fan,0,.377,-2.414,.481);
          blade(fan,[0,.266,-2.552],[0,.681,-3.024],V(.198,0,0),V(0,.124,-.054),moss)
        }
        for(const s of [-1,1]){
          const arm=group(body,s*.761,.814,.101);
          legs.push(group(body),arm);arm.scale.set(1.019,1.19,1.01);
          sweep(arm,skin,s,[[-.213,0,0,.241],[.149,.061,.003,.378],[.507,.051,-.031,.327],[.771,-.038,-.18,.251],[1.096,-.051,-.167,.271],[1.343,-.074,-.051,.217]]);
          sweep(arm,armor,s,[[.72,-.009,-.147,.257],[.99,-.041,-.189,.342],[1.107,-.048,-.129,.349],[1.363,-.042,.037,.26]]);
          sweep(arm,lynx?accent:gold,s,[[.867,-.029,-.174,.367],[.964,-.036,-.183,.377]]);
          sweep(arm,edge,s,[[1.09,-.047,-.124,.369],[1.129,-.048,-.111,.357]]);
          ell(arm,armor,s*.976,.016,.219,.206,.164,.078,gem);
          ell(arm,accent,s*.957,.023,.266,.134,.122,.078,gem);
          ell(arm,lynx?ivory:jade,s*1.439,-.033,.042,.318,.311,.369);
          for(let j=-1;j<2;j++){
            const z=.023+j*.196;
            ell(arm,lynx?ivory:jade,s*1.631,-.047,z,.214,.218,.159);
            sweep(arm,bone,s,[[1.687,-.033,z,.131],[1.821,-.047,z+.029*j,.089],[2.004-(lynx?.139:.048)*Math.abs(j),-.227,z+.057*j,0]])
          }
          for(let j=0;j<2;j++)plume(arm,s,[[.14+j*.473,.241,.051,.134,.067],[.302+j*.443,.021,.169,.508,.238],
            [.501+j*.396,-.278,.123,.512,.172],[.521+j*.417,-.546,.261,.455,.114],[.551+j*.433,-.815,.417,.417,0]],lynx?(j?flame:flash):fern)
        }
      }else if(fire){
        // Vulkar's crown is a pair of recurved obsidian horns around a
        // swept ember crest. The cheek fans and jaw use separate pivots.
        const ruby=mat(0xd32920,0x300704),ember=light(0xff8c20),sunset=mat(0x531a38,0x250407);
        skin.color.setHex(0xf46a26);
        armor.color.setHex(0x26132f);
        const cream=mat(0xffdc92),wine=mat(0x79172f),ivory=mat(0xfff3ce);
        head.scale.set(1.047,1.026,1.023);
        // A square bridge, softly tapered cheeks and a broad, upturned
        // muzzle. The lower hinge lies inside the upper jaw in the bind pose.
        profile(head,skin,[[-1.057,.007,.01,.01],[-.64,.087,.651,.666],[-.05,.095,.823,.779],[.38,.057,.785,.631],[.731,-.014,.605,.392],[1.02,-.023,.501,.242],[1.286,.002,.493,.263],[1.497,-.031,.397,.233],[1.603,-.062,.023,.025]]);
        profile(jaw,cream,[[-.7,.051,0,0],[-.29,-.025,.636,.292],[.224,-.047,.641,.246],[.791,-.047,.503,.185],[1.116,-.049,.382,.156],[1.342,-.081,0,0]]);
        ell(jaw,wine,0,.045,.523,.539,.085,.64);
        ell(jaw,ruby,0,.076,.754,.334,.063,.351);
        ell(head,wine,0,-.218,.82,.533,.068,.584);
        // Deep sockets sit behind the fangs. Their upper edge stays inside
        // the skull while the lining follows the lower jaw in a roar.
        const palate=mat(0x4f0d24);
        patch(jaw,palate,12,6,(a,u)=>{
          const r=.476*(1-.29*u*u);
          return V(r*Math.cos(a*tau),.062+.123*u+(.093+.173*u)*Math.sin(a*tau),.02+.733*u)
        });
        // Copper fire along the central ridge breaks into two licks.
        const torch=[0x6f092c,0xc61226,0xff3813,0xff8117,0xffefa0];
        plume(head,1,[[0,.829,.426,.426,0],[0,.472,.444,.882,.192],[0,.136,.552,1.331,.267],
          [0,-.253,.727,1.657,.246],[0,-.675,1.03,1.825,.172],[0,-1.074,1.357,1.932,.088],[0,-1.41,2.239,2.239,0]],torch);
        plume(head,1,[[0,-.125,.51,.823,.13],[0,-.554,.455,1.219,.262],[0,-.961,.595,1.368,.221],
          [0,-1.394,1.026,1.342,.131],[0,-1.779,1.624,1.624,0]],torch);
        for(const s of [-1,1]){
          // Hooked black antlers with a gilded, forked end.
          sweep(head,armor,s,[[.292,.423,.033,.286],[.561,.763,-.178,.32],[.761,.933,-.496,.251],[.94,.943,-.944,.186],[1.065,1.048,-1.315,.092]]);
          sweep(head,gold,s,[[1.028,1.009,-1.202,.17],[1.09,1.058,-1.373,.148],[1.143,1.252,-1.618,.083],[1.037,1.673,-1.793,0]]);
          sweep(head,ember,s,[[.611,.786,-.222,.329],[.646,.825,-.293,.319],[.692,.871,-.382,.297]]);
          sweep(head,ruby,s,[[.569,.753,-.097,.119],[.823,1.079,-.353,.131],[.924,1.201,-.58,.084],[1.088,1.507,-.696,0]]);
          // Flared gilded cheek guard and two swept flame locks.
          const ear=group(head,s*.656,.014,-.105);ear.scale.y=1.11;ears.push(ear);
          plume(ear,s,[[.044,.547,-.032,-.032,0],[.194,.262,-.141,.267,.134],
            [.363,-.132,-.167,.475,.196],[.564,-.511,.026,.523,.143],
            [.692,-.791,.215,.497,.095],[.786,-1.075,.424,.583,.041],[.817,-1.34,.867,.867,0]],
            [0xf5931b,0xffcf38,0x7e153a,0x390e2e,0x25112d]);
          plume(ear,s,[[.102,.304,-.137,-.083,.031],[.368,-.157,-.426,.095,.177],[.522,-.544,-.507,.061,.143],
            [.727,-1.035,-.267,.108,.086],[.822,-1.451,.268,.268,0]],torch);
          plume(ear,s,[[.02,.455,-.194,-.158,.034],[.159,-.021,-.482,-.133,.153],[.233,-.464,-.691,-.308,.106],
            [.423,-.837,-.601,-.426,.064],[.61,-1.26,-.481,-.481,0]],torch);
          const eye=group(head,s*.565,.171,.728);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*.998;eye.rotation.z=s*.296;
          ell(eye,ink,0,.012,0,.403,.309,.134,orb);
          ell(eye,lenses[0],0,-.009,.046,.361,.271,.161,lensDome);
          const brow=group(head);brows.push(brow);
          sweep(brow,armor,s,[[.157,.285,.946,.024],[.446,.428,.817,.089],[.724,.523,.512,.146],[.956,.631,.106,0]]);
          sweep(brow,ruby,s,[[.148,.352,.878,.046],[.428,.559,.698,.157],[.673,.695,.387,.134],[.907,.795,-.126,0]]);
          sweep(brow,gold,s,[[.204,.39,.912,0],[.451,.556,.82,.048],[.714,.686,.504,.046],[.87,.76,.128,0]]);
          sweep(head,wine,s,[[.416,-.098,.913,0],[.694,-.085,.614,.062],[.881,-.028,.296,.11],[1.126,.107,-.223,0]],.73);
          sweep(head,cream,s,[[.511,-.14,.735,.027],[.729,-.109,.541,.058],[.902,-.021,.262,.07],[1.137,.017,-.097,0]]);
          sweep(head,gold,s,[[.779,-.062,.535,.038],[.991,.086,.306,.071],[1.204,.288,-.011,0]]);
          ell(head,wine,s*.273,.203,1.369,.074,.039,.12).rotation.x=.603;
          sweep(head,wine,s,[[0,-.246,1.542,.032],[.421,-.213,1.288,.044],[.552,-.181,.85,.05],[.736,-.122,.453,.04],[.807,-.027,.309,0]]);
          sweep(head,ivory,s,[[.487,-.124,1.133,.109],[.518,-.298,1.128,.072],[.481,-.538,1.012,0]]);
          // A pale flare along the cheek following the swept crest.
          plume(ear,s,[[.246,.317,-.042,.018,0],[.391,.152,-.064,.039,.021],
            [.53,-.046,.017,.126,.019],[.626,-.21,.079,.191,.015],[.786,-.504,.25,.25,0]],
            [0xf9a132,0xffbd44,0xffdf7c,0xffd16d,0xffcf6d]);
          const paw=group(body,s*.373,.646,-.148);paws.push(paw);
          sweep(paw,skin,s,[[-.1,.025,-.055,.265],[.145,-.034,-.09,.349],[.322,-.213,-.104,.303],[.457,-.438,.057,.197],[.471,-.443,.252,.226],[.446,-.389,.531,.169]]);
          ell(paw,skin,s*.448,-.386,.536,.305,.191,.261);
          for(let j=-1;j<2;j++){
            const x=.443+j*.16;
            sweep(paw,cream,s,[[x,-.364,.573,.092],[x+j*.019,-.346,.757-.057*Math.abs(j),.094],[x+j*.037,-.402,.881-.051*Math.abs(j),.052],[x+j*.053,-.54,.933-.076*Math.abs(j),0]]);
          }
          const hinge=group(body,s*.23,.64,-.49);wings.push(hinge);
          const sail=group(hinge,s*1.48,1.204,-.495);sail.rotation.y=-s*.104;sail.scale.set(1.071,1.175,1.105);sails.push(sail);
          sweep(hinge,skin,s,[[0,0,0,.291],[.649,.257,-.277,.237],[.976,.519,-.343,.161],[1.48,1.204,-.495,.137]]);
          sweep(hinge,wine,s,[[.438,.23,-.143,0],[.788,.392,-.116,.071],[1.117,.816,-.232,.059],[1.48,1.28,-.409,0]]);
          sweep(hinge,ember,s,[[.31,.278,-.045,.012],[.722,.463,-.103,.054],[1.407,1.174,-.403,0]]);
          sweep(sail,ivory,s,[[0,0,0,.14],[.046,.23,.078,.094],[.181,.413,.231,.049],[.372,.467,.416,0]]);
          const rays=[
            [[0,0,0,.196],[.752,.793,-.197,.168],[1.691,.993,-.576,.098],[3.227,.443,-1.161,0]],
            [[0,0,0,.128],[.857,.235,-.483,.096],[1.772,-.191,-.949,.079],[2.659,-1.124,-1.96,0]],
            [[0,0,0,.105],[.482,-.292,-.524,.086],[.989,-.901,-1.251,.065],[1.21,-2.021,-2.016,0]],
            [[0,0,0,.092],[.005,-.529,-.566,.071],[-.111,-1.318,-1.147,.055],[-.328,-2.196,-1.778,0]],
            [[0,0,0,.085],[-.543,-.617,-.098,.074],[-1.124,-1.105,-.096,.044],[-1.48,-1.58,-.123,0]]
          ];
          const curves=rays.map((r,k)=>{
            sweep(sail,k?wine:armor,s,r);
            if(k<4)sweep(sail,k?ember:gold,s,r.map(([x,y,z,w],j)=>[x,y+w*.72,z+w*.61,w*(j===0?0:.36)]));
            return new T.CatmullRomCurve3(r.map(([x,y,z])=>V(s*x,y,z)));
          });
          for(let j=0;j<4;j++){
            const web=(u,t)=>{
              const arch=Math.sin(u*pi),v=t*(1-.245*arch*t);
              let p=curves[j].getPoint(v).lerp(curves[j+1].getPoint(v),u);
              p.z+=.18*arch*Math.sin(t*pi);
              return p;
            };
            // A single two-sided membrane for each truss. Sample hand-
            // placed pigment stops along the radial ribs. The scallops
            // stay bonded to the skin in flight without layered z fighting.
            const pigment=[];
            const panel=patch(sail,sunset,12,12,(u,v)=>{
              const arch=Math.sin(pi*u),step=Math.round(12*v);
              // Two ember bands and a dark border survive even-numbered
              // row sampling on mobile. Stagger the cuts along each rib.
              const stops=[0,.113,.23,.334,.423,.487,.576,.612,.693,.746,.781,.829,1];
              const color=[0x701038,0xcc0f26,0xfa3011,0xff5a0d,0xffb417,0xff7c18,0xb91c36,0x6b1637,0x3b1337,0x771435,0xfd5920,0x72122f,0x271337];
              const wave=Math.sin(pi*v);
              const d=stops[step]+wave*(.196*Math.pow(arch,3)-.135*(1-arch));
              const c=new T.Color(color[step]);
              c.multiplyScalar(.68+.57*arch);
              pigment.push(c.r,c.g,c.b);
              return web(u,d)
            });
            panel.geometry.setAttribute('enamel',new T.Float32BufferAttribute(pigment,3));
          }
        }
        for(let j=0;j<26;j++){
          const joint=group(body);tail.push(joint);
          const r=.506*(1-(j/26)**2)+.048;
          if(j>1&&j<25&&j%3===0){
            sweep(joint,armor,1,[[0,r*.75,.09,r*.37],[0,r*1.21,-.08,r*.225],[0,r*1.77,-r*.76,0]]);
            sweep(joint,ember,1,[[0,r,.16,.033],[0,r*1.28,.017,.028],[0,r*1.75,-r*.75,0]]);
          }
          if(j===25){
            plume(joint,1,[[0,.207,-.048,.052,.05],[0,-.108,-.219,.253,.207],
              [0,-.396,-.258,.653,.321],[0,-.665,-.102,.92,.257],[0,-.926,.251,.968,.149],
              [0,-1.203,.542,1.011,.09],[0,-1.573,1.15,1.15,0]],torch);
            for(const s of [-1,1])plume(joint,s,[[.079,0,0,0,0],[.239,-.341,-.169,.431,.137],
              [.297,-.575,.055,.741,.122],[.218,-.672,.529,.996,.093],[.115,-.731,1.321,1.321,0]],
              [0xd41b19,0xff8e0c,0xffea65,0xff6f00,0xff381b]);
          }
        }
      }else{
        // A terrapin's low sweeping casque, golden keel and scalloped scutes.
        // Offset each plate along the surface normal; all relief belongs to
        // the same carapace joint, even underwater.
        const jade=mat(0x08c8ac),sea=mat(0x143f8b),pearl=mat(0xffedc8),surf=light(0x76fff3);
        const reef=mat(0x11629f),lagoon=mat(0x164ab3),bronze=mat(0xba5834),amber=mat(0xffc44e),coral=mat(0xfd7976);
        skin.color.setHex(0x2ec0d9);armor.color.setHex(0x0b1950);
        const tide=[0x09236d,0x1733a5,0x036bdf,0x0ef9cf,0xe9fff9];
        const dome=(a,t,h=0)=>{
          const x=Math.cos(a)*Math.sin(t),y=Math.cos(t),z=Math.sin(a)*Math.sin(t);
          return V(x*(1.49+h),y*(1.35+h),z*(1.59+h))
        };
        patch(body,armor,48,12,(a,u)=>dome(a*tau,u*pi*.52));
        const rim=(a,r,z)=>{
          const scallop=.023*Math.cos(10*a);
          return V((1.54+scallop+r)*Math.cos(a),z,(1.62+scallop+r)*Math.sin(a))
        };
        for(const [material,r1,r2,y1,y2] of [[pearl,-.49,.016,-.29,-.145],[bronze,.016,.086,-.145,-.076],[amber,.086,.084,-.076,.055],[pearl,.084,.024,.055,.113],[sea,.024,-.13,.113,.173]]){
          patch(body,material,80,1,(a,u)=>rim(a*tau,r1+u*(r2-r1),y1+u*(y2-y1)))
        }
        // Interlocking blue shields with a nacre lozenge on each outer arc.
        for(let row=0;row<2;row++){
          const count=row?10:5,lo=row?.922:.27,hi=row?1.461:.9;
          for(let j=0;j<count;j++){
            const center=tau*j/count;
            function shield(u,v,h){
              const x=2*u-1,side=1-.215*Math.pow(Math.abs(v*2-1),3);
              const a=center+pi/count*x*.963*side;
              const t=lo+(hi-lo)*v+.052*Math.abs(x)*(1-2*v);
              return dome(a,t,h+.09*(1-x*x)*Math.sin(pi*v))
            }
            // Each scute is a raised fan of enamel with a radial eye spot.
            const tones=row?[0x074275,0x1459ae,0x0dc8ce,0x148cef,0x172f78,0x071b5e,0x15226b]:
              [0x04315f,0x0ba6cd,0x46ffe9,0x147caa,0x074f98,0x093673,0x141650];
            const wash=[];
            const plate=patch(body,sea,8,6,(u,v)=>{
              const c=new T.Color(tones[Math.round(v*6)]);
              c.multiplyScalar((j%2?.92:1.17)*(.34+.68*Math.sin(u*pi)));
              wash.push(c.r,c.g,c.b);
              return shield(u,v,.037+Math.pow(Math.sin(u*pi),2)*.13*(1-v))
            });
            plate.geometry.setAttribute('enamel',new T.Float32BufferAttribute(wash,3));
            patch(body,row?surf:amber,8,2,(u,v)=>{
              const r=Math.abs(u*2-1),t=.432+.178*r+.364*v*(1-r);
              return shield(.088+u*.824,t,.071+.129*(1-.68*r*r)*(1-t))
            });
          }
        }
        // A pair of backward-leaning fins emerge from the shell ridge.
        // They share its transform even while the torso banks underwater.
        for(const side of [-1,1]){
          plume(body,side,[[.386,.967,.858,.858,0],[.491,.586,1.026,1.422,.107],
            [.592,.256,1.109,1.642,.132],[.718,-.13,1.094,1.704,.123],
            [.794,-.449,1.23,1.645,.089],[.811,-.692,1.377,1.625,.053],[.773,-.983,1.724,1.724,0]],
            [0x103189,0x0c255a,0x0b70b2,0x0dd7d7,0xb6ffda]);
        }
        // A soft, nearly round skull, broad cheeks and a short hooked bill.
        head.scale.set(1.264,1.167,1.132);
        // A round forehead tapers into a short, undercut muzzle.
        patch(head,skin,30,20,(u,v)=>{
          const theta=tau*u,t=pi*v,r=Math.sin(t),a=Math.cos(theta),h=Math.sin(theta);
          const z=.021-Math.cos(t),chin=h<0?1-.71*T.MathUtils.smoothstep(z,.08,.97):1;
          return V(1.011*a*r,.043+.921*h*r*chin,z)
        });
        profile(jaw,pearl,[[-1.079,.062,.015,.013],[-.725,-.023,.729,.416],[-.202,-.129,.974,.407],[.267,-.165,.895,.268],[.599,-.143,.729,.188],[.796,-.116,.467,.142],[.928,-.067,.011,.01]]);
        const grin=light(0x371333);
        throat=group(head,0,-.259,.204);
        profile(throat,grin,[[.056,-.071,0,0],[.31,-.183,.727,.188],[.604,-.212,.635,.227],[.736,-.221,.509,.195],[.85,-.132,.233,.119],[.891,-.034,.01,.01]]);
        ell(jaw,grin,0,.022,.573,.632,.092,.287);
        ell(jaw,coral,0,.077,.666,.379,.063,.178);
        for(const s of [-1,1]){
          const eye=group(head,s*.761,.176,.613);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*1.005;eye.rotation.z=s*.209;
          ell(eye,ink,0,.006,0,.387,.387,.142,cornea);
          ell(eye,lenses[1],-.021*s,.011,.04,.342,.344,.167,lensDome);
          const brow=group(head);brows.push(brow);
          sweep(brow,armor,s,[[.215,.284,.998,0],[.458,.377,.926,.071],[.767,.534,.641,.109],[.924,.591,.221,.095],[1.042,.511,-.171,0]]);
          sweep(brow,sea,s,[[.242,.363,.949,0],[.484,.515,.812,.117],[.756,.621,.471,.145],[.919,.622,.144,.096],[1.114,.589,-.24,0]]);
          sweep(brow,amber,s,[[.238,.382,.978,0],[.513,.538,.891,.052],[.791,.664,.508,.071],[.941,.682,.184,.044],[1.113,.589,-.168,0]]);
          // The rounded cheek rises into a natural smile at the hinge.
          sweep(head,pearl,s,[[0,-.155,.988,.122],[.29,-.139,.926,.142],[.603,-.184,.757,.118],[.872,-.159,.461,.085],[1.014,-.068,.104,.043],[1.052,.009,-.181,0]],.845);
          sweep(head,grin,s,[[0,-.317,1.186,.012],[.269,-.302,1.133,.027],[.447,-.273,1.034,.033],[.674,-.23,.874,.033],[.865,-.177,.611,.027],[.984,-.094,.281,0]]);
          sweep(head,reef,s,[[.791,-.214,.662,.019],[.967,-.116,.424,.062],[1.021,.136,.072,.152],[.992,.382,-.391,0]]);
          ell(head,sea,s*.127,-.037,1.09,.036,.026,.029).rotation.z=s*.48;
          for(let q=0;q<3;q++)ell(head,surf,s*(1.027+.055*q),-.115+.105*q,.346-.131*q,.056,.049,.056,new T.OctahedronGeometry());
          // Recurved temple fins crest like a breaking wave.
          plume(head,s,[[.231,.772,.432,.432,0],[.387,.473,.497,.812,.103],
            [.512,.047,.501,1.004,.142],[.521,-.307,.593,1.029,.127],[.544,-.707,.636,.955,.09],
            [.548,-1.012,.793,.958,.063],[.518,-1.341,1.222,1.222,0]],tide);
          for(let j=0;j<2;j++)legs.push(group(body));
          sweep(head,reef,s,[[.965,.232,-.201,0],[.789,.304,-.546,.111],[.441,.137,-.859,.127],[0,.109,-.974,.091]]);
          sweep(head,edge,s,[[.918,.121,-.29,0],[.781,.253,-.601,.047],[.417,.066,-.926,.05],[0,.059,-1.029,.036]]);
          for(let j=0;j<3;j++)ell(head,surf,s*(.672-.19*j),.055-.066*j,-.738-.113*j,.051,.061,.046,new T.OctahedronGeometry());
          // Paired crescent fins animate independently from the skull.
          const ear=group(head,s*.891,.091,-.231);ears.push(ear);
          // A luminous nacre button joins the outer gill to the cheek.
          ell(ear,amber,s*.169,.039,-.073,.123,.18,.168,new T.IcosahedronGeometry());
          ell(ear,surf,s*.254,.052,-.056,.078,.122,.104,new T.IcosahedronGeometry());
          const tips=[[.84,1.204,-1.384],[.892,.442,-1.586],[.653,-.327,-1.126]];
          for(const [x,y,z] of tips){
            sweep(ear,sea,s,[[0,0,0,.12],[x*.618,y*.35,z*.588,.081],[x*.84,y*.714,z*.864,.057],[x,y,z,0]])
          }
          for(let q=0;q<2;q++){
            const a=tips[q],b=tips[q+1];
            function web(u,v){
              const swell=Math.sin(pi*u),d=v*(1-.268*swell*v);
              return V(s*((a[0]*(1-u)+b[0]*u)*d+.071*Math.sin(v*pi)),(a[1]*(1-u)+b[1]*u)*d-.117*Math.sin(v*pi),(a[2]*(1-u)+b[2]*u)*d)
            }
            patch(ear,q?lagoon:jade,8,6,web);
            patch(ear,pearl,8,1,(u,v)=>web(u,.826+.174*v).add(V(.016*s,0,.007)));
          }
        }
        profile(head,pearl,[[.807,-.147,.111,.099],[.972,-.151,.468,.175],[1.103,-.184,.323,.146],[1.167,-.205,.197,.095],[1.213,-.286,.021,.026]]);
        // The main fin rises in an S curve. The white waterfall
        // edge echoes the surf markings on the cheek fins and flukes.
        plume(head,1,[[0,.825,.51,.51,0],[0,.684,.526,.981,.124],[0,.391,.531,1.411,.204],
          [0,.01,.574,1.649,.228],[0,-.234,.69,1.732,.192],[0,-.58,.921,1.658,.134],
          [0,-.89,.989,1.514,.102],[0,-1.089,1.131,1.52,.069],[0,-1.37,1.751,1.751,0]],tide);
        ell(head,amber,0,.568,.822,.207,.246,.12,new T.OctahedronGeometry());
        ell(head,surf,0,.571,.901,.141,.163,.087,new T.OctahedronGeometry());
        // A flexible peduncle and a forked caudal fin for swimming.
        fan=group(body,0,-.203,-1.227);
        sweep(fan,reef,1,[[0,0,0,.413],[0,-.27,-.703,.316],[0,-.191,-1.361,.232],[0,.186,-1.748,.173],[0,.377,-1.894,.1]]);
        sweep(fan,pearl,1,[[0,-.31,-.24,0],[0,-.531,-.829,.106],[0,-.392,-1.36,.08],[0,.064,-1.818,0]]);
        for(const side of [-1,1]){
          plume(fan,side,[[0,-1.366,-.146,-.146,0],[.063,-1.669,-.115,.332,.151],
            [.279,-1.884,-.149,.497,.19],[.539,-2.266,-.035,.377,.114],[.808,-2.684,.001,.001,0]],tide);
          plume(fan,side,[[.023,-1.556,.124,.124,0],[.105,-1.8,.159,.559,.161],[.202,-1.994,.289,1.041,.144],
            [.246,-2.187,.651,1.197,.116],[.273,-2.431,.983,1.292,.077],[.268,-2.671,1.198,1.367,.043],[.212,-2.819,1.596,1.596,0]],tide);
        }
      }
      const stride=[],chest=group(body,0,0,0);
      // Tapered trunk, solid breastplate and paired articulated limbs.
      const trunk=group(chest);trunk.rotation.x=-pi/2;
      if(fire){
        // A continuous S-shaped neck runs into the nape under the pivot.
        profile(trunk,skin,[[-.701,.016,.063,.037],[-.462,.012,.706,.606],[-.055,.016,.906,.744],[.358,.016,.971,.781],[.812,.02,1.013,.699],[1.126,.013,.774,.598],[1.377,-.084,.527,.471],[1.717,-.231,.426,.438],[2.019,-.48,.422,.387],[2.234,-.681,.237,.157]]);
      }else profile(trunk,skin,[[-.68,.02,.01,.01],[-.45,.03,.652,.524],[.04,0,.816,.63],[.57,0,.941,.648],[.92,-.09,.718,.521],[1.31,-.283,.43,.331],[1.51,-.39,.13,.12]]);
      const breast=mat(fire?0xffcc72:0xffedbd);
      const collar=mat(fire?0x8f1834:0x183d8b);
      if(ground)trunk.scale.set(lynx?.958:1.15,lynx?1.064:1.072,lynx?1.11:.947);
      const bib=group(chest,0,.043,ground?.028:0);bib.rotation.x=-pi/2;
      if(fire){
        profile(bib,breast,[[-.716,-.21,.123,.065],[-.471,-.451,.496,.286],[-.074,-.531,.644,.324],[.392,-.547,.673,.324],[.83,-.495,.599,.303],[1.166,-.457,.41,.236],[1.528,-.448,.308,.211],[1.824,-.596,.316,.233],[2.038,-.757,.238,.164]]);
      }else profile(bib,breast,[[-.706,-.236,.133,.061],[-.431,-.441,.476,.237],[.069,-.451,.611,.324],[.48,-.445,.649,.313],[.88,-.41,.541,.258],[1.21,-.321,.292,.164],[1.46,-.274,.07,.061]]);
      if(fire){
        for(const side of [-1,1]){
          // Inlaid breast plates contour the keel. Tapered colored scales
          // wrap over the shoulder blades without a separate armor joint.
          sweep(chest,collar,side,[[0,.657,.886,.051],[.393,.818,.712,.119],[.693,1.005,.451,.155],[.642,1.173,-.106,.11],[.487,1.374,-.497,0]]);
          sweep(chest,gold,side,[[0,.651,.95,.031],[.318,.758,.885,.051],[.572,.914,.706,.048],[.749,1.067,.44,0]]);
          for(let j=0;j<3;j++){
            const y=.318-j*.246,z=[.879,.87,.84][j];
            sweep(chest,edge,side,[[0,y-.057,z,.019],[.306,y+.003,z-.031,.027],[.559,y+.128,z-.122,0]]);
          }
          for(let j=0;j<2;j++){
            const y=.412-.275*j;
            sweep(chest,collar,side,[[.566,y-.134,.717,0],[.841,y,.439,.114],[.948,y+.19,.033,.096],[.846,y+.471,-.442,0]]);
          }
        }
      }else if(ground){
        for(const s of [-1,1]){
          sweep(chest,armor,s,[[0,.461,.813,.072],[.334,.603,.773,.177],[.627,.817,.574,.204],[.798,1.034,.044,.209],[.598,1.278,-.526,0]]);
          sweep(chest,edge,s,[[0,.432,.927,.034],[.436,.642,.934,.067],[.783,.836,.653,.094],[.924,.999,.182,0]]);
          for(let j=0;j<2;j++)sweep(chest,armor,s,[[.386,.147-.218*j,.709,0],[.714,.283-.211*j,.491,.124],[.832,.357-.21*j,.078,.103],[.791,.587-.226*j,-.352,0]])
        }
        ell(chest,armor,0,.548,.814,.258,.29,.184,new T.OctahedronGeometry());
        ell(chest,lynx?glow:gold,0,.551,.921,.162,.197,.167,new T.OctahedronGeometry());
        for(const s of [-1,1]){
          sweep(chest,lynx?edge:gold,s,[[0,.168,.84,.027],[.287,.256,.791,.037],[.476,.392,.653,0]]);
          sweep(chest,armor,s,[[0,.083,.847,.014],[.284,.161,.791,.028],[.481,.274,.668,0]]);
        }
      }else for(const s of [-1,1]){
        sweep(chest,collar,s,[[0,.473,.698,.115],[.344,.608,.642,.176],[.623,.8,.432,.219],[.726,.992,.071,.163],[.711,1.211,-.381,0]]);
        sweep(chest,fire?gold:edge,s,[[0,.511,.801,.056],[.344,.65,.784,.067],[.676,.842,.587,.07],[.804,1.072,-.06,0]]);
        // Pair of tapered abdominal scutes below the breast collar.
        for(let k=0;k<2;k++){
          const h=.162-k*.248,z=.805-.042*k;
          sweep(chest,fire?gold:bone,s,[[0,h-.048,z,.033],[.226,h+.011,z-.041,.041],[.45,h+.144,z-.172,.027],[.581,h+.244,z-.331,0]])
        }
        sweep(chest,breast,s,[[0,.443,.831,.052],[.47,.693,.691,.05],[.867,.987,.304,0]]);
        for(let n=0;n<2;n++)sweep(chest,fire?edge:collar,s,[[.526,.305-.253*n,.563,.014],[.759,.377-.28*n,.42,.109],[.936,.448-.273*n,.135,.079],[.983,.635-.32*n,-.266,0]]);
      }
      if(i===1){
        ell(chest,collar,0,.592,.771,.269,.303,.124,new T.OctahedronGeometry());
        ell(chest,glow,0,.603,.859,.145,.226,.077,new T.OctahedronGeometry());
      }
      for(const s of [-1,1]){
        const thigh=group(body,s*(fire?.611:.531),-.157,0),shin=group(thigh,0,-.54,.285);
        const foot=group(shin,0,-.592,.115);
        thigh.rotation.order='ZXY';
        stride.push({thigh,shin,foot});
        if(fire)sweep(thigh,skin,s,[[0,.39,-.106,.227],[.066,.067,.04,.457],[.104,-.212,.17,.439],[.077,-.444,.279,.364],[.041,-.578,.287,.264]]);
        else sweep(thigh,skin,s,[[0,.34,-.06,.282],[.086,.02,.087,.419],[.085,-.345,.236,.358],[.04,-.587,.287,.26]]);
        sweep(shin,skin,s,[[.05,.13,0,.248],[.084,-.21,-.162,.25],[.092,-.546,-.095,.209]]);
        ell(shin,armor,s*.087,-.176,-.058,.312,.259,.301);
        if(!fire){
          ell(foot,ground?armor:skin,s*.09,0,0,.364,.212,.498);
          if(ground){
            sweep(shin,armor,s,[[.076,.022,.079,.239],[.079,-.145,-.059,.308],[.087,-.389,-.136,.268],[.084,-.549,-.092,.222]]);
            sweep(shin,edge,s,[[.086,-.328,-.124,.297],[.084,-.396,-.135,.279]]);
            for(let j=-1;j<2;j++)ell(foot,lynx?bone:armor,s*(.102+j*.213),.012,.365,.154,.164,.181)
          }
          for(let j=-1;j<=1;j++)sweep(foot,bone,s,[[.102+j*.196,.02,.213,.118],[.105+j*.228,-.022,.443,.092],[.114+j*.257,-.111,.665-.1*Math.abs(j),0]]);
        }

      }
      head.position.y=fire?2.128:1.592;
      head.scale.multiplyScalar(fire?.925:.893);
      if(fire){
        for(let j=0;j<2;j++){paws[j].position.set((j?1:-1)*.766,.816,.018);paws[j].scale.set(1.341,1.659,1.56);wings[j].position.set((j?1:-1)*.47,1.001,-.463)}
      }else if(!ground){
        for(const m of body.children.slice())if(m.isMesh)carapace.add(m);
        const lagoon=mat(0x164ab3),sea=mat(0x143f8b),amber=mat(0xffc44e),surf=light(0x76fff3);
        carapace.position.set(0,.305,-.473);carapace.rotation.x=-.845;carapace.scale.set(.955,.958,.96);
        for(let j=0;j<4;j++){
          const l=legs[j];if(j%2===0){l.visible=false;continue}
          const s=j===1?-1:1;
          l.position.set(s*.773,.706,.116);l.scale.set(1.019,1.282,1.106);
          // The shoulder scute roots the flipper at the edge of its shell.
          sweep(l,lagoon,s,[[.025,.246,0,.062],[.204,.303,-.026,.217],[.408,.281,-.047,.231],[.673,.241,-.05,.093]],.665);
          sweep(l,amber,s,[[.087,.341,.014,0],[.336,.469,-.021,.048],[.502,.418,-.039,.043],[.763,.289,-.065,0]]);
          // Overlapping cuffs follow the skinned flipper through the full stroke.
          sweep(l,skin,s,[[-.206,0,0,.16],[.079,.011,0,.381],[.376,.008,.03,.391],[.766,-.043,-.054,.285],[1.079,-.047,-.06,.337],[1.346,-.091,-.092,.32],[1.589,-.112,-.121,.042]],.895);
          sweep(l,sea,s,[[.67,.008,-.03,.291],[.793,.011,-.046,.37],[.986,.006,-.082,.399],[1.167,-.019,-.09,.346]],.893);
          sweep(l,amber,s,[[.886,.005,-.073,.458],[1.039,.006,-.083,.444]],.88);
          sweep(l,armor,s,[[.446,.119,.267,0],[.756,.184,.337,.09],[.904,.196,.311,.108],[1.232,.178,.216,0]]);
          ell(l,surf,s*.814,.178,.402,.131,.095,.088,new T.OctahedronGeometry());
          plume(l,s,[[.411,.097,.173,.235,.042],[.642,-.088,.224,.461,.114],[.798,-.286,.195,.566,.139],
            [1.044,-.538,.229,.528,.091],[1.203,-.928,.478,.478,0]],
            [0x042264,0x1151a2,0x017ebe,0x0acbc7,0x79fffa]);
          sweep(l,surf,s,[[.488,.337,.042,0],[.747,.471,-.198,.054],[1.182,.487,-.802,0]]);
          for(let n=-1;n<=1;n++){
            const z=n*.202-.092;
            sweep(l,bone,s,[[1.351,.013,z,.122],[1.559,-.018,z+.016*n,.096],[1.76-.068*Math.abs(n),-.107,z+.028*n,0]])
          }
        }
        for(let j=0;j<2;j++){
          const {shin,foot}=stride[j],s=j?1:-1;
          sweep(shin,edge,s,[[.036,-.078,.178,.031],[.139,-.167,.226,.067],[.369,-.157,.122,.056],[.421,-.056,-.197,0]]);
          sweep(foot,edge,s,[[.267,.066,-.249,.055],[.396,.114,-.08,.071],[.414,.076,.111,.047],[.342,.032,.331,0]]);
        }
        fan.scale.setScalar(.952);
        ell(carapace,amber,0,1.335,0,.542,.112,.521);
        ell(carapace,armor,0,1.405,0,.436,.133,.424);
        for(const s of [-1,1]){
          sweep(carapace,edge,s,[[.071,1.553,s*.042,.065],[.209,1.535,s*.166,.086],[.273,1.507,s*(-.145),.098],[.055,1.48,s*(-.301),.075],[-.097,1.453,s*(-.365),0]]);
        }
        ell(carapace,surf,0,1.561,0,.086,.082,.118,new T.OctahedronGeometry());
      }
      // Warm scale edges on the forearms.
      if(fire)for(const side of [-1,1]){
          const arm=paws[side>0?1:0];
          plume(arm,side,[[.125,.314,.073,.156,.04],[.274,.126,-.029,.342,.246],[.346,-.119,-.044,.369,.284],
            [.428,-.354,.069,.337,.139],[.561,-.619,.287,.287,0]],
            [0x57102c,0xb31827,0xef3921,0xff8d20,0xffcd43]);
          sweep(arm,armor,side,[[.013,.176,.334,0],[.221,.27,.154,.11],[.353,.302,-.061,.099],[.471,.304,-.524,0]]);
          sweep(arm,gold,side,[[.037,.219,.329,0],[.231,.354,.118,.041],[.414,.351,-.167,0]]);
          sweep(arm,armor,side,[[.455,-.425,-.012,.208],[.471,-.443,.172,.267],[.469,-.418,.296,.26],[.452,-.413,.347,.238]]);
          sweep(arm,collar,side,[[.619,-.351,.336,0],[.704,-.393,.148,.124],[.694,-.315,-.029,.079],[.758,-.195,-.262,0]]);
          sweep(arm,gold,side,[[.472,-.438,.236,.286],[.466,-.431,.299,.281]]);
          plume(arm,side,[[.377,.091,-.206,-.131,.039],[.529,-.093,-.289,-.021,.148],
            [.623,-.226,-.286,.017,.109],[.723,-.409,-.173,.039,.081],[.791,-.536,.127,.127,0]],
            [0x46112d,0x871329,0xe12319,0xf86a1c,0xffc949]);
      }
      // Give both silhouettes an ink edge, two light bands and a coloured rim.
      for(const side of [-1,1]){
        if(fire){
          const {thigh,shin,foot}=stride[side>0?1:0];
          sweep(thigh,edge,side,[[.099,.242,.202,.145],[.278,-.012,.224,.222],[.245,-.261,.33,.187],[.169,-.515,.472,0]]);
          sweep(thigh,collar,side,[[.313,.185,.387,.043],[.484,.01,.258,.07],[.469,-.19,.101,.047],[.292,-.379,-.024,0]]);
          sweep(shin,armor,side,[[.087,.078,.05,.251],[.076,-.225,-.082,.267],[.07,-.519,.033,.244]]);
          sweep(shin,gold,side,[[.08,-.241,-.066,.311],[.09,-.303,-.048,.296]]);
          ell(foot,skin,side*.09,.021,.129,.478,.241,.601);
          sweep(foot,edge,side,[[.02,.164,.077,.089],[.308,.148,.114,.103],[.437,.046,.142,0]]);
          for(let j=-1;j<=1;j++)sweep(foot,bone,side,[[.078+j*.245,.062,.384,.137],[.1+j*.265,-.016,.558,.139],[.122+j*.284,-.171,.907-.122*Math.abs(j),0]]);
        }
      }
      consolidate(body);
      // Keep the eyelids, cheek contours and muzzle intact in mobile WebGL.
      // These are already welded per joint, so they add no draw calls.
      head.traverse(o=>{if(o.isMesh)o.geometry.userData.facial=true});
      const flex=fire?serpent(body):null;
      const paint=inkLight.clone();
      body.traverse(o=>{if(o.material===inkLight)o.material=paint});
      const ease=T.MathUtils.smoothstep;
      const membrane=sails.map((sail,j)=>bindBend(sail,0,1,j?.68:-.68,.02,(x,y,z)=>ease(Math.abs(x)-.14*z,.37,2.02)));
      const curl=fire?null:bindBend(fan,1,2,.38,-1.16,(x,y,z)=>ease(y-.29*z,.26,1.64));
      const wrists=(fire?paws:[legs[1],legs[3]]).map((arm,j)=>fire?
        bindBend(arm,1,2,-.34,.445,(x,y,z)=>ease(z,.334,.665)):
        bindBend(arm,0,1,j?1.07:-1.07,0,(x,y,z)=>ease(Math.abs(x),.95,1.52)));
      const shade=contactShadow();
      let halo = ring(scene, 1.47, 0.06, glow, 0.055);
      const lamp = new T.PointLight(tones[i], 8, 5);
      g.add(lamp);
      lamp.position.set(0, 1.3, 1.6);
      const wear=buildWear({i,head,chest,stride,carapace,paint});
      return {wear,carapace,throat,hip:V(),ankle:V(),counter:new T.Quaternion(),paint,membrane,curl,wrists,brows,spine:fire?restSpine.map(p=>p.clone()):null,stride,chosenAt:-2000,fan,ears,paws,eyes,sails, flex,age:10,duration:0,impact:10,
        g,
        i,
        body,
        head,
        jaw,
        wings,
        legs,
        tail,

        shade,
        halo,
        skin,
        glow,
        lamp,
        v: V(),
        pos: g.position,
      };
    }
    let pick = 0,
      mode = "solo",
      active = false,
      paused = false,
      ended = false,
      time = 0,
      clock = 0,
      shake = 0,
      player,
      enemy,
      notice = 0,
      wins = [0, 0],
      audio,
      sound = true;
    try {
      wins = JSON.parse(localStorage.getItem("riftWins")) || wins;
    } catch {}
    function tone(hz, to, dur, type = "sine", vol = 0.065) {
      if (!audio || !sound) return;
      let o = audio.createOscillator(),
        a = audio.createGain(),
        t = audio.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(to, t + dur);
      a.gain.setValueAtTime(Math.max(.0001,vol*Number($("effectsVol").value)/100), t);
      a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(a).connect(audio.destination);
      o.start();
      o.stop(t + dur);
    }
    function unlock() {
      try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        audio.resume();
      } catch {}
    }
    $("sound").onclick = () => {
      unlock();
      sound = !sound;
      $("sound").textContent = "SFX " + (sound ? "ON" : "OFF");
      tone(420, 820, 0.12);
    };
    const restSpine = new T.CatmullRomCurve3([
          V(0, .19, -.068),
          V(.02,-.21,-.49),
          V(.088,-.4,-.87),
          V(.118,-.634,-1.23),
          V(.092,-.748,-1.64),
          V(-.02,-.811,-2),
          V(-.29,-.88,-2.43),
          V(-.54,-.81,-2.96),
          V(-.636,-.59,-3.52),
          V(-.42,-.38,-4.16),
          V(.15,.15,-4.86),
        ]).getPoints(52);
    function animate(b, dt) {
      let { g, pos, body, head, jaw, legs, wings, tail } = b,
        t = (round&&state.phase==='over'?performance.now()/1000:time) + b.i * 2,
        speed = Math.min(10,b.v.length()), m = Math.min(1,speed/6),
        fl = !b.i&&b.flying ? 1 : 0;

      // Attacks are evaluated from authoritative phase and elapsed time. No
      // joint integrates a rotation, so a skipped frame cannot accumulate drift.
      // Ground species share Aquoro’s non-winged forelimb rig. Only Aquoro
      // responds to swim inputs, and only Vulkar can enter a flight pose.
      const ground=b.i>=2,lynx=b.i===2,water=!!b.i,swim=b.i===1&&!!b.swim;
      const injured=b.hp<=0&&!b.victoryPose,alive=!!round&&!round.rest&&!injured&&state.phase==='fight';
      const k=b.move;let u=Math.min(1,b.age/(b.duration||1));
      const curve=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
      const windowed=(a,peak,end)=>curve(u,a,peak)*(1-curve(u,peak,end));
      const seat=actors.indexOf(b),fighter=round?.players[seat];
      // Only event 2 confirms that a pending cut made it to contact. Dodge,
      // dive and a heavy hit can cancel the windup without emitting that event.
      if(k===2&&u<1&&fighter){
        const resolved=round.events.some(e=>e.i===seat&&e.k===2&&round.t-e.t<=12);
        if(!alive||(!fighter.cut&&!resolved))b.duration=0;
        else if(!resolved)b.age=Math.min(b.age,.099);
        else b.age=Math.max(.1,b.age);
        u=b.duration?Math.min(1,b.age/b.duration):1
      }
      const free=alive&&!b.evade&&(!fighter?.dive||fighter.exposed);
      const cut=free&&k===2&&b.age<b.duration,heavy=free&&k===5&&u<1,quick=free&&k===1&&u<1;
      if(b.launches)for(const id of b.launches.keys()){
        if(!round||!round.shots.some(s=>s.id===id))b.launches.delete(id)
      }
      if(!round||!alive)b.sustain=0;
      const charge=alive&&b.wind?curve(1-b.wind/(water?15:17),0,.93):0;
      // A cut connects at 3/30 seconds. Wind the shoulder back, pass contact
      // at u=.233, then let the arm and spine finish their arc.
      const reach=cut?windowed(.07,.246,.65):0,windBack=cut?windowed(0,.108,.234):0;
      const cross=cut?windowed(.19,.433,.99):0;
      const release=heavy?windowed(0,.18,.72):0;
      const settle=heavy?windowed(.26,.53,1):0;
      const spit=quick?windowed(0,.135,.49):0,returnHead=quick?windowed(.077,.386,.93):0;
      const channel=free&&b.jet?1:0;
      b.sustain=T.MathUtils.lerp(b.sustain||0,channel,1-Math.exp(-dt*(channel?31:19)));
      const jet=b.sustain,jetPulse=jet*Math.cos(12*pi*time);
      const pull=.9*windBack+(heavy?1-curve(u,0,.2):charge)+.27*returnHead;
      const strike=Math.min(1,.82*release+.64*reach+.75*spit+.93*jet);
      const twist=(water?-1:1)*(.87*cross+.22*reach-.62*windBack);
      const thrust=.43*reach-.36*windBack+.17*cross+.52*release-.43*pull+.43*spit-.24*returnHead;
      const hurt=injured?0:Math.min(1,b.hit*5);
      const recoil=injured?0:hurt*.68+(b.impact<.28&&!b.blocked?Math.sin(b.impact*pi/.28)*.37:0);
      const brace=Math.min(1,charge+settle*.32+.66*jet+windBack);
      // Use travelled distance and local heading. Moving backward now
      // reverses foot travel, while strafing places a foot out to the side.
      const blend=T.MathUtils.lerp,poseRate=1-Math.exp(-dt*13);
      const flight=b.air=blend(b.air||0,fl,poseRate);
      const swimPhase=b.paddle=blend(b.paddle||0,swim?1:0,poseRate);
      const drift=b.wade=blend(b.wade||0,b.afloat?1:0,1-Math.exp(-dt*9));
      const afloat=Math.max(flight,swimPhase,drift);
      const contactTime=b.shoreAge??10;
      const land=contactTime<.46&&b.splash!==3?Math.sin(pi*curve(contactTime,0,.46))*(b.splash===1?.51:1):0;
      const starting=fl*(1-flight);
      const arrival=round&&state.phase==='intro'?Math.max(0,1-Math.abs((state.remaining-(seat?2660:3550))/520)):0;
      const spring=arrival*arrival;
      const pivot=b.turn||0;
      const move=alive&&!b.evade?m:0;
      const stepping=move*(1-.6*brace)*(1-afloat);
      const heading=g.rotation.y,c=Math.cos(heading),s=Math.sin(heading);
      const forward=(b.v.x*s+b.v.z*c)/Math.max(1,b.v.length());
      const across=(b.v.x*c-b.v.z*s)/Math.max(1,b.v.length());
      const stride=b.stridePhase=((b.stridePhase||0)+dt*speed*1.88*(move>0?1:0))%tau;
      const lean=b.evade?Math.sin(pi*Math.min(6,b.evade)/6):0;
      const bank=(b.bank||1)*lean;
      const stroke=b.stroke=((b.stroke||0)+dt*(4.8+4.1*m))%tau;
      // A stronger power stroke and a slower, folded recovery stroke.
      const beat=t*8.62, wave=Math.sin(stroke),flap=Math.sin(beat+.26*Math.sin(beat));
      const drawWing=flight*(.5+.5*Math.cos(beat));
      const kick=(b.jet?1:0)*Math.pow(Math.max(0,Math.sin(time*12*pi)),3);
      const follow=heavy?windowed(.37,.68,1):0;
      const snapBack=quick?windowed(.286,.591,1):0;
      const crest=water&&fighter?.crest?charge+release:0;
      const recoilPulse=jet*Math.sin((water?8:5)*pi*t);
      const breath=Math.sin(t*(b.hp<28?5.2:2.7));
      body.position.z=-.087*kick-.11*land+.29*thrust-.29*recoil-(water?.18:.05)*jet-.051*jetPulse;
      body.rotation.y=-.19*pivot+twist+stepping*.114*Math.sin(stride)+recoil*.21
        +(water?1:-1)*(.174*spit-.138*snapBack)+.09*wave*swimPhase-.24*bank;
      body.position.y=1.451-.17*starting-.22*land-.17*spring+.04*breath+stepping*(.054*Math.sin(2*stride)-.055)+.225*release-.274*pull-.14*settle-.095*jet
        +.129*flight*Math.sin(8.62*t-1.07)+.077*follow+.026*recoilPulse;
      b.roll=b.victoryPose?0:T.MathUtils.lerp(b.roll||0,injured?(water?-1.21:1.46):0,1-Math.exp(-dt*6));
      body.rotation.z=b.roll-.095*pivot*(1+flight)+.17*twist+.12*recoil-.092*stepping*across-.27*flight*across*m
        +.048*stepping*Math.sin(stride)+.059*jet*Math.sin(t*5);
      body.rotation.x=stepping*(.083+.049*forward)-.216*recoil+flight*(.185+.138*m*forward)-.149*crest;
      head.rotation.x=.049*Math.sin(2*t)-.12*recoil;
      const blink=Math.max(0,1-Math.abs((t+1.65)%4.8-2.4)*9);
      const focus=Math.min(1,.69*strike+.93*charge+.39*jet+.46*lean);
      b.eyes.forEach((eye,j)=>{
        const sign=j?1:-1;
        eye.scale.y=injured?.052:Math.max(.045,1-.957*blink-.56*recoil-(water?.224:.275)*focus);
        eye.rotation.z=sign*((lynx?.362:b.i===3?.136:water?.182:.296)+.113*focus-.057*blink);
        const brow=b.brows[j];
        brow.rotation.z=sign*(.139*focus-.116*recoil-.061*blink);
        brow.position.y=-.112*focus+.116*recoil-.016*blink+.03*Math.sin(t*2.1+j);
        brow.position.z=.025*focus-.024*recoil
      });
      head.rotation.y=.34*pivot+.093*Math.sin(1.7*t)*(1-strike)-.128*stepping*across;
      wings.forEach((wing,j)=>{
        const side=j?1:-1;
        const beat=blend(.076*Math.sin(t*3),.63*flap,flight);
        wing.rotation.z=side*(.473-.466*flight+beat+.21*recoil+.27*charge-.455*release+.16*jet+.092*follow)+.331*bank;
        wing.rotation.y=side*(.584-.402*flight+.187*windBack-.22*release+.41*recoil+.26*lean+.074*spit);
        wing.scale.x=.889+.147*flight+.132*charge-.187*drawWing+.12*land;
        wing.rotation.y+=side*(drawWing*.18+.22*drift-.25*land);
        wing.rotation.z+=side*(-.35*land+.27*drift-.33*starting+.29*spring);
        b.sails[j].rotation.y=side*(.28*drawWing-.08*land+.108*drift*wave);
        wing.rotation.x=.118*flight*Math.cos(t*8.62)-.162*release+.119*settle+.074*(1-flight)*breath;
        b.sails[j].rotation.z=side*(-.162+blend(.05*Math.sin(t*3-1.1),.284*Math.sin(t*8.62-1.1),flight)+.184*charge-.206*release);
        // The outer fingers trail both the leading edge and the wrist.
        b.membrane[j](side*(-.091+.061*Math.sin(t*3-2.1)+flight*.401*Math.sin(t*8.62-2.08)
          -.257*charge+.333*release-.202*settle-.179*lean))
      });
      if (!b.i) {
        const path=b.spine;
        path.forEach((p,j)=>{
          p.copy(restSpine[j]);
          p.x+=(.012*drift*Math.sin(4*t-j*.16)-.017*pivot)*j+Math.sin(t*2.6+.176*Math.sin(stride)-j*.157)*j*.013+j*.019*twist+.011*j*bank-.014*j*reach;
          p.y+=(.16*drift*Math.sin(stroke-j*.17)+.29*land)*(j/52)+flight*.31*Math.sin(j*.25-t*4)*(j/52)+.05*Math.cos(j*.23-t*3)
            +(.33*pull+.43*settle+.32*lean+.224*jet)*(j/52)
        });
        const spineFrame=b.spineFrame??(b.spineFrame=new T.Matrix4());
        b.flex(path);tail.forEach((joint,j)=>{
          joint.position.copy(path[j*2]);
          joint.quaternion.setFromRotationMatrix(spineFrame.lookAt(path[j*2],path[j*2+2],joint.up))
        })
      }
      const enemy=b.foe?.pos;
      const elevation=alive&&enemy?Math.atan2(enemy.y-pos.y-1.16,Math.max(2.3,Math.hypot(enemy.x-pos.x,enemy.z-pos.z))):0;
      const aimWeight=alive?Math.max(.41,spit,jet):0;
      // Vulkar lifts the muzzle as both wings open, Aquoro draws its forefins
      // inward before shoving an advancing wave away from its chest.
      const lift=water?.08*pull:-.31*pull;
      body.rotation.x+=lift+(water?.21:.36)*release+.16*reach-.076*jet+.05*settle;
      head.rotation.x+=-.48*aimWeight*elevation-.124*pull+.13*release+.084*spit-.079*returnHead+.031*jetPulse;
      head.rotation.x+=-.152*flight-.088*stepping*forward+.09*snapBack-.11*follow-.098*crest;
      head.rotation.y-=.73*twist+.142*(water?1:-1)*(spit-snapBack);
      head.position.y=(water?1.592:2.128)+.035*breath-.045*charge+.056*release+.029*recoilPulse;
      head.position.z=(water?1.062:.76)+.191*thrust+.06*jet-.1*recoil;
      jaw.rotation.x=.032+.026*breath+.32*strike+.08*pull+.25*release+.16*spit+.064*recoil;
      if(b.fan)b.fan.rotation.set(.075*Math.sin(t*4)+thrust*.33,.23*Math.sin(t*3.3)-twist*.64,0);
      const champion=round&&state.phase==='over'&&round.winner!==2&&actors[round.winner]===b&&b.victoryPose!==false;
      if(injured&&b.i){head.position.z=.47;head.rotation.x=.61;body.rotation.x=.33}
      const preview=!round||champion;
      const selected=champion||preview&&pick===b.i;
      const hello=selected?Math.max(0,1-(performance.now()-b.chosenAt)/1120):0;
      const bounce=champion?0:Math.sin(pi*hello);
      const glance=preview?(b.i?1:-1)*(selected?.294:.18):0;
      head.rotation.y+=glance;
      if(preview){
        b.brows[water?0:1].position.y+=.043+.083*bounce;
        b.eyes[water?0:1].scale.y*=1-.126*bounce
      }
      head.rotation.z=preview?(b.i?1:-1)*(.048*Math.sin(2*t)+.17*bounce):0;
      head.rotation.x+=preview?-.052-.087*bounce:0;
      body.position.y+=.136*bounce;
      jaw.rotation.x+=bounce*(b.i?.28:.19);
      b.ears.forEach((ear,j)=>{
        const side=j?1:-1;
        ear.rotation.z=side*(.073*Math.sin(t*3+j*.54)+.31*bounce*Math.sin(hello*11)-.27*strike+.17*charge-.23*lean);
        ear.rotation.y=side*(.118*wave*swimPhase+.147*jet+.172*recoil-.21*bounce);
        ear.rotation.x=water?.125*Math.sin(t*4+j)+.24*swimPhase-.25*charge+.18*release:
          -.098*flap*flight+.062*breath+.23*charge-.17*release;
        ear.scale.z=1+(water?.084:.137)*charge-.081*lean+.044*jet;
        const swipe=j===0?.583*windBack-.46*reach+.33*cross:0;
        b.wrists[j]((water?side:1)*(.08*Math.sin(t*3+j)+.24*charge+.24*jet+swipe-.31*release+.16*follow
          +.38*swimPhase*Math.sin(stroke-1.1)-.247*bounce))
      });
      b.paws.forEach((paw,j)=>{
        const side=j?1:-1,lead=j===0;
        // Lead with the close claw, then open the shoulders on release.
        const guard=(1-strike)*(1-afloat)*(1-lean);
        paw.rotation.x=guard*(lead?.068:-.349)+.09*Math.sin(t*3+j)+.43*flight+.19*lean-.15*spit+.18*snapBack-.18*strike-.35*bounce-.55*pull+.46*release-.29*jet-(lead?.104*reach:0);
        // The lead claw begins on -X. Positive yaw brings its tip forward.
        paw.rotation.y=-side*(.31*charge-.4*release)+(lead?.548*reach+.656*cross-.642*windBack:.35*reach);
        paw.position.z=lead?.478*reach+.217*cross-.163*windBack:.134*guard;
        paw.scale.z=1.56+(lead?.558*reach+.217*cross:0);
        paw.rotation.z=side*(.16*Math.sin(t*2)+.49*bounce+.52*charge+.21*jet+(lead?.45*windBack-.21*cross:0))
      });
      wings.forEach((wing,j)=>wing.rotation.z+=(j?1:-1)*bounce*.24);
      if(water)legs.forEach((l,j)=>{
        if(!(j%2))return;
        const side=j===1?1:-1;
        const swimSweep=.16+.429*wave,guard=.708+side*.121*(1-strike)-.572*pull-.84*release-.374*jet-.413*spit;
        l.rotation.z=side*(blend(guard,swimSweep,swimPhase*(1-strike))-.213*crest+.167*snapBack+.068*recoilPulse);
        l.rotation.x=.51*stepping*Math.sin(stride-side*1.57)+.31*swimPhase*Math.cos(stroke)-.172*jet;
        l.rotation.y=side*(.813+.371*stepping*Math.sin(stride-side*1.57)+.582*charge+.762*release-.183*jet
          -.264*settle+.261*spit+.446*swimPhase*Math.cos(stroke)-.213*lean);
        if(j===1){
          l.rotation.z-=1.3*bounce+1.27*windBack+.97*reach;
          l.rotation.y+=.719*reach+.963*cross-.85*windBack;
          l.position.z=.116+.238*reach+.174*cross-.136*windBack;
          l.scale.x=1.019+.214*reach
        }
      });
      // The simulation already lowers the root by 1.6 on a dive. Tread
      // more upright along the sloping bank, easing back into a horizontal
      // stroke in deep water. This changes the rig only, never the hitbox.
      const pool=swim&&round&&(lake(round,pos)||(fighter&&lake(round,fighter)));
      if(b.i){
        b.curl(.19*Math.sin(t*3.3-.8)+.414*swimPhase*Math.sin(stroke-1.31)-.39*pull+.332*release+.24*lean-.225*bounce);
        b.fan.rotation.y+=.44*swimPhase*wave+.164*bank;
        b.fan.rotation.x+=.138*swimPhase*Math.cos(stroke)-.13*charge;
        const submerged=T.MathUtils.smoothstep(-pos.y,.58,1.6);
        const shallow=pool?1-curve(pool.r-dist(pos,pool),1.95,Math.min(pool.r,4.35)):0;
        const tread=shallow*submerged;
        body.rotation.x+=(.87+.065*wave-.35*tread)*swimPhase;
        head.rotation.x-=(.77-.28*tread)*swimPhase;
        body.position.y+=(-.38+.068*wave-.35*submerged+.4*tread)*swimPhase;
        body.rotation.z+=.078*Math.sin(t*6)*swimPhase;
      }
      if(!b.i){
        const end=tail[25],pulse=1+.15*Math.sin(t*17);
        end.scale.set(pulse,pulse,1+.14*Math.cos(t*13))
      }

      // Opposing hand and tail phases sell weight and momentum. Torso
      // banks into the turn while neck counter-rotates to keep sight of prey.
      const cycle=stroke+Math.sin(stroke)*.36;
      const wind=charge*(1-.65*afloat),bodyKick=water?.127:.083;
      body.rotation.x+=.27*land-.19*starting+.12*spring-bodyKick*jet*kick;
      head.rotation.x-=.18*land+.16*spring-bodyKick*jet*kick;
      body.rotation.y+=(water?-.13:.16)*wind+.095*across*stepping;
      body.rotation.z+=(water?.075:-.108)*wind;
      head.rotation.y+=(water?.12:-.13)*wind;
      jaw.rotation.x+=spring*(water?.21:.42);
      if(water){
        const tuck=lean*(.58+.15*swimPhase);
        body.rotation.x+=.19*wind+.31*tuck-.14*settle+.15*spit-.16*snapBack;
        head.rotation.x-=.16*wind+.27*tuck+.15*spit-.19*snapBack;
        head.position.z-=.44*tuck;
        for(let j=0;j<2;j++){
          const side=j?1:-1,arm=legs[1+2*j],phase=cycle+j*pi;
          const paddle=swimPhase*(1-.84*strike)*(1-.9*pull);
          arm.rotation.z+=side*(.57*Math.sin(phase)*paddle-.36*tuck+.1*settle);
          arm.rotation.x+=.65*Math.cos(phase)*paddle-.19*wind+.26*release+.14*kick;
          arm.rotation.y+=side*(.39*paddle*Math.sin(phase-.58)-.16*release);
          b.ears[j].rotation.x+=.23*land+.22*swimPhase*Math.sin(phase-1.2);
        }
        b.fan.rotation.z=.18*Math.cos(stroke)*swimPhase+.28*pivot;
      }else{
        // Buoyancy and wing-assisted paddling stay distinct from flight.
        const paddle=drift*(1-.7*strike);
        body.position.y+=drift*(.09*Math.sin(cycle*2)-.106);
        body.rotation.x+=.255*drift+.16*spit-.09*snapBack-.15*wind;
        body.rotation.z+=.12*paddle*wave;
        head.rotation.x+=-.31*drift-.103*spit+.12*snapBack-.15*wind;
        for(let j=0;j<2;j++){
          const side=j?1:-1,phase=cycle+j*pi;
          const o=b.paws[j];
          o.rotation.x+=.54*paddle*Math.cos(phase)-.24*starting+.21*land;
          o.rotation.z+=side*(.31*paddle*Math.sin(phase)+.168*release);
          o.rotation.y+=side*(.26*wind-.31*release-.21*settle);
          o.position.z+=.33*paddle*Math.cos(phase);
        }
      }
      if(ground){
        // Voltra loads a springy, high guard. Briar reaches from a low
        // hunch, curling its mantle and tail in opposite directions.
        const pose=1-lean,feint=Math.sin(t*3.5);
        head.position.z+=lynx?-.324:.054;
        head.position.y+=lynx?.231:-.149;
        head.rotation.z+=(lynx?.05:.084)*feint*pose;
        body.rotation.x+=(lynx?.076:.113)*pose+.12*lean;
        b.carapace.rotation.x=(lynx?.036:.069)*breath-.136*pull+.184*release;
        b.fan.rotation.x+=lynx?.138*feint+.182*jet:.194*pull+.052*wave;
        b.fan.rotation.y+=(lynx?.297:.166)*Math.sin(t*2.817)-.4*reach;
        for(let j=0;j<2;j++){
          const side=j?1:-1,arm=legs[1+j*2];
          arm.rotation.z+=side*((lynx?.22:.114)*pose+.226*pull-.205*release);
          arm.rotation.x+=side*(lynx?.271:.148)*pose+.181*jet;
          b.ears[j].rotation.x+=lynx?.16*feint-.32*lean:.047*breath
        }
      }
      const channelOpen=water?.548:.49;
      jaw.rotation.x=blend(jaw.rotation.x,channelOpen+.03*jetPulse,curve(jet,0,.34));
      if(water){
        jaw.rotation.x+=.098*spit;
        b.throat.scale.y=.153+1.02*curve(jaw.rotation.x,.04,.61);
        b.throat.scale.z=1-.075*curve(jaw.rotation.x,.19,.62)
      }
      body.rotation.z+=.08*flight*Math.sin(t*7);
      if(b.evade){
        body.rotation.z+=(b.bank||1)*lean*(fl?1.18:swim?.91:.63);
        body.position.y-=.25*lean;head.rotation.z-=.19*lean
      }
      b.defeatTime=injured?Math.min(1,(b.defeatTime||0)+dt/1.1):0;
      if(injured){
        const drop=curve(b.defeatTime,0,.68);
        if(water){
          body.rotation.z*=.44;
          body.rotation.x+=.29*drop;
          head.position.z-=.32*drop;
          body.position.y-=.64*drop;
          legs[1].rotation.z-=.36*drop;legs[3].rotation.z+=.36*drop
        }else{
          head.rotation.x+=.58*drop;body.position.y-=.43*Math.abs(b.roll);
          wings.forEach((w,j)=>{w.rotation.y+=(j?1:-1)*drop*.78;w.scale.x*=1-.39*drop})
        }
      }
      // The camera hands off after the knockout. Start the gesture here
      // so its peak cannot be spent while the winner is still off centre.
      b.wonTime=champion?Math.min(2.4,(b.wonTime||0)+dt):0;
      if(champion){
        const w=b.wonTime,beat=(a,b,c,d)=>curve(w,a,b)*(1-curve(w,c,d));
        const gather=beat(0,.29,.3,.58),rise=beat(.24,.63,.94,1.63);
        const proud=curve(w,.49,1.78),settle=beat(1.04,1.32,1.33,1.86);
        // Keep the ankle solve downstream of the pose, including the recoil.
        body.position.y+=-.205*gather+.048*rise-.059*settle;
        body.rotation.x+=.151*gather-.087*rise+.052*settle;
        if(ground){
          const side=lynx?1:-1;
          head.rotation.z+=side*.227*rise;
          head.rotation.x+=.187*gather-.241*rise;
          body.rotation.y+=side*.23*rise;
          jaw.rotation.x+=(lynx?.341:.16)*rise;
          b.fan.rotation.x+=.359*rise;
          for(let j=0;j<2;j++){
            const sign=j?1:-1;
            legs[2*j+1].rotation.z+=sign*(lynx?1.346:1.022)*rise;
            b.ears[j].rotation.z-=sign*.231*gather
          }
        }else if(water){
          // Aquoro dips its crest, flicks the near flipper up in a salute
          // and returns the spectator's gaze with a flick of the tail.
          const sweep=beat(.32,.69,.94,1.53),flick=beat(.65,.91,.99,1.29);
          const nod=beat(1.24,1.46,1.5,1.79);
          legs[3].rotation.z+=1.44*sweep+.24*flick+.255*proud-.11*gather;
          legs[3].rotation.y+=.83*sweep-.12*flick+.056*proud;
          legs[3].rotation.x-=.21*rise;
          legs[1].rotation.z-=.49*rise+.111*proud;
          legs[1].rotation.y-=.24*rise;
          body.rotation.y+=.21*gather-.116*rise+.04*proud*Math.sin(t*2);
          body.rotation.z+=.087*rise-.064*gather;
          head.rotation.z+=-.151*rise-.079*proud+.11*nod;
          head.rotation.y+=.17*rise+.094*proud;
          head.rotation.x+=.12*gather-.11*sweep+.134*nod;
          jaw.rotation.x+=.153*rise+.032*proud;
          b.fan.rotation.x+=.39*flick+.17*proud;
          b.fan.rotation.y-=.41*rise;
          for(let j=0;j<2;j++)b.ears[j].rotation.z+=(j?1:-1)*(.31*flick-.127*gather+.08*proud)
        }else{
          // Vulkar loads the shoulders before the opening beat. Stagger
          // the membrane and claws, then settle into a broad resting stance.
          const spread=beat(.24,.6,1.05,1.8),sail=beat(.34,.77,1.12,1.91);
          const roar=beat(.37,.68,1.11,1.47);
          head.rotation.x+=.146*gather-.29*roar+.065*settle-.087*proud;
          head.rotation.y+=-.146*roar-.108*proud;
          jaw.rotation.x+=roar*(.493+.037*Math.sin(w*29))+.061*proud;
          body.rotation.y+=-.109*rise-.046*proud*Math.sin(t*1.82);
          for(let j=0;j<2;j++){
            const sign=j?1:-1,wing=wings[j],paw=b.paws[j];
            wing.rotation.y+=sign*(.226*gather-.482*spread-.128*proud);
            wing.rotation.z+=sign*(-.152*gather-.179*spread+.136*sail-.086*proud);
            wing.rotation.x+=.195*sail;
            b.sails[j].rotation.z+=sign*(.113*sail-.104*settle);
            paw.rotation.z+=sign*(.56*rise+.17*proud-.146*gather);
            paw.rotation.x-=.424*roar+.115*proud
          }
        }
      }
      // The snout can reach dry land while the root is still in the pool.
      // Follow both animated eye sockets through rolls and recoil, using
      // the same aperture as the terrain. Reuse the ankle solver's scratch
      // vector and raise the entire torso only as far as the bank requires.
      if(pool&&alive&&pos.y<0){
        let lift=0;
        for(const eye of b.eyes){
          const point=b.hip.copy(eye.position).multiply(head.scale).applyQuaternion(head.quaternion)
            .add(head.position).applyQuaternion(body.quaternion).add(body.position)
            .multiply(g.scale).applyQuaternion(g.quaternion).add(pos);
          const clearance=Math.max(0,pool.r-.21-dist(point,pool));
          lift=Math.max(lift,.46-.8*clearance-point.y);
        }
        body.position.y+=lift*curve(-pos.y,0,.54)/g.scale.y;
      }
      // Solve planted ankle targets in body space. The upper leg and shank
      // use the same lengths as their bind offsets, with the knee bending
      // forward. Blend out every constraint before a tumble, jump or swim.
      const a=Math.hypot(.54,.285),d=Math.hypot(.592,.115);
      const fold=Math.max(afloat,lean,b.jump?1:0,injured?1:0);
      b.counter.copy(body.quaternion).invert();
      b.stride.forEach(({thigh,shin,foot},j)=>{
        const side=j?1:-1,phase=stride+j*pi,step=stepping*Math.sin(phase);
        const rise=stepping*Math.max(0,Math.cos(phase));
        const hip=b.hip.copy(thigh.position).applyQuaternion(body.quaternion);
        const ankle=b.ankle.set(.314*across*step+.074*side*brace,
          .203+.26*rise-hip.y-body.position.y,.161+.444*forward*step-.12*side*reach);
        ankle.applyQuaternion(b.counter);
        const length=Math.min(a+d-.002,Math.max(.51,ankle.length()));
        const alpha=Math.acos((a*a+length*length-d*d)/(2*a*length));
        const beta=Math.acos((d*d+length*length-a*a)/(2*d*length));
        const bend=Math.atan2(ankle.z,Math.hypot(ankle.x,ankle.y));
        thigh.rotation.z=blend(Math.atan2(ankle.x,-ankle.y),side*(.17+.217*lean),fold);
        thigh.rotation.x=blend(Math.atan2(.285,.54)-bend-alpha,.664+.194*side*wave-.68*lean,fold);
        shin.rotation.x=blend(Math.atan2(.115,.592)-Math.atan2(.285,.54)+alpha+beta,.47+.61*lean,fold);
        foot.rotation.x=blend(-thigh.rotation.x-shin.rotation.x-body.rotation.x+.223*rise,.123*wave,fold);
        foot.rotation.z=-(thigh.rotation.z+body.rotation.z)*(1-fold);
        const paddle=(drift*.44+swimPhase*.38)*(1-.77*lean);
        thigh.rotation.x+=side*paddle*Math.sin(stroke-.61);
        shin.rotation.x+=paddle*(.3+.43*side*Math.sin(stroke-1.23));
        foot.rotation.x-=.38*paddle*Math.cos(stroke-j*pi);
        if(b.paws[j])b.paws[j].rotation.x-=.44*step*forward
      });
      paintInjuries(b);
      g.matrixWorldAutoUpdate=false;
      g.updateMatrixWorld(true);
      if(b.shade.visible)castFootprint(b);
      b.halo.position.set(pos.x, 0.055, pos.z);
      b.halo.visible = active;

      b.lamp.intensity = b.attack > 0 ? 30 : 6;
      b.paint.uniforms.pulse.value=.435*hurt+.049*charge;
      b.hit = Math.max(0, b.hit - dt);
      b.attack = Math.max(0, b.attack - dt);
    }
    // Keep one record per particle for the whole session. Instances
    // are detached when inactive, including at rematch and round resets.
    const debrisLimit=180;
    const debrisPool=Array.from({length:debrisLimit},()=>({o:new T.Mesh(rock,hot),v:V(),life:0}));
    const effects = [],
      shots = [],
      sphere = new T.SphereGeometry(1, 8, 6),
      torus = new T.TorusGeometry(1, 0.025, 5, 56);
    function recycleDebris(e){
      scene.remove(e.o);
      debrisPool.push(e)
    }
    function burst(p, m, n = 12, power = 4) {
      for(let i=0;i<n&&debrisPool.length;i++){
        const e=debrisPool.pop(),o=e.o;
        o.visible=true;o.material=m;o.position.copy(p);o.scale.setScalar(1);
        scene.add(o);
        e.v.set(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(power);
        e.life=.25+Math.random()*.32;
        effects.push(e)
      }
    }
    function tickFlames(dt) {
      let activeCount=0;
      for(let i=0;i<effects.length;i++){
        const e=effects[i];
        e.life-=dt;
        if(e.life<=0){recycleDebris(e);continue}
        e.o.position.addScaledVector(e.v, dt);
        e.v.y-=dt*7;
        e.o.scale.setScalar(e.life*.29);
        effects[activeCount++]=e
      }
      effects.length=activeCount
    }
    // Reusable geometry. Local +Z follows the shot or mouth-to-target vector.
    const fxWhite=light(0xfffcdf),fxIce=light(0xeaffff);
    const palette=[
      [fxWhite,light(0xffcf37),light(0xff5c14),light(0xe12b35)],
      [fxIce,light(0x68ffff),light(0x13bcea),light(0x305bd9)],
      [light(0xfffdd9),light(0xffcf22),light(0x41fff4),light(0xf78913)],
      [light(0xff83bd),light(0xcdff42),light(0x36d76b),light(0x136546)]
    ];
    const fxBall=new T.SphereGeometry(1,7,4),drop=new T.OctahedronGeometry(1);
    const fxRing=new T.TorusGeometry(1,.034,3,24);
    // Thicker than the arena markings so attack cues survive a distant camera.
    const attackRing=new T.TorusGeometry(1,.084,4,24);
    const jetPulse=new T.TorusGeometry(1,.16,4,14);
    const jetCore=new T.CylinderGeometry(1,1,1,8,1,true);
    const upAxis=V(0,1,0);
    const glows=[0xff590e,0x26ccff,0xffca12,0x81ff3b].map(color=>new T.MeshBasicMaterial({
      color,map:contact,transparent:true,opacity:.48,depthWrite:false,blending:T.AdditiveBlending
    }));
    const planeGlow=new T.PlaneGeometry(1,1);
    function flare(p,kind,size){
      stamp(planeGlow,glows[kind],p,size,size,1,camera.quaternion)
    }
    // Scratch storage for this pass only. stamp copies transforms to the
    // meshes. No hitbox, shot history or animation target stores a reference.
    const fxPoints=Array.from({length:160},()=>V());
    const fxTurns=Array.from({length:40},()=>new T.Quaternion());
    let nextPoint=0,nextTurn=0;
    function fxPoint(x=0,y=0,z=0){
      const j=nextPoint++;
      return (fxPoints[j]??(fxPoints[j]=V())).set(x,y,z)
    }
    function fxCopy(v){return fxPoint(v.x,v.y,v.z)}
    function fxTurn(){
      const j=nextTurn++;
      return fxTurns[j]??(fxTurns[j]=new T.Quaternion())
    }
    const fxCache=[];
    // Reserve inactive objects without adding them to the render tree.
    // Use them in creation order to preserve transparent tie breaking.
    const reserveFX=Array.from({length:128},()=>new T.Mesh(fxBall,fxWhite));
    let drawn=0;
    function stamp(geo,mat,pos,x,y,z,q){
      let o=fxCache[drawn++];
      if(!o){
        o=reserveFX[drawn-1]||new T.Mesh(geo,mat);
        scene.add(o);fxCache.push(o)
      }
      o.visible=o.matrixWorldAutoUpdate=true;o.geometry=geo;o.material=mat;o.position.copy(pos);o.scale.set(x,y,z);
      if(q)o.quaternion.copy(q);else o.rotation.set(0,0,0);
      return o
    }
    function ribbon(fn){
      const geo=new T.BufferGeometry(),pos=[],idx=[];
      for(let j=0;j<=48;j++){
        for(let k of [-1,1])pos.push(...fn(j/48,k).toArray());
        let i=j*2;if(j<48)idx.push(i,i+1,i+2,i+2,i+1,i+3)
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);
      return geo
    }
    const coil=ribbon((u,k)=>{
      let a=u*tau*1.85,r=(.53+.46*Math.sin(pi*u))*(1+k*.19*Math.sin(pi*u));
      return V(r*Math.cos(a),r*Math.sin(a),u+.032*k*Math.sin(pi*u))
    });
    const blade=ribbon((u,k)=>{
      const a=(u-.5)*2.99, r=1-.22*(1-k)*Math.sin(pi*u);
      return V(Math.sin(a)*r,.13*Math.sin(2*a),Math.cos(a)*r-.72)
    });
    const wake=ribbon((u,k)=>{
      const r=Math.sin(u*pi),a=u*3.15;
      return V(Math.cos(a)*r*(.44+.1*k),Math.sin(3*a)*r*.28,-u)
    });
    const plume=ribbon((u,k)=>{
      const a=u*pi*1.37,r=.16+u*.9+k*.21*Math.sin(pi*u);
      return V(Math.cos(a)*r,Math.sin(pi*u*.74)+k*.123*Math.sin(pi*u),Math.sin(a)*r)
    });
    const forward=V(0,0,1);
    function aim(axis){return fxTurn().setFromUnitVectors(forward,fxCopy(axis).normalize())}
    function haloAt(p,size,material){
      stamp(fxRing,material,p,size,size,size).rotation.x=-pi/2
    }
    // Cross sections follow +Z. Triangular rails keep a silhouette from
    // above and edge-on. All colours and transforms share the FX batches.
    function rail(spine){
      const geo=new T.BufferGeometry(),pos=[],faces=[];
      for(let j=0;j<spine.length;j++){
        const [x,y,z,w,h=w]=spine[j];
        pos.push(x-w,y-h*.35,z,x+w,y-h*.35,z,x,y+h,z);
        if(j)for(let k=0;k<3;k++){
          const a=(j-1)*3+k,b=(j-1)*3+(k+1)%3;
          faces.push(a,b,b+3,a,b+3,a+3)
        }
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setIndex(faces);return geo
    }
    const lightning=rail([[0,0,0,.08],[.29,.11,.16,.16],[-.37,-.12,.33,.14],
      [.18,.26,.31,.19],[-.26,.14,.52,.15],[.39,-.12,.7,.18],
      [-.09,-.21,.68,.16],[.28,.09,.86,.12],[0,0,1,.05]]);
    const petal=rail([[0,0,0,0],[0,.05,.28,.84,.4],[.07,.14,.56,1,.48],
      [.19,.42,.78,.63,.29],[.25,1,1,0]]);
    const thorn=rail([[0,0,0,.84,.82],[.16,.1,.29,1],[.27,.15,.6,.62],
      [-.02,.36,.82,.24],[-.43,.69,1,0]]);
    // Forked arcs terminate on the shared beam collision point. Rotate
    // the lightning independently of the fighter and sweep a bright pulse.
    function arcBeam(start,end,axis,len,c){
      const spin=time*9,w=Math.min(1.16,len*.33);
      stamp(lightning,c[1],start,w,w,len,axis).rotateZ(spin);
      stamp(lightning,c[0],start,w*.76,w*.76,len,axis).rotateZ(-spin*.71);
      stamp(lightning,c[2],start,w*.57,w*.57,len,axis).rotateZ(spin+2.2);
      const pulse=fxCopy(start).lerp(end,(time*3)%1);
      stamp(drop,c[0],pulse,.26,.26,Math.min(1.24,len*.23),axis);
      for(let j=0;j<3;j++){
        const a=spin+tau*j/3;
        const tip=fxPoint(.85*Math.cos(a),.85*Math.sin(a),-.38).applyQuaternion(axis).add(pulse);
        stamp(lightning,c[j],pulse,.31,.31,.93,aim(tip.sub(pulse)))
      }
    }
    function vineLash(start,end,axis,len,c){
      const twist=time*6,w=Math.min(.66,len*.17);
      stamp(coil,c[2],start,w,w,len,axis).rotateZ(twist);
      stamp(coil,c[1],start,w,w,len,axis).rotateZ(twist+pi);
      const up=fxTurn().setFromUnitVectors(upAxis,fxCopy(end).sub(start).normalize());
      stamp(jetCore,c[3],fxCopy(start).lerp(end,.5),.14,len,.14,up);
      for(let j=0;j<8;j++){
        const u=(time*1.4+j/8)%1,a=twist+u*tau*1.85+(j%2)*pi;
        const root=fxPoint(Math.cos(a)*w*.67,Math.sin(a)*w*.67,len*u).applyQuaternion(axis).add(start);
        const s=Math.min(1,len*.27)*Math.sin(pi*u);
        stamp(petal,c[j%3?1:0],root,.26*s,.39*s,.96*s,axis).rotateZ(a).rotateY(1.18)
      }
    }
    function thornSurge(p,q,crest,c){
      const width=crest?2.2:2.85,height=crest?6.96:3.26;
      for(let j=-4;j<=4;j++){
        const a=j*.222,root=fxPoint(a*width,-.19,-a*a).applyQuaternion(q).add(p);
        const h=height*(.91+.106*Math.sin(17*time+j*3.1)-a*a*.36);
        stamp(thorn,c[2],root,.46,.66,h,q).rotateX(-1.43).rotateZ(.15*j);
        stamp(thorn,c[1],root,.29,1,h*1.06,q).rotateX(-1.32);
        const bud=fxPoint(a*width,h*.69,.41-a*a).applyQuaternion(q).add(p);
        stamp(petal,c[j%2?0:1],bud,.34,.24,1.15,q).rotateZ(j+time*6).rotateX(-.94)
      }
      stamp(blade,c[1],p,width,.46,1.7,q)
    }
    function stormCage(a,p){
      const c=palette[2],r=a.r;
      // State is sent after decrement. Damage pulses only at 49, 34 and 19.
      const beat=Math.max(0,1-Math.max(0,49-a.life)%15/10);
      haloAt(p,r,c[1]);
      haloAt(p,r*(1-beat*.76),c[2]);
      for(let j=0;j<6;j++){
        const angle=j*tau/6+.23*time;
        const foot=fxPoint(p.x+r*Math.sin(angle),.12,p.z+r*Math.cos(angle));
        const top=fxPoint(foot.x,1.1+3.6*beat,foot.z);
        stamp(lightning,c[j%2?1:2],foot,.7,.7,top.y-.12,aim(upAxis)).rotateZ(j+time*9);
        stamp(drop,c[0],top,.17,.37,.17)
      }
      if(beat>0){
        stamp(lightning,c[1],p,2*beat,2*beat,9*beat,aim(upAxis)).rotateZ(time*12);
        stamp(lightning,c[0],p,1.32*beat,1.32*beat,9*beat,aim(upAxis)).rotateZ(-time*7);
        flare(p,2,6*beat)
      }
    }
    function natureCut(b,u,c){
      const yaw=round.players[actors.indexOf(b)].dir??b.g.rotation.y;
      const contact=.1/b.duration,arc=(u-contact)*3.9;
      const span=T.MathUtils.smoothstep(u,.03,contact)*(1-T.MathUtils.smoothstep(u,contact,.88));
      if(!span)return;
      const at=fxCopy(b.pos).add(fxPoint(Math.sin(yaw)*2.75,2.13*b.g.scale.x,Math.cos(yaw)*2.75));
      flare(at,b.i,4.2*span);
      if(b.i===2){
        for(let j=-1;j<=1;j++){
          const angle=yaw+arc+j*.16;
          const bladeAt=fxCopy(at);bladeAt.y+=.53*j;
          const cut=stamp(blade,c[1],bladeAt,3.82*span,1.1,2.3*span);
          cut.rotation.set(-.14,angle,-.41,'YXZ');
          const dir=fxPoint(Math.cos(angle),-.44,-Math.sin(angle)).normalize();
          const tail=fxCopy(bladeAt).addScaledVector(dir,-3.3*span);
          stamp(lightning,c[j?0:2],tail,.73*span,.73*span,6.6*span,aim(dir)).rotateZ(time*18+j)
        }
      }else{
        const dir=fxPoint(Math.sin(yaw-arc),0,Math.cos(yaw-arc)),q=aim(dir);
        stamp(blade,c[2],at,4.5*span,2.6,4.3*span,q).rotateZ(.48);
        stamp(blade,c[1],at,4.65*span,2.6,3.76*span,q).rotateZ(.45);
        for(let j=-4;j<=4;j++){
          const a=j*.33;
          const leaf=fxPoint(Math.sin(a)*3.9,Math.sin(a)*1.9,(Math.cos(a)-.7)*4.24).multiplyScalar(span).applyQuaternion(q).add(at);
          stamp(petal,c[j%3?1:0],leaf,.36*span,.53*span,1.5*span,q).rotateY(a).rotateZ(arc+j*.64)
        }
      }
    }
    // Cache 7–11 flight ticks, depending on measured round trip time.
    // Stop before an uncertain hit, crossing, pillar or expiry. Never step
    // the fighters, mutate server data, spawn speculative effects or damage.
    const trailsById=new Map();
    let flightPacket=null,flightTick=-1;
    function forgetFlights(){
      trailsById.clear();flightPacket=null;flightTick=-1
    }
    function traceFlights(){
      if(round.shots===flightPacket&&round.t===flightTick)return;
      flightPacket=round.shots;flightTick=round.t;
      for(const id of trailsById.keys())if(!flightPacket.some(s=>s.id===id))trailsById.delete(id);
      const path={players:round.players,pillars:round.pillars,shots:flightPacket.map(s=>({...s}))};
      for(const s of path.shots){
        const track=trailsById.get(s.id)??{y:new Float64Array(12),tick:round.t};
        track.y[0]=s.y;track.end=0;trailsById.set(s.id,track)
      }
      const ignore=()=>{};
      const horizon=clampView(Math.ceil(rtt*.03)+1,7,11);
      for(let tick=1;tick<=horizon&&path.shots.length;tick++){
        advanceShots(path,ignore,ignore,ignore);
        for(const s of path.shots){
          const track=trailsById.get(s.id);
          track.y[tick]=s.y;track.end=tick
        }
      }
    }
    function snout(kind,fire=1.15,water=.78){
      return kind===2?.86:kind===3?1.04:kind?water:fire
    }
    function missile(s,actor,extra,altitude=s.y){
      const c=palette[actor.i],dir=fxPoint(Math.sin(s.a),0,Math.cos(s.a)),q=aim(dir);
      // Do not extrapolate the first visible release past the jaw on a
      // slow frame. Later snapshots start at their actual simulation tick.
      if(!s.k&&s.life===31&&!actor.launches?.has(s.id))extra=0;
      let p=fxPoint(s.x,extra?altitude:s.y,s.z).addScaledVector(dir,extra);
      // A travelling front at ground level should not snap back to the jaw.
      if(s.k){
        p.y=.1;
        if(actor.i===3){thornSurge(p,q,s.crest,c);return}
        const width=s.crest?.725:1;
        const swell=(s.crest?2.22:1.04)+.061*Math.sin(8*time);
        stamp(breaker,flamePaint,p,width,swell,1.28,q);
        // A narrow rising breaker is locked in at cast time for flying targets.
        const foamAt=fxCopy(p).addScaledVector(dir,-.75);
        for(let i=0;i<3;i++){
          const r=.1+((time*2+i/3)%1);
          stamp(blade,foam[1+i%2],fxCopy(foamAt).addScaledVector(dir,1-r*1.44),width*(2+r),.76,1.32,q)
        }
        for(let j=-5;j<=5;j++){
          const y=(3.19-.028*j*j)*swell+.16*Math.sin(j+time*13);
          const crest=fxPoint(j*.6*width,y,.74-.029*j*j).applyQuaternion(q).add(p);
          stamp(fxBall,foam[Math.abs(j)%2],crest,.52,.42,.55,q);
          const u=(time*2.75+j+6)%1;
          crest.addScaledVector(dir,.53+u*1.12);crest.y+=.39*Math.sin(u*pi)-u*u*1.24;
          stamp(drop,c[0],crest,.17,.24,.36,q)
        }
        return
      }
      // A shot spawns at the simulation center. Start its image at the jaw,
      // then merge into the real trajectory before the collision envelope.
      // Cache the release point so a dodge cannot drag the projectile along.
      const speed=shotSpeed(s,actor.i),travelled=(32-s.life)*speed;
      const launches=actor.launches??(actor.launches=new Map());
      if(!launches.has(s.id)){
        const origin=fxPoint(s.x,s.y,s.z).addScaledVector(dir,-travelled);
        const target=round.players[1-s.i];
        const span=Math.max(.2,Math.min(8,dist(origin,target)-1.52)-speed);
        // Both vectors outlive the current paint pass.
        const mouth=actor.jaw.localToWorld(V(0,.08,snout(actor.i,1.13,.76)));
        launches.set(s.id,{mouth,span,offset:mouth.clone().sub(origin).addScaledVector(dir,-speed)})
      }
      const launch=launches.get(s.id);
      const headStart=Math.max(0,1-(travelled+extra-speed)/launch.span);
      p.addScaledVector(launch.offset,headStart);
      const trail=Math.min(3.8,Math.max(.1,p.distanceTo(launch.mouth)));
      const back=fxCopy(p).addScaledVector(dir,-trail);
      if(headStart>0&&p.distanceTo(launch.mouth)<3.8)back.copy(launch.mouth);
      flare(p,actor.i,3.85);
      const ray=aim(fxCopy(p).sub(back));
      if(actor.i===2){
        stamp(drop,c[1],p,.68,.68,1.38,q);
        stamp(drop,c[0],fxCopy(p).addScaledVector(dir,.54),.53,.53,1.11,q);
        for(let j=0;j<3;j++){
          stamp(lightning,c[j],back,1.72,1.72,trail,ray).rotateZ(time*14+j*2.1)
        }
        stamp(jetPulse,c[2],p,.81,.81,.64,q).rotateY(.65*Math.sin(time*15));
        return
      }
      if(actor.i===3){
        stamp(fxBall,c[0],p,.54,.54,.8,q);
        for(let j=0;j<5;j++){
          const a=time*13+tau*j/5,base=fxPoint(.41*Math.cos(a),.41*Math.sin(a),.43).applyQuaternion(q).add(p);
          stamp(petal,c[j%2?1:2],base,.4,.51,1.52,q).rotateZ(a).rotateY(2.73)
        }
        stamp(wake,c[1],p,1.6,1.4,trail,ray).rotateZ(-time*9);
        return
      }
      for(const spin of [-1,1]){
        stamp(wake,c[actor.i?0:1],p,spin*1.62,1.8,trail,ray).rotateZ(spin*time*12)
      }
      if(actor.i){
        // Pressure slug with a white nose and a series of breaking rings.
        stamp(fxBall,c[2],p,.62,.62,1.08,q);
        stamp(fxBall,c[0],fxCopy(p).addScaledVector(dir,.47),.44,.44,.82,q);
        stamp(drop,c[1],fxCopy(p).lerp(back,.5),.48,.48,.59*trail,ray);
        for(let i=0;i<3;i++){
          const u=(time*2.3+i/3)%1,r=.84-.49*u;
          stamp(jetPulse,c[i%2],fxCopy(p).lerp(back,u),r,r,r,ray)
        }
      }else{
        const rot=fxTurn().setFromUnitVectors(upAxis,fxCopy(back).sub(p).normalize());
        stamp(flameGeometry,flamePaint,p,.87,trail,.87,rot).rotateY(time*14);
        stamp(fxBall,c[1],p,.71,.71,.8,q);
        stamp(fxBall,c[0],fxCopy(p).addScaledVector(dir,.38),.51,.51,.64,q);
        for(let i=0;i<5;i++){
          const a=i*tau/5+time*11;
          const at=fxPoint(.74*Math.cos(a),.74*Math.sin(a),-trail*.43).applyQuaternion(q).add(p);
          stamp(drop,c[1+i%3],at,.17,.17,trail*(.32+.16*Math.cos(a)),q)
        }
      }
    }
    const breaker=patch(new T.Group(),fxWhite,20,12,(u,v)=>{
      const x=(u-.5)*6.6;
      return V(x,(3.3-.08*x*x)*Math.sin(v*1.85),1.66*Math.pow(v,4)-1-.08*x*x+Math.cos(x*4)*.12)
    }).geometry;
    const currents=[];
    for(let j=0;j<=12;j++)for(let i=0;i<=20;i++){
      const phase=j/12,band=Math.max(0,phase+.09*Math.sin(i*2+j*.6));
      const color=new T.Color(0x113aaf).lerp(new T.Color(0x04cdff),Math.min(1,band*1.21)).lerp(new T.Color(0xc6ffff),Math.max(0,(band-.68)*3));
      currents.push(...color.toArray())
    }
    breaker.setAttribute('color',new T.Float32BufferAttribute(currents,3));
    // A hollow, curling flame with a hot base, narrow orange tip and yellow heart.
    const flameGeometry=patch(new T.Group(),fxWhite,12,18,(a,t)=>{
      const r=(.36+.71*Math.sin(pi*t**.61))*(1-t**1.37);
      return V(r*Math.cos(a*tau)+.42*Math.sin(t*7)*t,t,r*Math.sin(a*tau)+.39*t*t);
    }).geometry;
    const heat=[];
    for(let j=0;j<=18;j++)for(let i=0;i<=12;i++){
      const t=j/18;
      const col=new T.Color(0xfffba1).lerp(new T.Color(0xff970d),Math.min(1,t*2.9)).lerp(new T.Color(0xf32914),Math.min(1,t*1.55));
      heat.push(...col.toArray())
    }
    flameGeometry.setAttribute('color',new T.Float32BufferAttribute(heat,3));
    const flamePaint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const foam=palette[1].map(m=>new T.MeshBasicMaterial({color:m.color,side:T.DoubleSide,transparent:true,opacity:.69,depthWrite:false}));
    // The foam has one unlit tint on both sides and never writes depth.
    // Keep all triangles and transparency, but avoid a second draw per crest.
    for(const paint of foam)paint.forceSinglePass=true;
    // Treat elemental light consistently in the distant and software views.
    for(const mat of [...palette.flat(),...foam,...glows,flamePaint]){
      mat.fog=false;
      mat.userData.elementLight=true
    }
    function erupt(p,c,water,u,ultimate){
      const rise=Math.sin(pi*u)**.65,rad=(ultimate?3.13:2.53)*(.62+.38*u);
      const base=fxPoint(p.x,.12,p.z),height=(ultimate?4.27:3.14)+Math.max(0,p.y-1.34);
      flare(fxCopy(base).add(fxPoint(0,1,0)),water,rad*2.35);
      stamp(attackRing,c[1],base,rad,rad,rad).rotation.x=-pi/2;haloAt(base,rad*.86,c[2]);
      for(let j=0;j<(ultimate?9:6);j++){
        let a=j*tau/(ultimate?9:6)+time*(water?4:.64);
        let v=fxPoint(Math.sin(a),0,Math.cos(a)),h=rise*height*(.72+.27*Math.cos(j*4.45));
        if(water){
          stamp(plume,foam[1+j%3],base,rad,h,rad).rotation.y=a;
          if(j%2===0)stamp(plume,foam[0],base,rad*.93,h*1.04,rad*.93).rotation.y=a+.08;
        }else{
          const foot=fxCopy(base).addScaledVector(v,rad*.68);
          const o=stamp(flameGeometry,flamePaint,foot,rad*.29,h*1.27,rad*.28);
          o.rotation.order='YXZ';o.rotation.y=a;o.rotation.x=.14+.14*Math.sin(time*15+j);
          const fork=stamp(flameGeometry,flamePaint,foot,rad*.136,h*.74,rad*.14);
          fork.rotation.order='YXZ';fork.rotation.y=a+.46;fork.rotation.x=.51;
        }
        let tip=fxCopy(base).addScaledVector(v,rad*(.65+u)).add(fxPoint(0,h*1.14,0));
        stamp(water?fxBall:drop,c[j%3],tip,.112,.24,.112).rotation.z=Math.cos(a);
      }
    }
    function castArt(b){
      const k=b.move,u=b.age/b.duration;
      if(!(u>=0&&u<1))return;
      const c=palette[b.i],mouth=b.jaw.localToWorld(fxPoint(0,.08,snout(b.i)));
      const end=b.target,axis=fxCopy(end).sub(mouth),q=aim(axis),r=Math.sin(pi*u);
      if(k===5&&!b.i&&!b.quenched){
        erupt(end,c,0,u,true);
        for(let j=0;j<8;j++){
          const a=j*tau/8,at=fxPoint(end.x,.16,end.z),v=fxPoint(Math.cos(a),0,Math.sin(a));
          stamp(drop,c[1],fxCopy(at).addScaledVector(v,1.85),.24*r,.1,2*r,aim(v));
          stamp(drop,boulder,at.addScaledVector(v,u*4).add(fxPoint(0,r*(3+j%3),0)),.24*r,.47*r,.34*r).rotation.x=u*9
        }
      }
      if(k===2&&b.i>=2){natureCut(b,u,c);return}
      if(k===2){
        const yaw=round.players[actors.indexOf(b)].dir??b.g.rotation.y,scale=b.g.scale.x;
        const at=fxCopy(b.pos).add(fxPoint(2.62*Math.sin(yaw),2.42*scale,2.62*Math.cos(yaw)));
        // Lead edge reaches the opponent first, followed by tapered claw marks.
        const contact=.1/b.duration;
        // Trace the first claw tip through the follow-through without extending the hitbox.
        if(u>.15&&u<.69){
          const side=b.i?-1:1;
          for(let z=0;z<6;z++){
            const progress=u-z*.028;
            if(progress<.08)break;
            const angle=yaw+side*(progress-contact)*3.8;
            const tip=fxCopy(at).add(fxPoint(Math.sin(angle)*2.4,side*(progress-.27)*2.15,Math.cos(angle)*2.4));
            const r=(1-z/7)*Math.sin(pi*u)*.27;
            stamp(drop,c[z%2],tip,r,r,r*2.2).rotation.y=angle+pi*.5
          }
        }
        const span=T.MathUtils.smoothstep(u,.04,contact)*(1-T.MathUtils.smoothstep(u,contact,.89));
        if(!span)return;
        flare(at,b.i,4.9*span);
        for(let j=0;j<3;j++){
          let arc=stamp(blade,c[2-j],at,(4.52-.31*j)*span,1.82,(4.2-.37*j)*span);
          arc.rotation.order='YXZ';arc.rotation.y=yaw+(u-contact)*(b.i?-2.45:2.19);arc.rotation.z=b.i?(u-.5)*1.81+.18*j:.23+.09*j;
          arc.position.y+=b.i?.17*j:(j-1)*.68;
          arc.rotation.y+=b.i?-.37*j:.17*j;
          const a=arc.rotation.y;
          stamp(b.i?fxBall:drop,c[1],fxCopy(at).add(fxPoint(3.7*span*Math.cos(a),.37*j,-3.7*span*Math.sin(a))),.25*span,.25*span,.52*span)
        }
      }
      // A short-lived muzzle flash ends when the projectile separates.
      // Releasing a beam must clear both its stream and its charging ring.
      if(!b.evade&&((k===0&&b.jet)||(k===1&&u<.34)||k===5)){
        const size=k===1?.48*(1-u/.34):k===5?.71*r:.39*r;
        flare(mouth,b.i,size*6);
        stamp(fxBall,c[0],mouth,size,size,size);
        stamp(jetPulse,c[1],mouth,size*1.65,size*1.65,size,q);
      }
      if(k===5&&!b.i&&!b.quenched){
        const center=fxCopy(end).add(fxPoint(0,1.1,0));
        for(let j=0;j<4;j++){
          const a=j*pi/2+u*6.28;
          let p=fxCopy(center).add(fxPoint(2.55*Math.sin(a),0,2.55*Math.cos(a)));
          if(b.i){
            const rad=(1.45+.42*j)*r;
            stamp(fxRing,c[j%3],fxCopy(center).add(fxPoint(0,j*.76,0)),rad,rad,rad).rotation.set(pi/2+.28*Math.cos(a),0,.3)
          }else{
            let f=Math.min(1,u*1.66-j*.13);f=Math.max(0,f);
            p.lerp(center,f);p.y+=3.73*(1-f*f);
            const radius=(.47+.14*j)*r;
            stamp(fxBall,c[0],p,radius*.79,radius*.79,radius*.79);flare(p,0,radius*4);
            stamp(flameGeometry,flamePaint,p,radius,2.36*radius,radius).rotation.z=.24;
            stamp(coil,c[2],p,radius*1.38,radius*1.38,radius*4).rotation.x=-pi/2;
          }
        }
      }
    }
    function paintCombat(frameStart=performance.now()){
      nextPoint=nextTurn=0;
      drawn=0;basin.value.z=-1;
      for(const b of actors){
        if(b.age<b.duration)castArt(b);
        if(b.impact<.31){
          const u=b.impact/.31,c=palette[b.blocked?b.i:b.foe.i],p=fxCopy(b.pos).add(fxPoint(0,1.44,0));
          const view=fxCopy(camera.position).sub(p).normalize(),q=aim(view),rad=.63+2.16*u;
          // These sparks sit just above the visible hide and armor.
          p.addScaledVector(view,1.56*b.g.scale.x);
          flare(p,b.blocked?b.i:b.foe.i,4*(1-u));
          stamp(attackRing,c[b.blocked?1:0],p,rad,rad,1-u,q);
          for(let j=0;j<9;j++){
            let a=j*tau/9,r=(1-u)*.185;
            const v=fxPoint(Math.cos(a),Math.sin(a),0).applyQuaternion(q);
            stamp(drop,c[j%3],fxCopy(p).addScaledVector(v,rad*(1+.42*Math.sin(j*7))),r,r,r*6,aim(v))
          }
        }
      }
      chooseTerrain((round?.arena??state?.arena)===1?1:0);
      if(round){terrain();surfaceMotion()}
      if(round&&!round.rest&&state.phase==='fight'&&round.shots.length){
        const elapsed=Math.max(0,(frameStart-latest)*.03);
        if(!solo)traceFlights();
        for(const s of round.shots){
          const b=actors[s.i],speed=shotSpeed(s,b.i);
          if(solo){missile(s,b,playing?speed*Math.min(.94,elapsed):0);continue}
          const track=trailsById.get(s.id);
          // A delayed or duplicate packet must not pull a shot back along
          // its ray. Freeze on lost connections and at the prediction limit.
          if(playing&&!disconnected){
            // Don't jump straight from the jaw to the far end of a
            // delayed packet. Bank only time since the last visible pose.
            const dt=track.at===undefined?0:Math.max(0,frameStart-track.at)*.03;
            const ahead=Math.min(round.t+Math.min(track.end,elapsed),track.tick+dt);
            track.tick=Math.max(round.t,track.tick,ahead)
          }
          track.at=frameStart;
          const offset=clampView(track.tick-round.t,0,track.end),index=Math.floor(offset);
          const height=T.MathUtils.lerp(track.y[index],track.y[Math.min(track.end,index+1)],offset-index);
          missile(s,b,offset*speed,height)
        }
      }else if(trailsById.size)forgetFlights();
      for(let i=drawn;i<fxCache.length;i++)fxCache[i].visible=fxCache[i].matrixWorldAutoUpdate=false;
    }
const falls=light(0xbafaff),melt=light(0xff951c);
const cascades=[];
for(const sign of [-1,1]){
 const x=4*sign,z=20*sign,tier=sign<0?7.65:6.1;
 const layer=wood(x,z,9,(shape,facet)=>{
   // A faulted volcanic ledge, several outcrops and small moss shelves.
   const colors=[0x466564,0x638287,0x5f7974,0x435569,0x4a626b];
   for(let j=0;j<17;j++){
     const dx=(j-8)*1.03,wall=1.63+rnd()*.61;
     const centre=Math.abs(dx)<2.8;
     const h=tier+(centre?-.36:1.85+1.81*rnd()-Math.abs(dx)*.4);
     const middle=.33+.14*rnd();
     const dx2=dx+.34*rnd()-.21;
     shape(dx,h*.49,sign*wall,1.29,h*.56,1.8,colors[j%5],1);
     shape(dx2,h+.14,sign*wall,1.56,.38,1.87,j%2?0x7ea542:0xa5c656,1);
     if(!centre){
       const ledge=middle*h;
       shape(dx2,ledge*.51,-sign*.79,1.53,ledge*.62,1.35,colors[(j+2)%5],1);
       shape(dx2,ledge+.2,-sign*.94,1.34,.45,1.35,j%2?0x5b9952:0x76ad42,1);
       for(let v=0;v<4;v++){
         const u=dx2+rnd()*1.6-.8,yt=ledge+.35,yn=ledge*.66-rnd()*1.4;
         facet([u,yt,-2*sign],[u+.24,yt,-2*sign],[u-.18,yn,-2.27*sign],new T.Color(v%2?0x4c9333:0x327452))
       }
     }
   }
   // Curved sheets fan out from the lips. Each ribbon has a cool,
   // shadowed base and a narrow strip of reflected sky.
   for(let n=0;n<28;n++){
     const left=-1.83+n*.131,right=-1.83+(n+1)*.131;
     const central=n>=4&&n<24;
     const c=new T.Color([0x53cdd3,0xcaedec,0x6cd8ed,0x98eceb,0xa2eafb][n%5]);
     let prev;
     for(let j=0;j<=7;j++){
       const u=j/7,v=u*u,rad=.87+.61*v+.056*Math.sin(u*6);
       const z0=-sign*(1.1+1.84*u);
       const y=.1+(1-v)*(tier+.56);
       const drift=.31*Math.sin(v*3+.4);
       const strip=[[left*rad+drift,y,z0+.105*Math.sin(n*.8)],[right*rad+drift,y,z0+.105*Math.sin((n+1)*.8)]];
       if(!prev){
         const top=[left,tier+.6,sign*2];
         facet(strip[0],strip[1],top,c);
         facet(strip[1],[right,tier+.6,sign*2],top,c)
       }else{
         const front=c.clone().multiplyScalar((central?1:.82)*(1.14-.41*Math.sin(pi*u)));
         facet(strip[0],prev[0],strip[1],front);
         facet(prev[0],prev[1],strip[1],front)
       }
       prev=strip
     }
   }
   for(let j=-1;j<=1;j+=2){
     shape(2.45*j,1.37,-sign*1.87,1.31,1.94,1.41,0x435965,1);
     shape(2.45*j,3.16,-sign*1.87,1.28,.32,1.33,0x78ac48,1)
   }
   for(let j=0;j<20;j++){
     const w=.39+.57*rnd(),size=.19+rnd()*.58;
     shape(rnd()*4.18-2.09,.1,-sign*(1.97+rnd()*1.43),w,size,w*.8,j%2?0xffffff:0xc9f7f2)
   }
 });
 layer.userData.wood=true;
 layer.children[0].geometry.userData.solid=false;
 cascades.push({layer,sign,tier,x,z})
}
// Ember Ring uses the same collision coordinates as the simulation. Paint
// radial basalt slabs once on entry, shared by GPU and CPU renderers.
function emberFloor(){
 const map=document.createElement('canvas');map.width=map.height=1024;
 const c=map.getContext('2d');c.translate(512,512);c.scale(16,16);
 const ramp=c.createLinearGradient(-20,-8,20,7);
 ramp.addColorStop(0,'#812a21');ramp.addColorStop(.45,'#432b42');ramp.addColorStop(1,'#09416b');
 c.fillStyle=ramp;c.fillRect(-32,-32,64,64);
 const line=(r,color,w,x=0,y=0)=>{c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()};
 const tile=(start,end,r,R,color)=>{
   c.fillStyle=color;c.strokeStyle='#111322';c.lineWidth=.047;c.beginPath();
   c.arc(0,0,r,start,end);c.arc(0,0,R,end,start,true);c.closePath();c.fill();c.stroke()
 };
 for(let i=0;i<240;i++){
   const x=Math.sin(i*55)*29,z=Math.cos(i*81)*28;
   c.fillStyle=x<0?'#ff8f244f':'#54f9ff3a';
   c.beginPath();c.ellipse(x,z,.1+i%5*.57,.08+i%6*.13,i,0,tau);c.fill()
 }
 const bands=[0,1.9,2.06,4.15,6,7.94,8.25,10.6,12.8,14.92,15.08,16.7,17.7,18.5,19.75];
 for(let j=1;j<bands.length;j++){
   const n=j===1?1:Math.ceil(bands[j]*.7)*4;
   for(let i=0;i<n;i++){
     const a=tau*(i+(j%2)*.5)/n;
     tile(a,a+tau/n,bands[j-1],bands[j],j===2||j===6||j===10||j===13?'#28233a':
       'hsl('+(222+Math.cos(a)*10)+' 21% '+(j>=12?19+i%5:29+4*Math.cos(i*727+j))+'%)')
   }
 }
 for(const r of [1.9,2.06,7.94,8.25,14.92,15.08,16.7,17.7,18.5,19.7])line(r,'#edbc70',r===17.7?.125:.055);
 for(let i=0;i<96;i++){
   const a=tau*i/96;c.save();c.rotate(a);const col=Math.cos(a)<0?'#ff9a49':'#6ce8ff';
   c.fillStyle=col;c.fillRect(16.84,-.038,i%4?.28:.67,.076);
   if(i%4===0){
     c.fillStyle='#e2b471';c.beginPath();c.moveTo(14.9,-.21);c.lineTo(i%12?14.15:12.3,0);c.lineTo(14.9,.21);c.fill();
     c.fillStyle=col;c.beginPath();c.moveTo(18.6,-.2);c.lineTo(19.52,0);c.lineTo(18.6,.2);c.fill()
   }
   if(i%12===0){
     c.beginPath();c.moveTo(0,0);c.lineTo(1.42,-.45);c.lineTo(i%24?3.17:5.92,0);c.lineTo(1.42,.45);c.closePath();c.fillStyle='#393348';c.fill();
     c.strokeStyle='#eab76b';c.lineWidth=.072;c.stroke()
   }
   c.restore()
 }
 line(.65,'#ffce81',.09);line(.43,'#ffce81',.055);
 for(const {x,z,r} of pools(1)){
   const water=c.createRadialGradient(x,z,0,x,z,r);
   water.addColorStop(0,'#12305c');water.addColorStop(.6,'#00639b');water.addColorStop(.91,'#09a8c7');water.addColorStop(1,'#95ffff');
   c.fillStyle=water;c.beginPath();c.arc(x,z,r,0,tau);c.fill();line(r+.1,'#1c1833',.32,x,z);line(r+.23,'#edb264',.086,x,z);
   for(let i=0;i<56;i++){
     const a=i*2.4,d=r*(.6+i%23/60);c.beginPath();c.arc(x,z,d,a,a+.09+i%4*.061);c.strokeStyle='#b8faff70';c.lineWidth=.055;c.stroke()
   }
 }
 const texture=new T.CanvasTexture(map);texture.flipY=false;
 return {texture,pixels:new Uint32Array(c.getImageData(0,0,1024,1024).data.buffer)}
}
const grovePieces=[];
scene.traverse(o=>{if(o.geometry?.userData.landscape)grovePieces.push(o)});
const ringScenery=grove(scene,(shape,facet)=>{
 const point=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
 for(let j=0;j<92;j++){
   const a=j*2.4,fire=Math.cos(a)<0;
   const d=38+rnd()*24,h=4+12*rnd(),w=4+7*rnd();
   shape(...point(a,d,0),w,h,w,fire?0x824661:0x3e547d,2);
   shape(...point(a,31+rnd()*4,-2),3,3+6*rnd(),4,fire?0x42243e:0x1b304e,1);
   if(j%2===0)shape(...point(a,28,-2),2.1,3.6+rnd()*2,2.1,fire?0x893233:0x185b86,2)
 }
 for(let j=0;j<16;j++){
   const a=tau*(j+.5)/16,fire=Math.cos(a)<0,c=new T.Color(fire?0xff8328:0x66eeff);
   shape(...point(a,20.35,-.25),.83,1.65,.83,0x282137,1);
   shape(...point(a,20.35,1.28),.78,.12,.78,0xc49260,1);
   for(let i=0;i<5;i++){
     const v=k=>{const p=point(a,20.35,1.98);p[0]+=.44*Math.cos(k*tau/5);p[2]+=.44*Math.sin(k*tau/5);return p};
     for(const height of [1.39,2.84])facet(v(i),point(a,20.35,height),v(i+1),c.clone().multiplyScalar(.54+.17*i))
   }
 }
});
ringScenery.visible=false;
let arenaIndex=0,backdrop=meadow,basaltAtlas;
function chooseTerrain(id){
 if(arenaIndex===id)return;
 arenaIndex=id;
 for(const piece of grovePieces)piece.visible=!id;
 ringScenery.visible=!!id;
 backdrop=id?(basaltAtlas??=emberFloor()):meadow;
 fieldMaterial.uniforms.atlas.value=backdrop.texture;
 sky.material.uniforms.classic.value=id;
 waterBeyond.color.setHex(id?0x452944:0x27789a);
 const lake=pools(id)[1];waterBowl.value.set(lake.x,lake.z,lake.r-.5)
}
const waterBowl={value:V(5,7.55,5.18)};
const poolMat=new T.MeshStandardMaterial({color:0x089cda,emissive:0x063965,transparent:true,opacity:.82,roughness:.16});
const lavaMat=mat(0xff6213,0xdd2700),floorDisk=new T.CylinderGeometry(1,1,.055,42),boulder=mat(0x536575);
// A single precoloured mesh per destructible outcrop, in the same
// footprint as the simulation's column. It must stay out of the static
// scenery cache because a wave or eruption can clear it at any tick.
const glacialMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
glacialMaterial.userData.elementLight=true;
const glacialRocks=[0,1,2,3].map(j=>{
 const g=grove(new T.Group(),(shape,facet)=>{
   const h=[1.61,1.48,1.52,1.64][j];
   const slope=.22*Math.sin(2.35*j+.87);
   const base=new T.Color([0x758483,0x73818c,0x6a818b,0x6b807d][j]);
   const rings=[];
   for(let i=0;i<4;i++){
     const points=[];
     for(let k=0;k<7;k++){
       const a=tau*k/7+j+.046*i;
       const r=[1,.96,.83,.71][i]*(.85+.18*rnd());
       const y=[-.14,.44,h-.24,h][i]+(i>1?slope*Math.sin(a):0)+.12*rnd();
       points.push([r*Math.sin(a)-.113*i,y,r*Math.cos(a)])
     }
     if(i)for(let k=0;k<7;k++){
       const n=(k+1)%7,old=rings[i-1];
       const moss=i===3&&k%4!==1;
       const tint=moss?new T.Color(k%2?0xa5bd50:0x7ead3d):base;
       const v=.38+i*.126+.166*Math.cos(tau*k/7+j)+rnd()*.12;
       facet(points[k],points[n],old[k],tint.clone().multiplyScalar(v));
       facet(points[n],old[n],old[k],tint.clone().multiplyScalar(v*.81))
     }
     rings.push(points)
   }
   for(let k=0;k<7;k++){
     const top=rings[3];
     facet(top[k],top[(k+1)%7],[-.26,h+.17,.07],new T.Color(k%2?0x9abd4b:0x89b342))
   }
   shape(.64,.19,-.23,.57,.58,.55,0x84948e,1);
   shape(.24,.04,.6,.48,.42,.48,0x869586,1);
   for(let i=0;i<14;i++){
     const a=tau*i/14,x=.86*Math.sin(a),z=.86*Math.cos(a);
     facet([x,.01,z],[x*1.28,.16+.31*rnd(),z*1.28],[x+.13,.01,z+.086],new T.Color(i%2?0x83b547:0x519553))
   }
 }).geometry;
 delete g.userData.landscape;
 g.computeVertexNormals();
 return g
});
const mistMat=new T.MeshBasicMaterial({color:0xe8faff,transparent:true,opacity:.24,depthWrite:false});
const lakeSurface=new T.MeshBasicMaterial({color:0x26deeb,transparent:true,opacity:.105,depthWrite:false});
const seabed=light(0x075575);
function terrain(){
 fieldMaterial.uniforms.clock.value=time;
 secondLake.value.z=-1;
 for(const {layer,sign,tier,x,z} of cascades){
   if(arenaIndex||!layer.visible)continue;
   for(let j=0;j<6;j++){
     const u=(time*(.92+.04*(j%3))+j*.39)%1;
     const thread=stamp(fxBall,falls,fxPoint(x+.52*(j-2.5)*(1+u*.35),.23+(tier+.36)*(1-u*u),z-sign*(1.36+u*1.92)),.048,.19+.52*u,.054);
     thread.rotation.x=sign*(.075+.29*(1-u))
   }
 }
 for(const [x,z] of round.pillars||[]){
   const j=x<0?0:x>0?1:z<0?2:3;
   stamp(glacialRocks[j],glacialMaterial,fxPoint(x,0,z),1,1,1).rotation.y=j*.81;
 }
 for(const a of round.zones||[]){
  const p=fxPoint(a.x,.084,a.z),r=a.r*Math.min(1,a.life/9),wet=['water','vortex'].includes(a.type);
  if(a.type==='lake'){
    // An independent aperture for each lagoon lets two Aquoros dive at once.
    if(state.phase!=='over'&&actors.some(local=>local.i&&local.swim&&local.pos.y<-.66&&Math.hypot(local.pos.x-p.x,local.pos.z-p.z)<r)){
      (basin.value.z<0?basin:secondLake).value.set(p.x,p.z,(r-.21)**2);
      // The horizon must sit below this bed. Extend the camera rays from
      // the waterline down to it, covering the aperture at shallow angles.
      const eye=camera.position,reach=(eye.y+3.9)/Math.max(.1,eye.y+.015);
      const center=fxPoint(eye.x+(a.x-eye.x)*reach,-3.9,eye.z+(a.z-eye.z)*reach);
      stamp(floorDisk,seabed,center,r*reach,1,r*reach);
      stamp(floorDisk,lakeSurface,p,r-.13,1,r-.13);
    }
    for(let n=0;n<5;n++){
     const f=.7+.3*Math.sin(3*time+5*n);
     stamp(fxBall,falls,fxPoint(p.x+Math.cos(n*4)*Math.min(3.41,r*.68),.042,p.z+Math.sin(n*4)*Math.min(3.41,r*.68)+Math.sin(time+4*n)*.4),.54*f,.017,.052)
    }
    continue
  }
  if(a.type==='storm'){if(a.life>=10)stormCage(a,p);continue}
  if(a.type==='steam'){
   for(let i=0;i<7;i++)stamp(fxBall,mistMat,fxPoint(p.x+Math.cos(i*4)*1.26,1.23+.74*Math.sin(time*3+i),p.z+Math.sin(i*4)),1.4,1.15,1.1);
   continue
  }
  stamp(floorDisk,wet?poolMat:a.type==='stone'||a.type==='ash'?boulder:lavaMat,p,r,1,r);
  if(a.type==='stone'||a.type==='ash')continue;
  haloAt(fxPoint(p.x,.146,p.z),r*(.87+.08*Math.sin(time*6)),wet?ice:hot);
  if(!wet)for(let j=0;j<7;j++)stamp(drop,boulder,fxPoint(a.x+.47*r*Math.cos(j*4),.144,a.z+.47*r*Math.sin(j*4)),.18*r,.055,.39*r).rotation.y=-j*4;
 }
 for(let i=0;i<2;i++){
  const p=round.players[i],b=actors[i],q=actors[1-i];
  if(state.phase==='intro'&&p.kind&&b.swim&&b.pos.y> -2.25){
   const splash=1.7+.64*Math.cos(time*12);
   for(let j=0;j<3;j++)haloAt(fxPoint(b.pos.x,.12+j*.095,b.pos.z),splash+j*.45,foam[j])
  }
  if(p.wind){
   if(round.rest||state.phase!=='fight')continue;
   const charge=1-b.wind/windTicks(p.kind),c=palette[p.kind];
   if(p.kind===2){
    const target=fxPoint(p.tx,.16,p.tz);
    haloAt(target,4.4,c[1]);haloAt(target,4.25-3.94*charge,c[2]);
    for(let j=0;j<6;j++){
      const a=tau*j/6+charge;
      const node=fxPoint(p.tx+4.4*Math.sin(a),.38,p.tz+4.4*Math.cos(a));
      stamp(drop,c[0],node,.24,.46+charge,.24)
    }
   }else if(p.kind===3){
    const axis=fxPoint(Math.sin(p.dir),0,Math.cos(p.dir)),rot=aim(axis);
    for(let j=0;j<3;j++){
      const at=fxPoint(p.x,.23,p.z).addScaledVector(axis,3+j*2.43+charge);
      stamp(blade,c[1],at,p.crest?2.2:2.85,.69,1.61,rot);
      for(let k=-1;k<=1;k++){
        const root=fxPoint(k*1.48,0,0).applyQuaternion(rot).add(at);
        stamp(thorn,c[k?2:0],root,.18,.23,(p.crest?3.3:.92)*(.53+charge),rot).rotateX(-1.13)
      }
    }
   }else if(!p.kind){
    const focus=fxPoint(p.tx,.25,p.tz);
    stamp(attackRing,c[2],focus,3.7,3.7,1).rotation.x=-pi/2;
    const radius=3.3-2.42*charge;
    stamp(attackRing,c[1],focus,radius,radius,1).rotation.x=-pi/2
   }else{
    // Converging foam marks the locked travel direction during the windup.
    const axis=fxPoint(Math.sin(p.dir),0,Math.cos(p.dir)),rot=aim(axis);
    for(let j=0;j<3;j++){
      const d=3.1+2.7*j+charge;
      const at=fxPoint(p.x,.3,p.z).addScaledVector(axis,d);
      stamp(blade,c[j%2],at,(p.crest?.73:1)*(2.85-j*.42),1,1.77,rot);
      if(p.crest){
        const rise=fxPoint(at.x,1.1+j*1.64+charge,at.z);
        stamp(fxRing,c[j%2],rise,1.64,1.64,1).rotation.x=pi/2
      }
    }
   }
   const chargeAt=b.jaw.localToWorld(fxPoint(0,.08,snout(b.i))),r=.31+.55*charge;
   stamp(fxBall,c[1],chargeAt,r,r,r);
   flare(chargeAt,b.i,2+4.5*charge)
  }
  if(p.stride&&p.kind>=2&&playing&&!round.rest){
    const c=palette[p.kind];
    if(p.kind===2){
      const dir=fxPoint(p.blinkX??Math.sin(p.angle),0,p.blinkZ??Math.cos(p.angle)).normalize();
      const origin=fxCopy(b.pos).addScaledVector(dir,-3.2);
      for(let n=0;n<3;n++){
        origin.y=.51+n*.72;
        stamp(lightning,c[n],origin,.63,.63,3.2,aim(dir)).rotateZ(n+time*11)
      }
    }else for(let n=0;n<6;n++){
      const a=n*tau/6+time*4;
      const at=fxPoint(b.pos.x+1.36*Math.cos(a),.19,b.pos.z+1.36*Math.sin(a));
      stamp(petal,c[n%3],at,.16,.23,.86).rotation.set(-.39,-a,0,'YXZ')
    }
  }
  if(p.burn)flare(fxCopy(b.pos).add(fxPoint(0,1.8,0)),0,2.4+.7*Math.sin(time*22));
  if(b.evade&&Number.isFinite(p.dx)&&Number.isFinite(p.dz))for(let n=1;n<=4;n++)stamp(drop,palette[p.kind][1],fxCopy(b.pos).add(fxPoint(-p.dx*.57*n,1+p.y*.02,-p.dz*.57*n)),.11,.14,.64,aim(fxPoint(p.dx,0,p.dz)));
  if(p.dive){
   for(let j=0;j<8;j++)stamp(fxBall,fxIce,fxPoint(b.pos.x+.68*Math.sin(j*5),.15+.55*((time+j*.31)%1),b.pos.z+.66*Math.cos(j*5)),.075,.085,.075);

   for(let j=0;j<3;j++)haloAt(fxPoint(b.pos.x+Math.sin(time+j*2)*2,.23,b.pos.z+Math.cos(time+j*2)*2),.74+.28*Math.sin(time*7+j),ice);
  }
  const clashing=round.clash&&b.localJet!==0&&q.localJet!==0;
  const heading=b.jetAim??p.aim??p.angle;
  if(!(b.localJet??p.jet)||p.dive&&!p.exposed||round.rest||state.phase!=='fight')continue;
  const opponent=round.players[1-i];
  const distance=Math.hypot(p.x-opponent.x,p.z-opponent.z),reach=p.jetRange??beamReach(p.kind);
  const d=Math.min(distance,reach)*(clashing?.5:1);
  const start=b.jaw.localToWorld(fxPoint(0,.042,snout(b.i,1.137)));
  const end=fxPoint(p.x+Math.sin(heading)*d,q.pos.y+1.64,p.z+Math.cos(heading)*d);
  if(opponent.dive&&!opponent.exposed)end.y=.19;
  if(reach<distance)end.y=T.MathUtils.lerp(p.y+2.4,end.y,reach/distance);
  if(clashing){
    // Beams share one collision point, even at different altitudes or when
    // the combatants are closer than the combined length of both snouts.
    const other=q.jaw.localToWorld(fxPoint(0,.042,snout(q.i,1.137)));
    end.copy(start).lerp(other,.5);
    if((end.x-start.x)*Math.sin(heading)+(end.z-start.z)*Math.cos(heading)<0)start.copy(end)
  }else if(distance>0&&d<Math.hypot(start.x-p.x,start.z-p.z))start.lerp(fxPoint(p.x,start.y,p.z),.76);
  const v=fxCopy(end).sub(start),axis=aim(v),len=v.length();
  // Spray leaves the tip along the impact normal and falls away from the beam.
  if(clashing||reach<distance)for(let j=0;j<5;j++){
    const t=(time*3+j*.23)%1,a=j*2.4;
    const spray=fxPoint(Math.sin(a)*t,Math.cos(a)*t,-t*t).applyQuaternion(axis).add(end);
    stamp(drop,palette[b.i][j%2],spray,.09,.12,.37*(1-t),axis)
  }
  if(len<.05){flare(end,b.i,4);continue}
  const c=palette[b.i];
  if(b.i===2)arcBeam(start,end,axis,len,c);
  else if(b.i===3)vineLash(start,end,axis,len,c);
  else if(b.i){
   const rot=fxTurn().setFromUnitVectors(upAxis,fxCopy(v).normalize());
   stamp(jetCore,c[1],fxCopy(start).lerp(end,.5),.45,len,.45,rot);
   stamp(coil,c[0],start,.6,.6,len,axis).rotateZ(time*19);
   stamp(coil,c[2],start,.55,.55,len,axis).rotateZ(time*19+pi);
   for(let j=0;j<5;j++){
     const u=(time*2.7+j*.2)%1,r=.59+.25*u;
     stamp(jetPulse,c[0],fxCopy(start).lerp(end,u),r,r,r,axis)
   }
  }else{
   const rot=fxTurn().setFromUnitVectors(upAxis,fxCopy(v).normalize());
   stamp(jetCore,c[1],fxCopy(start).lerp(end,.5),.32,len,.32,rot);
   // Overlap flowing tongues of unequal length and light the core all
   // the way from the muzzle to the server-confirmed stopping point.
   stamp(coil,c[0],start,.55,.56,len,axis).rotateZ(time*15);
   for(let j=0;j<8;j++){
    const u=(time*1.9+j/8)%1,r=(.36+.79*u)*(.92+.26*Math.sin(j*4+time*9));
    const a=j*2.36+time*6;
    let here=fxCopy(start).lerp(end,u);
    here.add(fxPoint(Math.cos(a)*u*.49,Math.sin(a)*u*.45,0).applyQuaternion(axis));
    stamp(flameGeometry,flamePaint,here,r,Math.min(len*(1-u),len*(.41+.15*Math.cos(a))),r,rot).rotateY(j*2.4+time*11);
    stamp(drop,c[j%3],here.add(fxPoint(0,r*1.11,0)),.135,.15,r*.61,axis)
   }
  }
  const pulse=.73+.18*Math.sin(35*time);
  stamp(fxBall,c[0],end,pulse,pulse,pulse);
  flare(end,b.i,5.7)
 }
}

// Unlit, opaque burst and spell pieces differ in transform and tint only.
// Group them for WebGL. Keep translucent water, steam and glows in
// their original rendering passes.
const instanceSets=new Map(),batched=[],lodSwaps=[];
const sharedFX=new T.MeshBasicMaterial({side:T.DoubleSide});
const elementalFX=new T.MeshBasicMaterial({side:T.DoubleSide,fog:false});
// Volcanic Hit can throw fifteen lit rocks on the same frame. They must
// keep the Standard shader, including its normal and light response, and
// must never enter the unlit drop group that shares this geometry.
const stoneBatch=new T.InstancedMesh(drop,boulder,32);
stoneBatch.instanceMatrix.setUsage(T.DynamicDrawUsage);
stoneBatch.frustumCulled=false;stoneBatch.visible=false;stoneBatch.count=0;
scene.add(stoneBatch);
function effectInstances(g,m){
 // A splash and a spell can use the same sphere. The first belongs in
 // atmospheric fog, the second uses the palette's undimmed attack tint.
 const key=m.fog?g:g.id;
 let set=instanceSets.get(key);
 if(!set){
   // Flame tongues and the crest are vertex-painted. These geometries
   // never use flat tint materials. Preserve the full colour gradient.
   const mesh=new T.InstancedMesh(g,m===flamePaint?flamePaint:m.fog?sharedFX:elementalFX,192);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
   mesh.setColorAt(0,m.color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   scene.add(mesh);set={mesh};instanceSets.set(key,set)
 }
 return set.mesh
}
// The only alpha-blended meshes in combat are root-level spell pieces
// and the two contact shadows. Preserve their far-to-near ordering. Only
// combine adjacent pieces of the same kind and geometry. Other surfaces,
// including depth-writing pools, split runs without being batched.
const blendOrder=[],blendBatches=[],blendView=new T.Matrix4(),blendPoint=V();
const blendGlow=glows[0].clone(),blendMist=mistMat.clone(),blendFoam=foam[0].clone();
for(const m of [blendGlow,blendMist,blendFoam])m.color.setHex(0xffffff);
blendFoam.forceSinglePass=true;
function blendMesh(geometry,material){
 const mesh=new T.InstancedMesh(geometry,material,32);
 mesh.visible=mesh.frustumCulled=false;mesh.count=0;
 mesh.boundingSphere=new T.Sphere();mesh.setColorAt(0,material.color);
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
 mesh.instanceColor.setUsage(T.DynamicDrawUsage);
 scene.add(mesh);instanceSets.set(mesh,{mesh});blendBatches.push(mesh)
}
function queueBlends(){
 const list=blendOrder;
 if(list.length<2){list.length=0;return}
 for(const b of actors)if(b.shade.visible)list.push(b.shade);
 camera.updateMatrixWorld();
 blendView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 for(const o of list){
   o.updateMatrix();
   const g=o.geometry,m=o.material;
   if(!g.boundingSphere)g.computeBoundingSphere();
   o.userData.blendZ=blendPoint.copy(g.boundingSphere.center).applyMatrix4(o.matrix).applyMatrix4(blendView).z;
   o.userData.blendMat=m===mistMat?blendMist:glows.includes(m)?blendGlow:foam.includes(m)?blendFoam:null
 }
 list.sort((a,b)=>b.userData.blendZ-a.userData.blendZ||a.id-b.id);
 let next=0;
 for(let i=0;i<list.length;){
   const first=list[i],m=first.userData.blendMat;
   let end=i+1;
   if(m)while(end<list.length&&list[end].userData.blendMat===m&&list[end].geometry===first.geometry)end++;
   // Leave ambiguous depth ties and overflow as separate draws.
   if(end-i>1&&end-i<=32&&next<blendBatches.length&&
      (!i||list[i-1].userData.blendZ!==first.userData.blendZ)&&
      (end===list.length||list[end].userData.blendZ!==list[end-1].userData.blendZ)){
     const mesh=blendBatches[next++];
     mesh.material=m;mesh.geometry=first.geometry;
     mesh.boundingSphere.center.copy(first.geometry.boundingSphere.center).applyMatrix4(first.matrix);
     for(let j=i;j<end;j++){
       const o=list[j];
       mesh.setMatrixAt(mesh.count,o.matrix);mesh.setColorAt(mesh.count++,o.material.color);
       batched.push(o);o.visible=false
     }
   }
   i=end
 }
 list.length=0
}
function queueInstance(o){
 if(compactMode&&o.visible&&o.geometry===drop&&o.material===boulder&&stoneBatch.count<stoneBatch.instanceMatrix.count){
   o.updateMatrix();stoneBatch.setMatrixAt(stoneBatch.count++,o.matrix);
   batched.push(o);o.visible=false;return
 }
 const m=o.material;
 if(compactMode&&o.visible&&m.transparent){blendOrder.push(o);return}
 if(!o.visible||!m.isMeshBasicMaterial||m.transparent||m.map||(m.vertexColors&&m!==flamePaint)||m.side!==T.DoubleSide)return;
 const batch=effectInstances(o.geometry,m);
 if(batch.count>=batch.instanceMatrix.count)return;
 o.updateMatrix();batch.setMatrixAt(batch.count,o.matrix);batch.setColorAt(batch.count,m.color);
 batch.count++;batched.push(o);o.visible=false
}
// Group the mobile fighter in a single draw. Consolidated parts and
// scuffs are joint-local, so several meshes may share one transform.
// Keep the flexible vertices contiguous for two small ranged uploads.
// Append the marks by severity, changing only draw count at HP thresholds.
const mobileRigs=new WeakMap(),rigPass=[];
function copyTriples(to,from,offset,map){
 for(let k=0;k<map.length;k++,offset+=3){
   const j=map[k];
   to[offset]=from[j];to[offset+1]=from[j+1];to[offset+2]=from[j+2]
 }
}
function copyRigAttribute(to,attr,part){
 if(!part.order){to.array.set(attr.array,3*part.offset);return}
 const source=attr.array,dest=to.array;
 for(let j=0;j<part.order.length;j++){
   const k=3*part.order[j];
   dest[k]=source[3*j];dest[k+1]=source[3*j+1];dest[k+2]=source[3*j+2]
 }
}
function mobileRig(b){
 const parts=[],flex=[],joints=[],marks=b.wear.marks.slice().sort((a,b)=>a.tier-b.tier);
 let vertices=0,indices=0;
 function add(o,geo,node){
   let id=joints.indexOf(node);
   if(id===-1){id=joints.length;joints.push(node)}
   parts.push({o,geo,id,offset:vertices,version:geo.attributes.color.version});
   vertices+=geo.attributes.position.count;indices+=geo.index.count
 }
 b.g.traverseVisible(o=>{
   if(!o.isMesh||o.material!==b.paint||!o.geometry.index||o.geometry.userData.scuff)return;
   const full=o.geometry,geo=full.userData.facial?full:reducedBodies.get(full)||full;
   if(geo.attributes.position.usage===T.DynamicDrawUsage)flex.push({o,geo});
   else add(o,geo,o.parent)
 });
 const rigidEnd=vertices,rigidCount=parts.length;
 for(const {o,geo} of flex){
   if(joints.length>=32&&!joints.includes(o.parent))break;
   add(o,geo,o.parent)
 }
 flex.length=parts.length-rigidCount;
 // The rigid wrist bases and inner sails never move in joint space.
 // Pack only vertices with nonzero skin weights into the uploaded span.
 // Preserve face order and remap colours, normals and joint IDs together.
 const flexEnd=vertices,baseCount=parts.length;
 let flexStart=rigidEnd;
 for(let i=rigidCount;i<baseCount;i++){
   const g=parts[i].geo,offsets=g.userData.bendOffsets;
   if(offsets)flexStart+=g.attributes.position.count-offsets.length
 }
 const flexCount=flexEnd-flexStart;
 const drawCounts=[indices];
 let mark=0;
 for(let tier=1;tier<=4;tier++){
   while(mark<marks.length&&marks[mark].tier===tier){
     const {mesh,joint}=marks[mark++];add(mesh,mesh.geometry,joint)
   }
   drawCounts.push(indices)
 }
 // 32 * (4+3) vectors leaves room for built-in matrices even at the
 // WebGL2 minimum of 256 vertex uniform vectors. Fall back for larger rigs.
 if(joints.length<2||joints.length>32||vertices>65535)return null;
 const geo=new T.BufferGeometry();
 for(const key of ['position','normal','color'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(vertices*3),3));
 for(const a of [geo.attributes.position,geo.attributes.normal])a.setUsage(T.DynamicDrawUsage);
 const joint=new Uint8Array(vertices),index=new Uint16Array(indices);
 let at=0,still=rigidEnd,bending=flexStart;
 for(const [i,part] of parts.entries()){
   const {geo:g,id}=part,count=g.attributes.position.count;
   if(i>=rigidCount&&i<baseCount){
     const offsets=g.userData.bendOffsets;
     if(offsets){
       const order=part.order=new Uint16Array(count).fill(65535);
       for(const k of offsets)order[k/3]=bending++;
       for(let j=0;j<count;j++)if(order[j]===65535)order[j]=still++
     }else{part.offset=bending;bending+=count}
   }
   for(const key of ['position','normal','color'])copyRigAttribute(geo.attributes[key],g.attributes[key],part);
   if(part.order){
     for(const v of part.order)joint[v]=id;
     for(const j of g.index.array)index[at++]=part.order[j]
   }else{
     joint.fill(id,part.offset,part.offset+count);
     for(const j of g.index.array)index[at++]=part.offset+j
   }
 }
 parts.length=baseCount;
 geo.setAttribute('jointIndex',new T.BufferAttribute(joint,1));
 geo.setIndex(new T.BufferAttribute(index,1));
 const material=b.paint.clone();
 material.defines={RIGID_JOINTS:32};
 const eye=new Float32Array(32*16),normal=new Float32Array(32*9);
 material.uniforms={pulse:b.paint.uniforms.pulse,jointEye:{value:eye},jointNormal:{value:normal}};
 const mesh=new T.Mesh(geo,material);
 mesh.visible=false;mesh.frustumCulled=false;
 // This callback runs after the camera, world and animation transforms
 // have all been updated. Use inverse transpose for nonuniform joint scales.
 mesh.onBeforeRender=(renderer,world,camera)=>{
   for(let i=0;i<joints.length;i++){
     const o=joints[i];
     o.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld).toArray(eye,16*i);
     o.normalMatrix.getNormalMatrix(o.modelViewMatrix).toArray(normal,9*i)
   }
 };
 scene.add(mesh);
 return {mesh,parts,joints,marks,drawCounts,rigidEnd,flexEnd,flexStart,flexCount,flex}
}
function queueRig(b){
 // 32 joint matrices and normal bases require 224 vertex uniform vectors.
 if(renderer.capabilities.maxVertexUniforms<232)return;
 if(!mobileRigs.has(b))mobileRigs.set(b,mobileRig(b));
 const rig=mobileRigs.get(b);
 if(!rig)return;
 const {mesh,parts,marks,drawCounts,flexStart,flexCount,flex}=rig,col=mesh.geometry.attributes.color;
 mesh.geometry.setDrawRange(0,drawCounts[b.wearTier||0]);
 for(const {mesh:mark} of marks)if(mark.visible&&mark.parent){mark.visible=false;batched.push(mark)}
 if(flexCount){
   const {position,normal}=mesh.geometry.attributes;
   let at=3*flexStart;
   for(const {geo} of flex){
     const offsets=geo.userData.bendOffsets;
     if(offsets){
       copyTriples(position.array,geo.attributes.position.array,at,offsets);
       copyTriples(normal.array,geo.attributes.normal.array,at,offsets);
       at+=3*offsets.length
     }else{
       position.array.set(geo.attributes.position.array,at);
       normal.array.set(geo.attributes.normal.array,at);
       at+=geo.attributes.position.array.length
     }
   }
   for(const a of [position,normal]){
     a.clearUpdateRanges();a.addUpdateRange(3*flexStart,3*flexCount);a.needsUpdate=true
   }
 }
 for(const part of parts){
   const source=part.geo.attributes.color;
   if(part.version!==source.version){
     copyRigAttribute(col,source,part);
     if(part.order)col.addUpdateRange(3*rig.rigidEnd,3*(rig.flexEnd-rig.rigidEnd));
     else col.addUpdateRange(part.offset*3,source.array.length);
     col.needsUpdate=true;part.version=source.version
   }
   part.o.visible=false
 }
 mesh.visible=true;rigPass.push(rig)
}
// Compile the clash variants with the menu, before either player fires.
// These proxy meshes never enter the scene or submit a draw.
let clashPrepared=false;
function primeClash(){
 // Allocate the common stream, projectile and heavy groups while the
 // title is visible. No GPU readback, dummy draw or on-screen effects.
 for(const full of [fxBall,drop,coil,jetPulse,jetCore,fxRing,attackRing,rock,blade,wake,breaker,flameGeometry,lightning,petal,thorn]){
   const geo=compactMode&&simpleFX.get(full)||full;
   effectInstances(geo,full===breaker||full===flameGeometry?flamePaint:elementalFX);
   if(full===fxBall||full===fxRing||full===rock)effectInstances(geo,sharedFX)
 }
 for(let i=0;i<10;i++)blendMesh(fxBall,blendMist);
 const preview=new T.Group();
 for(const [geo,material] of [[fxBall,sharedFX],[fxBall,elementalFX],[flameGeometry,flamePaint],
        [fxBall,blendFoam],[fxBall,blendMist],[planeGlow,blendGlow]]){
   const o=new T.InstancedMesh(geo,material,1);
   o.setColorAt(0,material.color);
   preview.add(o)
 }
 // Fighter rings and destructible pillars first appear on battle entry.
 preview.add(new T.Mesh(fxRing,hot),new T.Mesh(glacialRocks[0],glacialMaterial));
 preview.add(new T.Mesh(fxBall,mistMat),new T.Mesh(planeGlow,glows[0]));
 // The first tsunami and volcanic impact use different material
 // programs from the streams. Warm these behind the title as well.
 preview.add(new T.Mesh(fxBall,foam[0]),new T.Mesh(floorDisk,poolMat),
             new T.Mesh(floorDisk,lavaMat),new T.Mesh(drop,boulder),new T.InstancedMesh(drop,boulder,1));
 renderer.compile(preview,camera,scene);
 clashPrepared=true
}
// Keep the existing sector visibility and frustum checks, but submit each
// run of visible geometry from a single static position and colour stream.
// Camera movement then changes only the ranges, never the vertex buffer.
let mobileForest;
function packForest(){
 const geo=new T.BufferGeometry(),parts=[];
 const length=grovePieces.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
 const positions=new T.BufferAttribute(new Float32Array(length*3),3);
 const colours=new T.BufferAttribute(new Float32Array(length*3),3);
 let offset=0;
 for(const o of grovePieces){
   o.updateWorldMatrix(true,false);
   const {position,color}=o.geometry.attributes;
   const count=position.count;
   const p=position.clone().applyMatrix4(o.matrixWorld);
   positions.array.set(p.array,offset*3);colours.array.set(color.array,offset*3);
   parts.push({o,offset,count});offset+=count
 }
 geo.setAttribute('position',positions);geo.setAttribute('color',colours);
 const mesh=new T.Mesh(geo,[grovePieces[0].material]);
 mesh.frustumCulled=false;mesh.visible=false;
 scene.add(mesh);
 return {mesh,parts,view:new T.Matrix4(),frustum:new T.Frustum()}
}
function queueForest(){
 const {mesh,parts,view,frustum}=mobileForest??=packForest();
 camera.updateMatrixWorld();
 frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const groups=mesh.geometry.groups;
 let runs=0,run=null;
 for(const {o,offset,count} of parts){
   if(!o.visible||!o.parent.visible)continue;
   batched.push(o);o.visible=false;
   if(!frustum.intersectsObject(o))continue;
   if(run&&run.start+run.count===offset){run.count+=count;continue}
   run=groups[runs]??(groups[runs]={materialIndex:0});
   run.start=offset;run.count=count;runs++
 }
 groups.length=runs;
 mesh.visible=runs>0
}
function beginPass(){
 if(renderer.software)return;
 if(!clashPrepared)primeClash();
 if(compactMode&&!arenaIndex)queueForest();
 for(let i=0;i<drawn;i++){
   const o=fxCache[i];
   const smaller=compactMode&&simpleFX.get(o.geometry);
   if(smaller){lodSwaps.push(o,o.geometry);o.geometry=smaller}
   queueInstance(o)
 }
 for(const item of effects)queueInstance(item.o);
 for(const o of shatteredStone.meshes)if(o.visible)queueInstance(o);
 queueBlends();
 if(stoneBatch.count){
   // Quality changes can update materials on objects already in the scene.
   stoneBatch.material=boulder;stoneBatch.visible=true;
   const a=stoneBatch.instanceMatrix;
   a.clearUpdateRanges();a.addUpdateRange(0,stoneBatch.count*a.itemSize);a.needsUpdate=true
 }
 for(const {mesh} of instanceSets.values())if(mesh.count){
   mesh.visible=true;
   for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
     a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
   }
 }
 if(compactMode)for(const b of actors)if(b.g.visible){
  queueRig(b);
  b.g.traverseVisible(o=>{
   if(!o.isMesh||o.geometry.userData.facial)return;
   const low=reducedBodies.get(o.geometry);
   if(low){lodSwaps.push(o,o.geometry);o.geometry=low}
  })
 }
}
function finishPass(){
 if(renderer.software)return;
 if(mobileForest)mobileForest.mesh.visible=false;
 for(const {mesh,parts} of rigPass){
  mesh.visible=false;
  for(const part of parts)part.o.visible=true
 }
 rigPass.length=0;
 for(let i=0;i<lodSwaps.length;i+=2)lodSwaps[i].geometry=lodSwaps[i+1];
 lodSwaps.length=0;
 for(const o of batched)o.visible=true;
 batched.length=0;stoneBatch.visible=false;stoneBatch.count=0;
 for(const {mesh} of instanceSets.values()){mesh.visible=false;mesh.count=0}
}
// Sample existing positions and colour stops so compact flame tongues keep
// their outline. Effects retain the exact same world paths and impact times.
function sharedGrid(g,cols,rows,step){
 const shape=new T.BufferGeometry(),index=[];
 const stride=cols/step+1;
 for(const [id,attr] of Object.entries(g.attributes)){
  const out=new T.BufferAttribute(new Float32Array((rows/step+1)*stride*attr.itemSize),attr.itemSize);
  let at=0;
  for(let j=0;j<=rows;j+=step)for(let i=0;i<=cols;i+=step)out.copyAt(at++,attr,j*(cols+1)+i);
  shape.setAttribute(id,out)
 }
 for(let j=0;j<rows/step;j++)for(let i=0;i<cols/step;i++){
  const a=j*stride+i,b=a+stride;
  index.push(a,a+1,b,b,a+1,b+1)
 }
 shape.setIndex(index);return shape
}
const simpleFX=new Map([
 [flameGeometry,sharedGrid(flameGeometry,12,18,2)],
 [breaker,sharedGrid(breaker,20,12,2)],
 [fxBall,new T.SphereGeometry(1,5,3)],
 [jetPulse,new T.TorusGeometry(1,.16,3,10)],
 [attackRing,new T.TorusGeometry(1,.084,3,18)],
 [fxRing,new T.TorusGeometry(1,.034,3,16)]
]);

// Small software rasterizer for browsers without WebGL. Use the same scene,
// articulated geometry, depth and camera matrices. Skip GPU-only materials.
function softwareRenderer(canvas,context){
 let ratio=1,width=0,height=0,image,pixels,depth;
 let terrainPixels,terrainDepth,layers,previousView=new T.Matrix4(),visibility=-1,holes=-1;
 let snapshotValid=false;
 // Blend a fixed-colour vapour layer with integer lookups. Each table
 // applies exactly the same alpha curve and truncation as pack().
 const pixelRadial=new Float32Array(256),hazeRed=new Uint8Array(65536),
       hazeGreen=new Uint8Array(65536),hazeBlue=new Uint8Array(65536);
 for(let j=0;j<256;j++){
  const d=Math.sqrt(j/255);
  pixelRadial[j]=d<.44?.56-d*(.26/.44):.30*(1-d)/.56;
  const a=pixelRadial[j];
  for(let x=0,i=j*256;x<256;x++,i++){
    const base=x*(1-a);
    hazeRed[i]=base+224*a;hazeGreen[i]=base+249*a;hazeBlue[i]=base+255*a
  }
 }
 const mists=[],puffCenter=V(),frontDepth=new Float32Array(256),hemisphere=new Float32Array(256);
 for(let j=0;j<256;j++)hemisphere[j]=Math.sqrt(1-j/255);
 // Additive glows and vapour need alpha, unlike the opaque z buffer.
 function vapour(o){
  const center=puffCenter.copy(o.position).applyMatrix4(camera.matrixWorldInverse),m=camera.projectionMatrix.elements;
  const distance=-center.z;
  if(distance<.5)return;
  center.applyMatrix4(camera.projectionMatrix);
  let x=(1+center.x)*width*.5,y=(1-center.y)*height*.5,r=o.scale.x*.58*height*m[5]/distance;
  if(r<1)return;
  // Steam is translucent and must respect the opaque depth already
  // written by bodies and scenery. Use the same radial bin as alpha
  // for a rounded front edge. As on WebGL, vapour never writes depth.
  for(let j=0;j<256;j++)frontDepth[j]=1/Math.max(camera.near,distance-o.scale.z*hemisphere[j]);
  // Blend into the same image. Drawing gradients on the canvas after a
  // putImageData used to require another series of browser paint operations.
  const l=Math.max(0,Math.floor(x-r)),end=Math.min(width,Math.ceil(x+r)),scale=255/(r*r);
  for(let py=Math.max(0,Math.floor(y-r));py<Math.min(height,y+r);py++){
   const row=(py-y)**2*scale;
   const half=Math.sqrt(Math.max(0,(255-row)/scale));
   const last=Math.min(end,Math.ceil(x+half));
   for(let px=Math.max(l,Math.floor(x-half)+1),i=py*width+px;px<last;px++,i++){
    const bin=(row+(px-x)**2*scale)|0;
    if(depth[i]>frontDepth[bin])continue;
    const k=bin<<8,c=pixels[i];
    pixels[i]=0xff000000|hazeRed[k|(c&255)]|(hazeGreen[k|((c>>>8)&255)]<<8)|(hazeBlue[k|((c>>>16)&255)]<<16)
   }
  }
 }
 const mvp=new T.Matrix4(),view=new T.Matrix4(),mv=new T.Matrix4(),normal=new T.Matrix3();
 const visibleRegion=new T.Frustum(),swatches=new WeakMap();
 let xy=new Float32Array(4096),rgb=new Int32Array(4096);
 function size(w,h){
  const s=Math.min(ratio,Math.sqrt(440000/(w*h)));
  const nw=Math.max(2,Math.floor(w*s)),nh=Math.max(2,Math.floor(h*s));
  if(nw===width&&nh===height)return;
  width=canvas.width=nw;height=canvas.height=nh;
  image=context.createImageData(width,height);pixels=new Uint32Array(image.data.buffer);
  depth=new Float32Array(width*height);
  terrainPixels=new Uint32Array(width*height);terrainDepth=new Float32Array(width*height);
  snapshotValid=false;
 }
 function pack(r,g,b){
  return 0xff000000|(Math.min(255,r)|0)|((Math.min(255,g)|0)<<8)|((Math.min(255,b)|0)<<16)
 }
 // Scan convert each face in two trapezoids. Project once per shared
 // vertex, reject outside the viewport before any per-pixel work.
 function triangle(i,j,k,c){
  let ay=xy[i+1],by=xy[j+1],cy=xy[k+1];
  if((ay<=0&&by<=0&&cy<=0)||(ay>=height&&by>=height&&cy>=height))return;
  if((xy[i]<=0&&xy[j]<=0&&xy[k]<=0)||(xy[i]>=width&&xy[j]>=width&&xy[k]>=width))return;
  if(ay>by){let a=ay;ay=by;by=a;a=i;i=j;j=a}
  if(by>cy){let a=by;by=cy;cy=a;a=j;j=k;k=a}
  if(ay>by){let a=ay;ay=by;by=a;a=i;i=j;j=a}
  let y=ay<=0?0:Math.ceil(ay)|0,stop=cy>=height?height:Math.ceil(cy)|0;
  if(y>=stop)return;
  const ax=xy[i],bx=xy[j],cx=xy[k];
  const az=xy[i+2],bz=xy[j+2],cz=xy[k+2];
  if(!az||!bz||!cz)return;
  const ac=1/(cy-ay),dx=(cx-ax)*ac,dz=(cz-az)*ac;
  const span=bx-ax-dx*(by-ay);
  if(span<.001&&span>-.001)return;
  const zx=(bz-az-dz*(by-ay))/span;
  let x1=ax+dx*(y-ay),z1=az+dz*(y-ay);
  for(let half=0;half<2;half++){
   const end=half?stop:Math.min(stop,Math.ceil(by)|0);
   if(y>=end)continue;
   const step=half?(cx-bx)/(cy-by):(bx-ax)/(by-ay);
   let x2=half?bx+step*(y-by):ax+step*(y-ay);
   for(;y<end;y++,x1+=dx,x2+=step,z1+=dz){
    // Clipping before ceil keeps the inner loop in integer screen space.
    const left=span>0?x1:x2,edge=span>0?x2:x1;
    const l=left<=0?0:Math.ceil(left)|0,h=edge>=width?width:Math.ceil(edge)|0;
    if(l>=h)continue;
    let z=z1+zx*(l-x1);
    const right=y*width+h;
    for(let p=y*width+l;p<right;p++,z+=zx){
     if(z>depth[p]){depth[p]=z;pixels[p]=c}
    }
   }
  }
 }
 function scenery(geo,m){
  let data=swatches.get(geo);
  if(!data){
   const pos=geo.attributes.position.array,col=geo.attributes.color.array;
   const colors=new Int32Array(pos.length/9),indices=new Uint32Array(pos.length/3);
   const vertices=[],order=new Map();
   for(let i=0;i<pos.length;i+=3){
    const key=pos[i]+','+pos[i+1]+','+pos[i+2];
    if(!order.has(key)){order.set(key,vertices.length);vertices.push(pos[i],pos[i+1],pos[i+2])}
    indices[i/3]=order.get(key);
    if(i%9===0)colors[i/9]=pack(255*Math.sqrt(col[i]),255*Math.sqrt(col[i+1]),255*Math.sqrt(col[i+2]))
   }
   data={colors,indices,vertices:new Float32Array(vertices)};swatches.set(geo,data)
  }
  const {vertices:v,indices,colors}=data;
  for(let i=0;i<v.length;i+=3){
   const x=v[i],y=v[i+1],z=v[i+2],w=m[3]*x+m[7]*y+m[11]*z+m[15];
   if(w<camera.near||w>camera.far){xy[i+2]=0;continue}
   const inv=1/w;
   xy[i]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)*width*.5;
   xy[i+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*height*.5;xy[i+2]=inv
  }
  for(let j=0,f=0;j<indices.length;j+=3,f++){
   const a=indices[j],b=indices[j+1],c=indices[j+2];
   if(geo.userData.solid&&(xy[b]-xy[a])*(xy[c+1]-xy[a+1])<(xy[b+1]-xy[a+1])*(xy[c]-xy[a]))continue;
   triangle(a,b,c,colors[f])
  }
 }
 function mesh(o){
  if(!o.isMesh||o.userData.gpuOnly||o===sky||o.material.map||o.material.userData.ground)return;
  if(o.material===mistMat){mists.push(o);return}
  const original=o.geometry;
  const geo=compactMode?(budgetBodies.get(original)||simpleFX.get(original)||reducedBodies.get(original)||original):
             (simpleFX.get(original)||reducedBodies.get(original)||original);
  const mat=o.material,arr=geo.attributes.position.array;
  if(geo.userData.landscape)return;
  const norm=geo.attributes.normal?.array,col=geo.attributes.color?.array;
  if(xy.length<arr.length){xy=new Float32Array(arr.length*2);rgb=new Int32Array(arr.length*2)}
  mvp.multiplyMatrices(view,o.matrixWorld);mv.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld);
  normal.getNormalMatrix(mv);
  const m=mvp.elements,n=normal.elements,c=mat.color;
  const lens=mat===lenses[0]||mat===lenses[1],water=mat===lakeSurface;
  if(water)return;

  const pulse=mat.uniforms?.pulse?.value||0;
  let red=c?.r??.04,green=c?.g??.28,blue=c?.b??.64;
  if(lens){red=mat===lenses[0]?1:.02;green=.46;blue=mat===lenses[0]?.03:1}
  for(let i=0;i<arr.length;i+=3){
   const x=arr[i],y=arr[i+1],z=arr[i+2],w=m[3]*x+m[7]*y+m[11]*z+m[15];
   if(w<camera.near||w>camera.far){xy[i+2]=0;continue}
   xy[i]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*width*.5;
   xy[i+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*height*.5;xy[i+2]=1/w;
   let light=1;
   if(norm&&!mat.userData.elementLight){
    const a=norm[i],b=norm[i+1],d=norm[i+2];
    const nx=n[0]*a+n[3]*b+n[6]*d,ny=n[1]*a+n[4]*b+n[7]*d,nz=n[2]*a+n[5]*b+n[8]*d;
    light=.73+.36*(-.45*nx+.7*ny+.55*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz+.000001)
   }
   if(col){red=col[i];green=col[i+1];blue=col[i+2]}
   if(pulse){red+=(1-red)*pulse;green+=(.94-green)*pulse;blue+=(.82-blue)*pulse}
   if(lens){
    const pupil=x*x*3+y*y*1.45<.48;
    rgb[i]=x<-.13&&y>.24&&y<.52?0xffffffff:pupil?0xff200c08:pack(255*red,134,255*blue)
   }else rgb[i]=pack(255*light*Math.sqrt(red),255*light*Math.sqrt(green),255*light*Math.sqrt(blue))
  }
  const idx=geo.index?.array;
  if(idx){for(let j=0;j<idx.length;j+=3)triangle(3*idx[j],3*idx[j+1],3*idx[j+2],rgb[3*idx[j]])}
  else for(let j=0;j<arr.length;j+=9)triangle(j,j+3,j+6,rgb[j])
 }
 function render(){
  camera.updateMatrixWorld();scene.updateMatrixWorld();view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);visibleRegion.setFromProjectionMatrix(view);

  // Camera-relative cache, including the depth buffer. Keep the scenery
  // static only when the view, visible sectors and both swim holes match.
  // All moving actors, streams, waterfalls, shadows and hazards redraw.
  if(!layers){
   layers=[];scene.traverse(o=>{if(o.geometry?.userData.landscape)layers.push(o)})
  }
  let mask=0;
  for(let j=0;j<layers.length;j++)if(layers[j].visible&&layers[j].parent.visible)mask|=1<<j;
  const lake=basin.value,lake2=secondLake.value;
  const hole=(lake.z>0?(lake.x>0?1:2):0)|(lake2.z>0?(lake2.x>0?1:2):0);
  let reuse=snapshotValid&&mask===visibility&&holes===hole;
  if(reuse)for(let i=0;i<16;i++){
   if(Math.abs(view.elements[i]-previousView.elements[i])>.00002){reuse=false;break}
  }
  if(reuse){pixels.set(terrainPixels);depth.set(terrainDepth)}
  else{
   visibility=mask;holes=hole;previousView.copy(view);
  for(let y=0;y<height;y++){
   const f=Math.min(1,y*2.8/height+.16);
   pixels.fill(arenaIndex?pack(58+198*f,39+95*f,112+34*f):pack(86+f*162,183+f*65,241-f*26),y*width,(y+1)*width)
  }
  depth.fill(0);
  // Floor layers draw first. Cut out the local lake by ray intersection
  // to show the swimmer below its surface, matching the WebGL depth rule.
  const land=backdrop.pixels;
  {
   const world=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
   for(let y=0;y<height;y++){
    const v=(1-2*y/height)/proj[5],dy=v*world[5]-world[9];
    if(dy>=0)continue;
    const k=-(camera.position.y+.014)/dy,dx=camera.position.x+k*(v*world[4]-world[8]),dz=camera.position.z+k*(v*world[6]-world[10]);
    const stride=2*k/(width*proj[0]),xs=stride*world[0],zs=stride*world[2];
    const groundDepth=1/k,poolDepth=1/(k+5);
    let px=dx-k*world[0]/proj[0],pz=dz-k*world[2]/proj[0];
    // Clip each scanline analytically against the 64-unit map before
    // sampling the atlas. The dry case needs no lake tests or per-pixel
    // depth stores. Both apertures still use the original world-space test.
    const row=y*width;
    if(k<135){
     pixels.fill(arenaIndex?0xff442945:0xff976a28,row,row+width);
     depth.fill(groundDepth,row,row+width)
    }
    let left=0,right=width;
    if(xs>0){left=Math.max(left,Math.ceil((-32-px)/xs));right=Math.min(right,Math.ceil((32-px)/xs))}
    else if(xs<0){left=Math.max(left,Math.floor((32-px)/xs)+1);right=Math.min(right,Math.floor((-32-px)/xs)+1)}
    else if(px< -32||px>=32)continue;
    if(zs>0){left=Math.max(left,Math.ceil((-32-pz)/zs));right=Math.min(right,Math.ceil((32-pz)/zs))}
    else if(zs<0){left=Math.max(left,Math.floor((32-pz)/zs)+1);right=Math.min(right,Math.floor((-32-pz)/zs)+1)}
    else if(pz< -32||pz>=32)continue;
    if(left>=right)continue;
    px+=xs*left;pz+=zs*left;
    if(k>=135)depth.fill(groundDepth,row+left,row+right);
    if(!hole){
     for(let at=row+left;at<row+right;at++,px+=xs,pz+=zs){
      pixels[at]=land[(((pz+32)*16|0)<<10)+((px+32)*16|0)]
     }
    }else for(let at=row+left;at<row+right;at++,px+=xs,pz+=zs){
     const inPool=(lake.z>0&&(px-lake.x)**2+(pz-lake.y)**2<lake.z)||(lake2.z>0&&(px-lake2.x)**2+(pz-lake2.y)**2<lake2.z);
     pixels[at]=inPool?0xff995713:land[(((pz+32)*16|0)<<10)+((px+32)*16|0)];
     if(inPool)depth[at]=poolDepth
    }
   }
  }
   for(let j=0;j<layers.length;j++){
    const item=layers[j];
    if(!(mask&(1<<j))||!visibleRegion.intersectsObject(item))continue;
    const geo=item.geometry,sz=geo.attributes.position.array.length;
    if(xy.length<sz){xy=new Float32Array(sz);rgb=new Int32Array(sz)}
    scenery(geo,mvp.multiplyMatrices(view,item.matrixWorld).elements)
   }
   terrainPixels.set(pixels);terrainDepth.set(depth);snapshotValid=true
  }
  // Intersect the same ground plane as the scenery. Walk each row only
  // across the projected square; foreground rocks keep their depth.
  const world=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
  for(const b of actors){
   if(!b.shade.visible)continue;
   const n=shadeSize,sh=b.shade,alpha=sh.material.map.image.data,scale=n/(shadeSpan*sh.scale.x);
   // Most of the shadow plane is empty. Restrict projection to the
   // nonzero footprint plus the filter guard, including the lifted wings.
   const box=sh.userData.extent;
   let y0=height,y1=0,x0=width,x1=0;
   const corner=V();
   for(let j=0;j<4;j++){
     corner.set(sh.position.x+((j&1?box[2]:box[0])-n*.5)/scale,0,
       sh.position.z+(n*.5-(j&2?box[3]:box[1]))/scale).project(camera);
     const x=(1+corner.x)*width*.5,y=(1-corner.y)*height*.5;
     y0=Math.min(y0,Math.floor(y));y1=Math.max(y1,Math.ceil(y));
     x0=Math.min(x0,Math.floor(x));x1=Math.max(x1,Math.ceil(x))
   }
   x0=Math.max(0,x0);x1=Math.min(width,x1);
   for(let y=Math.max(0,y0);y<Math.min(height,y1);y++){
    const v=(1-2*y/height)/proj[5],dy=v*world[5]-world[9];
    if(dy>=0)continue;
    const k=-(camera.position.y+.014)/dy,atX=(2*x0/width-1)/proj[0];
    const stride=2*k*scale/(width*proj[0]),xs=stride*world[0],zs=-stride*world[2];
    let u=n*.5+scale*(camera.position.x-sh.position.x+k*(atX*world[0]+v*world[4]-world[8]));
    let w=n*.5-scale*(camera.position.z-sh.position.z+k*(atX*world[2]+v*world[6]-world[10]));
    for(let x=x0,i=y*width+x;x<x1;x++,i++,u+=xs,w+=zs){
      if(u<0||w<0||u>=n-1||w>=n-1||depth[i]>1/k+.0001)continue;
      const ix=u|0,iy=w|0,q=ix+n*iy;
      const a0=alpha[q],a1=alpha[q+1],a2=alpha[q+n],a3=alpha[q+n+1];
      if(!(a0|a1|a2|a3))continue;
      const a=(a0+(u-ix)*(a1-a0))*(1-w+iy)+(a2+(u-ix)*(a3-a2))*(w-iy);
      if(!a)continue;
      const c=pixels[i],f=a/255;
      pixels[i]=pack((c&255)*(1-f)+9*f,((c>>8)&255)*(1-f)+19*f,((c>>16)&255)*(1-f)+42*f)
    }
   }
  }
  mists.length=0;scene.traverseVisible(mesh);
  for(const o of mists)vapour(o);context.putImageData(image,0,0)
 }
 return {software:true,domElement:canvas,getPixelRatio:()=>ratio,setPixelRatio(r){ratio=r;if(width)size(innerWidth,innerHeight)},setSize:size,render}
}

// Ballistic crown jets, expanding wavelets and retreating V wakes. No
// particle lives beyond the contact. Use the fixed-capacity spell pool.
const wakeArc=new T.RingGeometry(.942,1,18,1,.18,2.24);
const dustPuff=light(0xe6c592);
function surfaceMotion(){
 if(state.phase==='over'||round.rest)return;
 for(const b of actors){
  const p=b.pos,src=b.shorePoint,l=b.shoreAge;
  if(src&&l<.79){
   const wet=!!b.splash,big=b.splash===2,leaving=b.splash===3,u=l/.79;
   const amp=big?1.3:leaving?.75:.87;
   for(let n=0;n<(wet?3:1);n++){
    const radius=amp*(.7+u*(2.2+.36*n));
    stamp(wakeArc,wet?foam[n%2]:dustPuff,src,radius,radius,1).rotation.set(-pi/2,0,n*2.22+u*.62);
   }
   for(let j=0;j<(big?14:8);j++){
    const a=j*2.4,life=.39+.33*(.5+.5*Math.cos(5*j)),f=l/life;
    if(f>=1)continue;
    const r=(leaving?.46:1)+f*amp*(1.25+.37*Math.sin(j*7));
    const y=.14+(wet?1.18:.47)*4*f*(1-f)*amp*(.71+.33*Math.sin(6.8*j));
    const here=fxPoint(src.x+r*Math.sin(a),y,src.z+r*Math.cos(a));
    const size=(1-f)*.107*amp;
    stamp(fxBall,wet?palette[1][j%3]:dustPuff,here,size,size*(1+2*Math.abs(2*f-1)),size).rotation.z=-.79*Math.sin(a)*(1-f);
   }
  }
  if(!b.afloat&&!b.swim||p.y<-.98&&b.i||p.y>.25)continue;
  const speed=b.v.length(),a=speed>1?Math.atan2(b.v.x,b.v.z):b.g.rotation.y;
  const walk=Math.min(1,speed/6);
  for(let j=0;j<4;j++){
    const f=(time*1.32+j*.25)%1,off=walk*(.13+f*1.93),w=.81+.77*f;
    const v=fxPoint(p.x-Math.sin(a)*off,.078+.018*j,p.z-Math.cos(a)*off);
    stamp(wakeArc,foam[j%2],v,w,w*(.84+.14*walk),1).rotation.set(-pi/2,0,a+(j%2?pi:0)+f*.52)
  }
 }
}

// Environmental flock is purely cosmetic, never part of the authoritative
// battle state. A fixed tick avoids frame-rate-dependent steering.
function stepFlock(birds,dt){
 const n=birds.length;
 for(let i=0;i<n;i++){
  const b=birds[i];let ax=0,ay=0,az=0,cx=0,cy=0,cz=0,vx=0,vy=0,vz=0,count=0;
  for(let j=0;j<n;j++)if(j!==i){
   const q=birds[j],dx=q.x-b.x,dy=q.y-b.y,dz=q.z-b.z,d2=dx*dx+dy*dy+dz*dz;
   if(d2>36)continue;
   cx+=dx;cy+=dy;cz+=dz;vx+=q.vx-b.vx;vy+=q.vy-b.vy;vz+=q.vz-b.vz;count++;
   if(d2<3.24){
    const repel=(3.24-d2)/(d2+.15);
    ax-=dx*repel*.66;ay-=dy*repel*.66;az-=dz*repel*.66
   }
  }
  if(count){ax+=(cx*.24+vx*.55)/count;ay+=(cy*.24+vy*.55)/count;az+=(cz*.24+vz*.55)/count}
  // Stay in a broad ring beyond combat and forest tips; steer tangentially.
  const radius=Math.max(1,Math.hypot(b.x,b.z)),radial=(radius-27)*.68;
  ax+=-b.x/radius*radial-b.z/radius*.95;
  az+=-b.z/radius*radial+b.x/radius*.95;
  ay+=(11.8+1.5*Math.sin(b.phase)-b.y)*.68-b.vy*.42;
  b.nx=b.vx+Math.max(-4,Math.min(4,ax))*dt;
  b.ny=b.vy+Math.max(-4,Math.min(4,ay))*dt;
  b.nz=b.vz+Math.max(-4,Math.min(4,az))*dt;
 }
 for(const b of birds){
  const speed=Math.hypot(b.nx,b.ny,b.nz)||1;
  const s=Math.min(5.5,Math.max(2.8,speed))/speed;
  b.vx=b.nx*s;b.vy=b.ny*s;b.vz=b.nz*s;
  b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
  const r=Math.hypot(b.x,b.z);
  if(r<22||r>34){
   const target=Math.max(22,Math.min(34,r)),nx=b.x/r,nz=b.z/r;
   b.x=nx*target;b.z=nz*target;
   const outward=b.vx*nx+b.vz*nz;
   if((r>34&&outward>0)||(r<22&&outward<0)){b.vx-=outward*nx;b.vz-=outward*nz}
  }
  if(b.y<8||b.y>17){b.y=Math.max(8,Math.min(17,b.y));b.vy*= -.45}
 }
}
const flock=Array.from({length:18},(_,i)=>{
 const group=Math.floor(i/6),a=group*2.1+.41+(i%6)*.042,r=26.3+1.22*(i%3);
 return{x:r*Math.cos(a),z:r*Math.sin(a),y:11.3+(i%4)*.58,
  vx:-3.8*Math.sin(a),vz:3.8*Math.cos(a),vy:0,phase:i*1.43}
});
const flockBuffer=new Float32Array(flock.length*18),flockGeometry=new T.BufferGeometry();
const flockAttribute=new T.BufferAttribute(flockBuffer,3).setUsage(T.DynamicDrawUsage);
flockGeometry.setAttribute('position',flockAttribute);
const flockMesh=new T.Mesh(flockGeometry,new T.MeshBasicMaterial({color:0x374e5c,side:T.DoubleSide,fog:true}));
flockMesh.frustumCulled=false;flockMesh.userData.gpuOnly=true;flockMesh.visible=false;scene.add(flockMesh);
let flockAccumulator=0,flockClock=0;
function tickFlock(dt,enabled,high){
 flockMesh.visible=enabled;
 if(!enabled){flockAccumulator=0;return}
 flockClock+=Math.min(.10,dt);flockAccumulator+=Math.min(.10,dt);
 while(flockAccumulator>=.1){stepFlock(flock,.1);flockAccumulator-=.1}
 const count=high?flock.length:12;
 // One dynamic draw call. Two triangular wings per bird, projected along
 // velocity and yaw; geometry storage is reused for the entire session.
 for(let i=0;i<count;i++){
  const b=flock[i],l=Math.hypot(b.vx,b.vz)||1,fx=b.vx/l,fz=b.vz/l,rx=-fz,rz=fx;
  const x=b.x+b.vx*flockAccumulator,y=b.y+b.vy*flockAccumulator,z=b.z+b.vz*flockAccumulator;
  const wing=.20+.21*Math.sin(flockClock*8.4+b.phase),off=i*18;
  flockBuffer[off]=flockBuffer[off+9]=x+fx*.30;
  flockBuffer[off+1]=flockBuffer[off+10]=y;
  flockBuffer[off+2]=flockBuffer[off+11]=z+fz*.30;
  flockBuffer[off+3]=x+rx*.52-fx*.16;flockBuffer[off+4]=y+wing;flockBuffer[off+5]=z+rz*.52-fz*.16;
  flockBuffer[off+6]=flockBuffer[off+12]=x-fx*.33;
  flockBuffer[off+7]=flockBuffer[off+13]=y-.04;
  flockBuffer[off+8]=flockBuffer[off+14]=z-fz*.33;
  flockBuffer[off+15]=x-rx*.52-fx*.16;flockBuffer[off+16]=y+wing;flockBuffer[off+17]=z-rz*.52-fz*.16
 }
 flockGeometry.setDrawRange(0,count*6);flockAttribute.needsUpdate=true
}

// Optional WebGL2 cinematic tier. Opaque color and depth are rendered once.
// Bloom runs at quarter resolution. Atmospheric scattering integrates a
// finite depth ray through an exponential height medium (unshadowed sun).
// SSR reconstructs the existing horizontal lagoon plane from depth and
// ray-marches reflected view rays into the actual scene color/depth buffers;
// offscreen/occluded misses deliberately leave the original atlas untouched.
const cinematicVertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}
`;
const cinematicExtract=`
uniform sampler2D colorMap;
varying vec2 vUv;
void main(){
 vec3 c=texture2D(colorMap,vUv).rgb;
 float strength=smoothstep(.64,1.00,max(c.r,max(c.g,c.b)));
 gl_FragColor=vec4(c*strength,1.0);
}
`;
const cinematicBlur=`
uniform sampler2D colorMap;
uniform vec2 offset;
varying vec2 vUv;
void main(){
 vec3 c=texture2D(colorMap,vUv).rgb*.227027;
 c+=texture2D(colorMap,vUv+offset*1.384615).rgb*.316216;
 c+=texture2D(colorMap,vUv-offset*1.384615).rgb*.316216;
 c+=texture2D(colorMap,vUv+offset*3.230769).rgb*.070270;
 c+=texture2D(colorMap,vUv-offset*3.230769).rgb*.070270;
 gl_FragColor=vec4(c,1.0);
}
`;
const cinematicDepth=`
uniform sampler2D depthMap;
uniform mat4 inverseProjection;
uniform mat4 cameraWorld;
vec3 unprojectDepth(vec2 uv,float depth){
 vec4 p=inverseProjection*vec4(uv*2.0-1.0,depth*2.0-1.0,1.0);
 return p.xyz/max(p.w,.00001);
}
`;
const cinematicVolume=`
${cinematicDepth}
varying vec2 vUv;
void main(){
 float depth=texture2D(depthMap,vUv).r;
 vec3 eye=unprojectDepth(vUv,depth);
 vec3 ray=normalize((cameraWorld*vec4(normalize(eye),0.0)).xyz);
 vec3 origin=cameraWorld[3].xyz;
 float span=min(length(eye),60.0),ds=span/6.0,transmit=1.0;
 vec3 inScatter=vec3(0.0);
 vec3 sunDir=normalize(vec3(-.45,.23,-.9));
 float forward=max(0.0,dot(ray,sunDir));
 float g=.48;
 float phase=(1.0-g*g)/pow(max(.1,1.0+g*g-2.0*g*forward),1.5);
 vec3 light=vec3(.36,.64,.72)*.45+vec3(1.0,.81,.48)*phase*.26;
 for(int i=0;i<6;i++){
  float height=origin.y+ray.y*(float(i)+.5)*ds;
  float density=.009*exp(-max(height,0.0)*.105);
  float extinction=exp(-density*ds);
  inScatter+=transmit*(1.0-extinction)*light;
  transmit*=extinction;
 }
 gl_FragColor=vec4(inScatter,transmit);
}
`;
const cinematicComposite=`
${cinematicDepth}
uniform sampler2D colorMap;
uniform sampler2D bloomMap;
uniform sampler2D volumeMap;
uniform mat4 cameraView;
uniform mat4 projection;
uniform vec4 poolHole;uniform vec3 waterBowl;
varying vec2 vUv;
bool lagoon(vec3 world){
 vec2 coord=world.xz;
 // Opened swim apertures have no reflective surface in the depth buffer.
 bool a=length(coord+waterBowl.xy)<waterBowl.z && poolHole.x<.5;
 bool b=length(coord-waterBowl.xy)<waterBowl.z && poolHole.y<.5;
 return abs(world.y+.015)<.006 && (a||b);
}
vec4 lagoonReflection(vec3 positionEye){
 vec3 normalEye=normalize((cameraView*vec4(0.0,1.0,0.0,0.0)).xyz);
 vec3 direction=reflect(normalize(positionEye),normalEye);
 vec3 start=positionEye+normalEye*.09;
 for(int i=0;i<12;i++){
  float j=float(i),travel=.28+j*.40+j*j*.075;
  vec3 probe=start+direction*travel;
  vec4 clip=projection*vec4(probe,1.0);
  if(clip.w<=.1)break;
  vec2 uv=clip.xy/clip.w*.5+.5;
  if(uv.x<.02||uv.y<.02||uv.x>.98||uv.y>.98)break;
  float d=texture2D(depthMap,uv).r;
  if(d>.999999)continue;
  vec3 visible=unprojectDepth(uv,d);
  float delta=visible.z-probe.z;
  if(delta>=0.0&&delta<.65+.10*j){
   vec3 reflectedPoint=(cameraWorld*vec4(visible,1.0)).xyz;
   if(reflectedPoint.y<.2)continue;
   vec2 edge=min(uv,1.0-uv);
   float fade=smoothstep(.02,.13,min(edge.x,edge.y))*(1.0-smoothstep(8.0,17.0,travel));
   return vec4(texture2D(colorMap,uv).rgb,fade);
  }
 }
 return vec4(0.0);
}
void main(){
 vec3 base=texture2D(colorMap,vUv).rgb;
 // Restrict expensive ray marching to opaque blue/green water pixels.
 if(base.b>base.r+.045&&base.g>base.r+.025){
  float depth=texture2D(depthMap,vUv).r;
  if(depth<.999999){
   vec3 positionEye=unprojectDepth(vUv,depth);
   vec3 world=(cameraWorld*vec4(positionEye,1.0)).xyz;
   if(lagoon(world)){
    vec4 reflection=lagoonReflection(positionEye);
    vec3 eye=normalize(cameraWorld[3].xyz-world);
    float fresnel=.12+.43*pow(1.0-max(0.0,eye.y),3.0);
    float ripple=.89+.11*sin(world.x*11.0+world.z*7.0);
    base=mix(base,reflection.rgb,reflection.a*fresnel*ripple);
   }
  }
 }
 vec4 mist=texture2D(volumeMap,vUv);
 vec3 bloom=texture2D(bloomMap,vUv).rgb;
 gl_FragColor=vec4(base*mist.a+mist.rgb+bloom*.19,1.0);
 #include <colorspace_fragment>
}
`;
function makeCinematicPost(r){
 const gl=r.getContext(),floatTarget=!!gl.getExtension('EXT_color_buffer_float');
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
 depth.minFilter=depth.magFilter=T.NearestFilter;
 const target=(depthTexture=null,type=T.UnsignedByteType)=>{
  const rt=new T.WebGLRenderTarget(1,1,{type,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
   depthBuffer:!!depthTexture,stencilBuffer:false});
  rt.texture.colorSpace=T.LinearSRGBColorSpace;
  rt.texture.generateMipmaps=false;
  if(depthTexture)rt.depthTexture=depthTexture;
  return rt
 };
 const sceneTarget=target(depth,floatTarget?T.HalfFloatType:T.UnsignedByteType);
 // Floating-point scene color is optional; mobile memory never depends on it.
 const emission=target(),blur=target(),volume=target();
 const passScene=new T.Scene(),passCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const geometry=new T.PlaneGeometry(2,2),sharedDepth={depthMap:{value:depth},inverseProjection:{value:camera.projectionMatrixInverse},cameraWorld:{value:camera.matrixWorld}};
 const pass=(fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader:cinematicVertex,fragmentShader,uniforms,
   depthTest:false,depthWrite:false,toneMapped:false});
 const extract=pass(cinematicExtract,{colorMap:{value:sceneTarget.texture}});
 const blurPass=pass(cinematicBlur,{colorMap:{value:emission.texture},offset:{value:new T.Vector2()}});
 const scatter=pass(cinematicVolume,sharedDepth);
 const poolHole=new T.Vector4();
 const combine=pass(cinematicComposite,{...sharedDepth,colorMap:{value:sceneTarget.texture},bloomMap:{value:emission.texture},
  volumeMap:{value:volume.texture},cameraView:{value:camera.matrixWorldInverse},projection:{value:camera.projectionMatrix},waterBowl,poolHole:{value:poolHole}});
 const quad=new T.Mesh(geometry,extract);quad.frustumCulled=false;passScene.add(quad);
 const size=new T.Vector2();let w=0,h=0,qw=0,qh=0;
 function draw(rt,mat){quad.material=mat;r.setRenderTarget(rt);r.render(passScene,passCamera)}
 function resize(){
  r.getDrawingBufferSize(size);
  const nw=Math.max(1,Math.floor(size.x)),nh=Math.max(1,Math.floor(size.y));
  if(nw===w&&nh===h)return;
  w=nw;h=nh;qw=Math.max(1,Math.ceil(w/4));qh=Math.max(1,Math.ceil(h/4));
  sceneTarget.setSize(w,h);
  for(const rt of [emission,blur,volume])rt.setSize(qw,qh);
  // Explicit framebuffer validation once per resize; failed resources
  // trigger the direct-render fallback instead of producing a black frame.
  for(const rt of [sceneTarget,emission,blur,volume]){
   r.setRenderTarget(rt);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cinematic framebuffer unavailable')
  }
 }
 return {
  draw(){
   // Default renderer already validates GLSL. Record any compiler failure
   // on this path and restore its diagnostic handler before falling back.
   let shaderError=false,previous=r.debug?.onShaderError;
   if(r.debug)r.debug.onShaderError=(...args)=>{shaderError=true;if(previous)previous(...args)};
   try{
    resize();
    r.setRenderTarget(sceneTarget);cinematicLinear.value=1;
    try{r.render(scene,camera)}finally{cinematicLinear.value=0}
    draw(emission,extract);
    blurPass.uniforms.colorMap.value=emission.texture;blurPass.uniforms.offset.value.set(1/qw,0);draw(blur,blurPass);
    blurPass.uniforms.colorMap.value=blur.texture;blurPass.uniforms.offset.value.set(0,1/qh);draw(emission,blurPass);
    draw(volume,scatter);
    poolHole.set(0,0,0,0);
    for(const hole of [basin.value,secondLake.value])if(hole.z>0){
     if(hole.x<0)poolHole.x=1;else poolHole.y=1
    }
    draw(null,combine);
    if(shaderError)throw Error('Cinematic shader unavailable')
   }finally{
    if(r.debug)r.debug.onShaderError=previous;
    r.setRenderTarget(null);
   }
  },
  dispose(){sceneTarget.dispose();depth.dispose();for(const t of [emission,blur,volume])t.dispose();
   for(const m of [extract,blurPass,scatter,combine])m.dispose();geometry.dispose()}
 }
}
let cinematicPost=null,cinematicOwner=null,cinematicUnavailable=new WeakSet();
function releaseCinematic(){
 if(cinematicPost){cinematicPost.dispose();cinematicPost=null;cinematicOwner=null}
}
function renderCinematic(r,enabled){
 if(!enabled||r.software||!r.capabilities?.isWebGL2||cinematicUnavailable.has(r)){r.render(scene,camera);return}
 try{
  if(cinematicOwner!==r){releaseCinematic();cinematicPost=makeCinematicPost(r);cinematicOwner=r}
  cinematicPost.draw()
 }catch(error){
  cinematicUnavailable.add(r);releaseCinematic();
  console.warn('Cinematic effects disabled:',error.message);
  r.setRenderTarget(null);r.render(scene,camera)
 }
}

// Project the moving joints into one small mask per fighter. Both renderers
// sample the same footprint. No shadow-camera pass, scene readback or
// additional draw call is needed for the wings, tail or feet.
const shadeSize=96, shadeSpan=16;
function contactShadow(){
 // Only coverage changes. Keep the same byte values, bilinear filter,
 // tint and projected coordinates without uploading 3 white channels.
 const n=shadeSize,pixels=new Uint8Array(n*n);
 const tex=new T.DataTexture(pixels,n,n,coverageFormat);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 tex.needsUpdate=true;
 const quad=new T.PlaneGeometry(shadeSpan,shadeSpan);
 // Retain the full bounding sphere for culling and transparent sorting.
 // Only the submitted quad shrinks, never the projected texture or mask.
 quad.computeBoundingSphere();
 quad.attributes.position.setUsage(T.DynamicDrawUsage);
 quad.attributes.uv.setUsage(T.DynamicDrawUsage);
 const plane=obj(scene,quad,new T.MeshBasicMaterial({
   map:tex,color:0x09132a,fog:false,transparent:true,depthWrite:false
 }));
 plane.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.a*=texture2D(map,vMapUv).r;');
 };
 plane.rotation.x=-pi/2;
 plane.userData.mask=new Uint8Array(n*n);
 plane.userData.tmp=new Uint8Array(n*n);
 plane.userData.extent=[0,0,n,n];
 return plane
}
// Transparent black still incurs a texture fetch and blending. Follow the
// padded support of the penumbra in four-texel increments. Keep the
// original UV-to-ground mapping for every retained texel.
function cropFootprint(shade,box){
 const n=shadeSize;
 const x0=Math.floor(box[0]/4)*4,x1=Math.ceil(box[2]/4)*4;
 const y0=Math.floor(box[1]/4)*4,y1=Math.ceil(box[3]/4)*4;
 const key=x0|(x1<<8)|(y0<<16)|(y1<<24);
 if(key===shade.userData.crop)return;
 shade.userData.crop=key;
 const {position,uv}=shade.geometry.attributes;
 for(let i=0;i<4;i++){
   const u=((i&1)?x1:x0)/n,v=((i&2)?y0:y1)/n;
   position.setXY(i,(u-.5)*shadeSpan,(v-.5)*shadeSpan);
   uv.setXY(i,u,v)
 }
 position.needsUpdate=uv.needsUpdate=true
}
function castFootprint(b){
 const shade=b.shade,n=shadeSize,scale=n/(shadeSpan*shade.scale.x);
 const {mask,tmp}=shade.userData,tex=shade.material.map,alpha=tex.image.data;
 const lift=Math.max(0,b.pos.y),footing=Math.max(0,1-lift);
 // The key light comes from the left, slightly in front of the creature.
 const sx=.77,sz=-.57;
 shade.position.set(b.pos.x+sx*lift,.032,b.pos.z+sz*lift);
 const body=Math.round(170-6*Math.min(8,lift));
 const wing=body-13;
 mask.fill(0);
 let x=0,y=0,lastX=0,lastY=0,minX=n,minZ=n,maxX=0,maxZ=0;
 function project(node,a=0,h=0,c=0,ground=false){
   const m=node.matrixWorld.elements;
   const altitude=ground?0:Math.max(0,m[1]*a+m[5]*h+m[9]*c+m[13]);
   lastX=x;lastY=y;
   x=n*.5+scale*(m[0]*a+m[4]*h+m[8]*c+m[12]+sx*altitude-shade.position.x);
   y=n*.5-scale*(m[2]*a+m[6]*h+m[10]*c+m[14]+sz*altitude-shade.position.z);
 }
 function disk(r,alpha,x0=x,y0=y){
   const radius=r*n/shadeSpan;
   minX=Math.min(minX,x0-radius);minZ=Math.min(minZ,y0-radius);
   maxX=Math.max(maxX,x0+radius);maxZ=Math.max(maxZ,y0+radius);
   const lo=Math.max(1,Math.ceil(y0-radius)),hi=Math.min(n-2,Math.floor(y0+radius));
   for(let v=lo;v<=hi;v++){
    const w=Math.sqrt(Math.max(0,radius*radius-(v-y0)*(v-y0)));
    const end=Math.min(n-2,Math.floor(x0+w));
    for(let u=Math.max(1,Math.ceil(x0-w));u<=end;u++){
      const j=u+n*v;
      if(mask[j]<alpha)mask[j]=alpha
    }
   }
 }
 function line(r,alpha){
  const count=Math.max(1,Math.ceil(Math.hypot(x-lastX,y-lastY)/(r*n/shadeSpan)));
  for(let j=1;j<=count;j++)disk(r,alpha,lastX+(x-lastX)*j/count,lastY+(y-lastY)*j/count)
 }
 project(b.body,0,-.52,0);disk(.87,body);
 project(b.body,0,.33,b.i?-.39:0);line(b.i===1?1.56:b.i===3?1.26:1.02,body);
 project(b.head);line(.97,body);
 project(b.head,0,0,b.i?.69:1.04);line(.65,body);
 for(let j=0;j<2;j++){
   const side=j?1:-1,foot=b.stride[j].foot;
   project(foot,side*.08,.01,.32);disk(.58,body);
   project(b.stride[j].thigh);line(.45,body);
   project(b.body,side*.63,.62,0);
   if(b.i){
    project(b.legs[1+j*2],side*1.52,0,0);line(.44,body)
   }else{
    project(b.paws[j],side*.49,-.25,.34);line(.43,body);
    const sail=b.sails[j];
    // Fan the shadow across the animated wing joint and its four fingers.
    for(let k=0;k<12;k++){
      const t=k/11;
      project(b.wings[j],side*t*1.48,t*1.204,-t*.495);
      project(sail,side*(2.98*t-.52),-2.05+1.47*t*t,-1.71+.58*t*t);
      line(.24,wing)
    }
    project(sail);project(sail,side*2.85,-.18,-1);line(.17,wing)
   }
   if(footing>0){
    project(foot,side*.08,0,.22,true);
    disk(.59,Math.round(216*footing))
   }
 }
 if(b.i){
   project(b.fan);project(b.fan,0,-.12,-1.67);line(.36,body);
   project(b.fan,0,.75,-2.17);line(.43,body)
 }else{
   project(b.body);
   for(let j=2;j<b.spine.length;j+=2){
    const p=b.spine[j];project(b.body,p.x,p.y,p.z);
    line(.56-.405*j/b.spine.length,body)
   }
 }
 if(footing>0){project(b.g,0,0,0,true);disk(1.3,Math.round(119*footing))}
 // Separable penumbra. Altitude widens the soft border.
 const s=lift>1?2:1,box=shade.userData.extent;
 // Pad for the separable penumbra and bilinear taps. Clamp to the
 // existing ground projection to keep samples inside the texture.
 box[0]=Math.max(0,minX-s-3);box[1]=Math.max(0,minZ-s-3);
 box[2]=Math.min(n,maxX+s+3);box[3]=Math.min(n,maxZ+s+3);
 if(renderer?.isWebGLRenderer)cropFootprint(shade,box);
 // Filter only occupied rows plus the kernel support. Horizontal
 // neighbours outside a row are transparent, never the adjacent row.
 const left=Math.max(0,Math.floor(minX)-s),right=Math.min(n,Math.ceil(maxX)+s+1);
 const low=Math.max(0,Math.floor(minZ)),high=Math.min(n,Math.ceil(maxZ)+1);
 tmp.fill(0);alpha.fill(0);
 const a=Math.max(s,left),beyond=Math.min(n-s,right);
 for(let y=low;y<high;y++){
   const row=y*n;
   for(let j=row+left;j<row+a;j++)tmp[j]=(2*mask[j]+mask[j+s])>>2;
   for(let j=row+a;j<row+beyond;j++)tmp[j]=(mask[j-s]+2*mask[j]+mask[j+s])>>2;
   for(let j=row+beyond;j<row+right;j++)tmp[j]=(mask[j-s]+2*mask[j])>>2
 }
 const stride=s*n,end=Math.min(n-s,high+s);
 for(let y=Math.max(s,low-s);y<end;y++){
   for(let j=y*n+left;j<y*n+right;j++)alpha[j]=(tmp[j-stride]+2*tmp[j]+tmp[j+stride])>>2
 }
 tex.needsUpdate=true
}

// Wounds live on the joint that took the mark. Only threshold changes
// update colour buffers, so a delayed snapshot, rollback or rematch can
// reconstruct the entire appearance from the authoritative HP alone.
function buildWear(b){
 const marks=[],dyes=[];
 const brush=b.paint;
 const bruise=new T.Color(b.i?0x381956:0x462039);
 function scuff(joint,tier,side,u,v,r){
   const surface=joint.children.find(m=>m.material===b.paint);
   if(!surface)return;
   const geo=surface.geometry;
   const sample=new T.Mesh(geo,inkLight),caster=new T.Raycaster();
   const normal=V(side,0,side?0:1),origin=V(),cuts=[];
   function trace(x,y){
     if(side)origin.set(4*side,y,x);else origin.set(x,y,4);
     caster.set(origin,normal.clone().negate());cuts.length=0;
     caster.intersectObject(sample,false,cuts);
     return cuts[0]?.point
   }
   const center=trace(u,v);
   if(!center)return;
   // Stippled indigo discolouration on the underlying hide, mirrored to
   // the compact mesh so changing detail does not erase battle wear.
   for(const part of new Set([geo,reducedBodies.get(geo),budgetBodies.get(geo)])){
     if(!part)continue;
     const {position,color}=part.attributes,verts=[],p=V();
     for(let i=0;i<position.count;i++){
       p.fromBufferAttribute(position,i);
       const d=p.distanceToSquared(center)/(r*r);
       if(d>1.36)continue;
       const fade=Math.min(.94,Math.max(0,1.19-d+.14*Math.sin(p.z*29+p.y*57)));
       if(fade>0)verts.push([i,color.getX(i),color.getY(i),color.getZ(i),fade])
     }
     if(verts.length)dyes.push({tier,color,verts})
   }
   // Tapered cuts wrap around the surface. Bright lower edges separate
   // the grooves from the dark shell in the battle-wide camera.
   const xyz=[],rgb=[],idx=[];
   const dark=new T.Color(0x220f33),rim=new T.Color(b.i?0xc2f5f9:0xffdea5);
   for(let j=-1;j<=1;j++){
     const l=r*(j===0?.79:j===-1?.54:.44),h=r*(j===0?.11:.073);
     const points=[];
     for(const t of [-1,0,1]){
       const x=u+t*l*.56+j*r*.32,y=v+t*l*.78-j*r*.16;
       const p=trace(x,y);
       if(p)points.push(p.addScaledVector(normal,.036))
     }
     if(points.length!==3)continue;
     const [a,m,z]=points;
     const k=xyz.length/3,across=V(side?0:1,-.47,side?1:0);
     for(const [p,c] of [[a,dark],[m.clone().addScaledVector(across,-h),dark],[z,dark],[m.clone().addScaledVector(across,h),dark],[m.clone().addScaledVector(across,1.83*h),rim]]){
       xyz.push(p.x,p.y,p.z);rgb.push(c.r,c.g,c.b)
     }
     idx.push(k,k+1,k+3,k+1,k+2,k+3,k,k+3,k+4,k+3,k+2,k+4)
   }
   if(!xyz.length)return;
   const lines=new T.BufferGeometry();
   lines.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   lines.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   lines.setIndex(idx);
   lines.computeVertexNormals();lines.userData.scuff=true;
   marks.push({joint,tier,mesh:new T.Mesh(lines,brush)})
 }
 for(const side of [-1,1]){
   scuff(b.head,1,side,b.i?.235:1.042,b.i?.051:0,b.i?.338:.236);
   scuff(b.stride[side>0?1:0].thigh,2,side,.127,-.11,.359);
   if(b.i)scuff(b.carapace,3,side,0,.819,.655);
   else scuff(b.head,3,side,.257,.028,.392)
 }
 scuff(b.chest,2,0,.111,.516,.352);
 scuff(b.head,4,0,0,b.i?.323:.166,b.i?.319:.242);
 return {marks,dyes,bruise}
}
function paintInjuries(b){
 const tier=b.hp<24?4:b.hp<46?3:b.hp<75?2:b.hp<100?1:0;
 if(tier===(b.wearTier||0))return;
 b.wearTier=tier;
 const {marks,dyes,bruise}=b.wear;
 for(const mark of marks){
   mark.mesh.visible=tier>=mark.tier;
   if(mark.mesh.visible&&!mark.mesh.parent)mark.joint.add(mark.mesh);
   else if(!mark.mesh.visible&&mark.mesh.parent)mark.joint.remove(mark.mesh)
 }
 for(const dye of dyes){
   const f=tier>=dye.tier?.78+tier*.055:0;
   for(const [i,r,g,z,a] of dye.verts){
    const t=f*a;
    dye.color.setXYZ(i,r+(bruise.r-r)*t,g+(bruise.g-g)*t,z+(bruise.b-z)*t)
   }
   dye.color.needsUpdate=true
 }
}
