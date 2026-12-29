    const $ = (id) => document.getElementById(id),
      V = (...a) => new T.Vector3(...a),
      pi = Math.PI,
      tau = 2 * pi;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
    let renderer;
try{ renderer=new T.WebGLRenderer({antialias:false,powerPreference:"high-performance"})}
catch{const c=document.createElement("canvas");renderer=softwareRenderer(c,c.getContext("2d",{alpha:false,willReadFrequently:true}))}
    document.body.prepend(renderer.domElement);
    function size(ratio) {
      camera.aspect=innerWidth/innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(innerWidth,innerHeight);
    }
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
    const sky = obj(scene,new T.SphereGeometry(119,24,12),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 v;void main(){
       vec3 d=normalize(v);
       vec3 col=mix(vec3(.97,.96,.77),vec3(.21,.67,.96),smoothstep(-.14,.28,d.y));
       col+=vec3(.98,.76,.39)*pow(max(0.,dot(d,normalize(vec3(-.45,.23,-.9)))),32.);
       gl_FragColor=vec4(col,1.);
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
      const base=c.createRadialGradient(-2,-3,1,0,0,23);
      ['#d7dc79','#c1dc6d','#84bb60','#4c9b60','#287b62','#216657'].forEach((t,j)=>base.addColorStop(j/5,t));
      c.fillStyle=base;c.fillRect(-32,-32,64,64);
      for(let j=0;j<470;j++){
        const x=rnd()*47-23,z=rnd()*47-23,w=.6+2.9*rnd();
        blob(x,z,w,w*(.43+.53*rnd()),j,j%2?'#f1eb761e':'#175d5219')
      }
      // Worn sandstone and sunlit paths through the fighting ground.
      for(let j=0;j<20;j++){
        let a=tau*j/20,d=4.5+2*rnd();
        blob(d*Math.cos(a),.65*d*Math.sin(a),2+rnd(),1+1.8*rnd(),j,'#d5c78674')
      }
      blob(.3,0,7.67,4.13,1.61,'#deb879');
      blob(.2,-.22,7,3.6,2.12,'#e9c787');
      for(let j=0;j<51;j++){
        const t=j/51;oval(8*t-4,1.7*Math.sin(t*pi),.3+rnd(),.13+.76*rnd(),'#f8dc9680')
      }
      for(let j=0;j<3500;j++){
        const x=rnd()*39-19.5,z=rnd()*39-19.5;
        oval(x,z,.055+.39*rnd(),.02+.12*rnd(),j%3?'#2b493315':'#fff39630',rnd()*1.3-.7)
      }
      // A broken garland of wildflowers and tufts just outside the 15m limit.
      for(let j=0;j<300;j++){
        const a=j*2.4,d=15.3+1.8*rnd(),x=d*Math.cos(a),z=d*Math.sin(a);
        oval(x,z,.67+rnd(),.31+rnd()*.73,'#0d6c5448',a)
      }
      for(let j=0;j<1750;j++){
        const a=j*2.4,d=j<800?15.15+rnd()*1.52:6+rnd()*11,x=d*Math.cos(a),z=d*Math.sin(a);
        if(Math.hypot(x,z*1.9)<8.2)continue;
        const size=.09+rnd()*.2;
        for(let k=-1;k<=1;k++)oval(x+k*size*.41,z,size*.24,size,k===1?'#a8ce5bbb':k?'#598c46ac':'#d8e96ba5',k*.66)
        if(j%6===0){
          const f=['#fff8e7','#ffd452','#fda68a','#fffdf0','#ffce66'][j%5];
          for(let k=0;k<4;k++)oval(x+rnd()*.6,z+rnd()*.6,.064+rnd()*.071,.08,f)
        }
      }
      for(const side of [-1,1]){
        const x=5*side,z=7.55*side;
        // The two cascades lead into coves that match the swimming zones.
        c.save();c.scale(side,side);
        const stream=new Path2D('M 5 11 C 2 15 8 15 4 21');
        for(const [w,f] of [[4,'#427958'],[3.66,'#dbcba0'],[3.1,'#daf9e2'],[2.83,'#4fdace'],[1.97,'#1eafc3']]){
          c.lineWidth=w;c.strokeStyle=f;c.stroke(stream)
        }
        c.restore();
        for(const [r,f] of [[6.24,'#588f56'],[5.96,'#e2d896'],[5.74,'#fff7cb'],[5.58,'#d9f9db'],[5.41,'#71e4cc'],[5.1,'#3ac9bb'],[4.64,'#14abc0'],[3.97,'#168cba'],[2.98,'#1273a3']]){
         blob(x,z,r,r,side,f)
        }
        for(let j=0;j<145;j++){
          const a=tau*rnd(),r=Math.sqrt(rnd())*5;
          oval(x+Math.cos(a)*r,z+Math.sin(a)*r,.08+rnd()*.56,.03+.06*rnd(),j%9?'#a0fffc4c':'#e4fffcc9',rnd()*.32-.16)
        }
        for(let j=0;j<28;j++){
          const a=j*2.4,d=5.7+rnd()*.29,w=rnd()*.33+.13;
          const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
          oval(px,pz,w,w*.72,'#617463',a);oval(px-.03,pz-.08,w*.84,w*.59,'#a9b68c',a)
        }
      }
      for(let j=0;j<73;j++){
        const a=j*2.4,r=17+rnd()*4;oval(Math.cos(a)*r,Math.sin(a)*r,2+rnd(),1.44,'#124e4857',a)
      }
      // Beyond the arena rim, banks fall away into an alpine lake.
      c.save();
      const outside=c.createRadialGradient(0,0,18.2,0,0,31);
      for(const [s,color] of [[0,'#24707400'],[.13,'#256f5880'],[.24,'#429f96'],[.48,'#258ca5'],[1,'#286a97']])outside.addColorStop(s,color);
      c.fillStyle=outside;c.fillRect(-32,-32,64,64);c.restore();
      for(let j=0;j<230;j++){
       const a=j*2.4,r=22+9*(.5+.5*Math.cos(j*73));
       oval(Math.cos(a)*r,Math.sin(a)*r,.5+.36*Math.sin(j*8),.034,j%3?'#72d9dc38':'#c6fcff73')
      }
      const texture=new T.CanvasTexture(map);texture.flipY=false;
      const pixels=new Uint32Array(c.getImageData(0,0,N,N).data.buffer);
      return {texture,pixels}
    })();
    const fieldMaterial=new T.ShaderMaterial({
     uniforms:{atlas:{value:meadow.texture},basin,secondLake,clock:{value:0}},
     vertexShader:'varying vec2 coord; void main(){coord=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`uniform sampler2D atlas;uniform vec3 basin,secondLake;uniform float clock;varying vec2 coord;
       void main(){
        vec2 off=coord-basin.xy,off2=coord-secondLake.xy;
        if(dot(off,off)<basin.z||dot(off2,off2)<secondLake.z)discard;
        vec3 col=texture2D(atlas,.5+coord/64.).rgb;
        if(col.b>col.r+.16&&col.b>.51){
          float sparkle=sin(coord.y*12.+clock*2.7+sin(coord.x*2.))+cos(coord.x*4.-clock*1.6);
          col+=vec3(.65,.56,.34)*smoothstep(1.78,1.96,sparkle);
        }
        gl_FragColor=vec4(col,1.);
       }`
    });
    fieldMaterial.userData.ground=true;
    obj(scene,new T.PlaneGeometry(64,64),fieldMaterial,0,-.015,0).rotation.x=-pi/2;
    const waterBeyond=new T.MeshBasicMaterial({color:0x27789a,fog:false});
    const horizon=obj(scene,new T.PlaneGeometry(270,270),waterBeyond,0,-1.8,0);
    horizon.rotation.x=-pi/2;horizon.userData.gpuOnly=true;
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
    grove(scene,(shape,facet)=>{
      for(let layer=0;layer<3;layer++){
       const count=96,d=28+layer*12,tint=[0x538579,0x6797af,0x94bfd8][layer];
       let prev;
       for(let j=0;j<=count;j++){
         const a=tau*j/count,x=Math.sin(a)*d,z=Math.cos(a)*d;
         const h=4+layer*3.8+Math.sin(a*7)*1.9+Math.cos(3*a+layer)*2+rnd()*3.4;
         const top=[x*(1+.05*Math.sin(a*6)),h,z*(1+.05*Math.cos(a*3))],foot=[x,-1,z];
         if(prev){
           facet(prev.top,prev.foot,foot,new T.Color(tint).multiplyScalar(.92));
           facet(prev.top,foot,top,new T.Color(tint).multiplyScalar(.96+rnd()*.33));
           if(layer>0&&h>12)facet(top,prev.top,[x*.97,h-2.7,z*.97],new T.Color(0xbddbe5))
         }
         prev={top,foot}
       }
      }
    });
    for(let k=0;k<18;k++){
      const angle=tau*k/18,x=22*Math.sin(angle),z=22*Math.cos(angle);
      wood(x,z,5.5,(shape)=>{
        for(let j=0;j<4;j++){
          const tx=rnd()*8-4,tz=rnd()*6-3,h=4.35+rnd()*5.45,fir=(j+k)%3===0;
          const hue=(j*7+k)%7;
          shape(tx,h*.32,tz,.44,h*.34,.46,0x8f5e35,1);
          if(fir){
            for(let n=0;n<3;n++)shape(tx,h*(.42+n*.18),tz,2.4-.49*n,h*.29,2.4-.49*n,n===2?0x60aa68:0x257858,2)
          }else{
            const tint=[0x6eae54,0x3d944b,0x539c4c,0xf9ad8d,0x48865a,0x8bc652,0x387b63][hue];
            shape(tx,h*.68,tz,3,h*.32,2.4,tint);
            shape(tx-1.6,h*.63,tz+1,1.9,h*.19,1.9,tint);
            shape(tx+.5,h*.86,tz,2,h*.21,1.8,tint)
          }
        }
      })
    }
    grove(scene,(shape,facet)=>{
      for(let j=0;j<80;j++){
        const a=tau*j/80,r=16.65+rnd()*1.57,x=r*Math.cos(a),z=r*Math.sin(a);
        if(Math.abs(x)<6&&x*z>0)continue;
        shape(x,0,z,.5+rnd()*.91,.36+rnd()*.62,.7,j%4?0x56974b:0x82958b,1)
      }
      for(let j=0;j<236;j++){
        const a=j*2.4,r=15.28+rnd()*1.24,x=r*Math.cos(a),z=r*Math.sin(a);
        for(let n=-1;n<=1;n++){
          const h=.14+rnd()*.43;
          facet([x-.08,0,z],[x+n*.21,h,z+.12],[x+.08,0,z],new T.Color(n===0?0xe9ee85:0x91cd54))
        }
        if(j%4===0)facet([x-.16,.27,z],[x,.51,z],[x+.16,.24,z],new T.Color(j%3?0xfff8c7:0xffa2a6))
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

    const names = ["Vulkar", "Aquoro"],
      tones = ["#ff9756", "#6ceaff"];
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
        const h=Math.sin(angle),band=(j+Math.round(h*2))%7;
        const color=h<-.57?(j%2?0xffda87:0xd28143):h<-.36?0xf97425:
          (band===0||band===1)&&h>.1?0x841538:h>.84?0xff7220:0xe73b23;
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
 void main(){
 vec3 n=normalize(normalMatrix*normal);
 vec4 eye=modelViewMatrix*vec4(position,1.);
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
  const c=o.material.color.clone();
  if(o.material.emissive)c.add(o.material.emissive);else c.multiplyScalar(1.32);
  const base=indices.length,grid=geo.userData.patchSize,remap=grid||o.geometry===cornea?[]:null;
  for(let j=0;j<(geo.index?.count??pos.length/3);j++){
   const k=(geo.index?geo.index.array[j]:j)*3;
   const key=[pos[k],pos[k+1],pos[k+2],norm[k],norm[k+1],norm[k+2],o.material.id].join(',');
   let ix=seen.get(key);
   if(ix===undefined){
    ix=positions.length/3;seen.set(key,ix);
    positions.push(pos[k],pos[k+1],pos[k+2]);normals.push(norm[k],norm[k+1],norm[k+2]);colors.push(c.r,c.g,c.b)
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
          skins.push({position,normal,p,n,bind:p.slice(),rest:n.slice(),offset:Uint32Array.from(offsets),w:Float32Array.from(weights)})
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
      const fire = i === 0,
        g = group(scene),
        body = group(g, 0, 1, 0),
        skin = mat(fire ? 0xbd2815 : 0x1285b4),
        armor = mat(fire ? 0x501323 : 0x082f53),
        edge = mat(fire ? 0xef531a : 0x25bfd9),
        glow = fire ? hot : ice,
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
      let fan,throat;
      const head=group(body,0,fire?1.45:.67,fire?.76:1.23),jaw=group(head,0,fire?-.19:-.28,.22);
      if(fire){
        const ruby=mat(0xd92c18,0x3c0400),ember=light(0xff8125),sunset=mat(0x631837,0x2a011a);
        skin.color.setHex(0xf06327);
        armor.color.setHex(0x311735);
        const cream=mat(0xffe7b1),wine=mat(0x801d39);
        head.scale.set(1.2,1.18,1.075);
        profile(head,skin,[[-.87,.08,.01,.01],[-.52,.115,.638,.598],[0,.107,.816,.74],[.44,.062,.745,.618],[.766,-.011,.57,.376],[1,.002,.484,.284],[1.269,-.04,.398,.213],[1.387,-.083,.013,.01]]);
        profile(jaw,cream,[[-.61,.036,0,0],[-.17,-.07,.637,.266],[.36,-.096,.536,.219],[.86,-.093,.414,.164],[1.103,-.08,0,0]]);
        ell(jaw,wine,0,.01,.493,.487,.084,.61);
        ell(jaw,ruby,0,.049,.712,.313,.077,.32);
        sweep(head,ruby,1,[[0,.565,.46,.14],[0,.854,.043,.228],[0,1.035,-.388,.192],[0,1.105,-.88,.112],[0,1.39,-1.092,0]]);
        sweep(head,gold,1,[[0,.378,.803,0],[0,.619,.503,.109],[0,.827,.228,.108],[0,.987,-.055,.057],[0,1.063,-.41,0]]);
        for(const s of [-1,1]){
          sweep(head,armor,s,[[.371,.45,-.14,.273],[.67,.763,-.32,.248],[.914,.986,-.704,.165],[1.035,1.156,-1.002,.116]]);
          sweep(head,gold,s,[[1.035,1.156,-1.002,.116],[1.088,1.31,-1.234,.084],[1.082,1.556,-1.464,0]]);
          sweep(head,gold,s,[[.711,.803,-.364,.245],[.771,.851,-.444,.232],[.801,.876,-.48,.218]]);
          sweep(head,wine,s,[[.445,-.139,.864,.025],[.701,-.077,.531,.071],[.841,.051,.191,.101],[.978,.13,-.32,0]],.67);
          sweep(head,cream,s,[[.544,-.132,.778,.015],[.771,-.114,.403,.04],[.867,-.056,.02,0]]);
          const ear=group(head,s*.64,.115,-.155);ears.push(ear);
          sweep(ear,wine,s,[[0,0,0,.188],[.284,.064,-.188,.258],[.52,.237,-.415,.166],[.758,.53,-.729,0]]);
          sweep(ear,ember,s,[[.058,.021,.156,.095],[.34,.103,-.015,.111],[.61,.343,-.429,0]]);
          sweep(ear,ruby,s,[[0,-.16,0,.186],[.226,-.21,-.25,.179],[.436,-.179,-.474,.112],[.58,-.107,-.75,0]]);
          const eye=group(head,s*.483,.186,.672);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*.736;eye.rotation.z=s*.296;
          ell(eye,ink,0,.01,0,.343,.311,.122,cornea);
          ell(eye,lenses[0],0,-.002,.032,.317,.289,.142,lensDome);
          const brow=group(head);brows.push(brow);
          sweep(brow,armor,s,[[.127,.287,.874,.009],[.404,.422,.74,.076],[.662,.535,.435,.115],[.922,.656,-.01,0]]);
          sweep(brow,ruby,s,[[.154,.343,.832,.026],[.415,.516,.656,.113],[.64,.639,.325,.118],[.771,.789,-.223,0]]);
          // Forked sunburst marking wraps the temple and glows under the brow.
          sweep(brow,gold,s,[[.171,.373,.858,0],[.419,.522,.745,.031],[.669,.653,.447,.034],[.796,.778,.089,0]]);
          sweep(head,cream,s,[[.433,-.099,.835,0],[.655,-.087,.64,.039],[.828,.012,.332,.021],[.927,.025,.18,0]]);
          sweep(head,gold,s,[[.776,-.011,.412,.032],[.912,.094,.257,.054],[1.132,.218,-.091,0]]);
          ell(head,wine,s*.226,.115,1.244,.061,.032,.078).rotation.x=.608;
          sweep(head,wine,s,[[0,-.205,1.315,.014],[.356,-.212,1.149,.026],[.543,-.19,.793,.026],[.714,-.131,.445,.023],[.749,-.07,.363,0]]);
          sweep(head,shine,s,[[.437,-.177,1.012,.072],[.453,-.294,.998,.061],[.442,-.417,.959,0]]);
          for(let j=0;j<2;j++)ell(head,gold,s*(.775+j*.031),-.025+j*.058,.34-j*.144,.043,.051,.076,new T.OctahedronGeometry());
          const paw=group(body,s*.373,.646,-.148);paws.push(paw);
          sweep(paw,skin,s,[[0,0,0,.179],[.338,-.189,-.141,.201],[.526,-.304,.066,.166],[.518,-.348,.468,.151]]);
          ell(paw,armor,s*.517,-.369,.477,.205,.176,.236);
          for(let j=-1;j<2;j++){
            const x=.512+j*.118;
            sweep(paw,cream,s,[[x,-.345,.565,.079],[x,-.416,.727-.041*Math.abs(j),.057],[x,-.546,.791-.046*Math.abs(j),0]]);
          }
          const hinge=group(body,s*.23,.64,-.49);wings.push(hinge);
          const sail=group(hinge,s*.91,1.19,-.41);sails.push(sail);
          sweep(hinge,armor,s,[[0,0,0,.203],[.49,.43,-.22,.144],[.91,1.19,-.41,.117]]);
          sweep(sail,gold,s,[[0,0,0,.135],[.026,.23,.02,.072],[.21,.45,-.014,0]]);
          const rays=[
            [[0,0,0,.13],[.77,.19,-.1,.11],[1.74,.09,-.38,.073],[2.48,-.4,-.76,0]],
            [[0,0,0,.094],[.74,-.16,-.35,.065],[1.46,-.61,-.74,.044],[1.85,-1.32,-1.18,0]],
            [[0,0,0,.086],[.41,-.44,-.52,.058],[.8,-1.09,-1.1,.036],[.84,-1.9,-1.54,0]],
            [[0,0,0,.076],[.06,-.58,-.61,.053],[-.05,-1.37,-1.22,.038],[-.36,-2.04,-1.74,0]],
            [[0,0,0,.07],[-.39,-.69,-.1,.062],[-.72,-1.18,-.19,.047],[-.91,-1.63,-.32,0]]
          ];
          const curves=rays.map((r,k)=>{
            sweep(sail,k?armor:ruby,s,r);
            if(k<4)sweep(sail,k?ember:gold,s,r.map(([x,y,z,w],j)=>[x,y+w*.72,z+w*.61,w*(j===0?0:.36)]));
            return new T.CatmullRomCurve3(r.map(([x,y,z])=>V(s*x,y,z)));
          });
          for(let j=0;j<4;j++){
            const web=(u,t)=>{
              const arch=Math.sin(u*pi),v=t*(1-.18*arch*t);
              let p=curves[j].getPoint(v).lerp(curves[j+1].getPoint(v),u);
              p.z+=.18*arch*Math.sin(t*pi);
              return p;
            };
            patch(sail,sunset,8,6,web);
            // Inlaid tongues of magma follow the membrane on both faces.
            for(const sign of [-1,1]){
              const mark=(u,v)=>web(.5+(u-.5)*Math.sin(pi*v)*(.25+.29*v),.3+v*.59)
                .add(V(0,0,sign*.036));
              patch(sail,ruby,2,6,mark);
              patch(sail,gold,2,4,(u,v)=>mark(.31+.38*u,.26+.73*v).add(V(0,0,sign*.009)))
            }
            patch(sail,wine,8,3,(u,v)=>web(u,.22+v*(.51+.16*Math.cos(pi*u)**4)).add(V(0,0,.009)));
            patch(sail,gold,8,1,(u,v)=>web(u,.762+.16*Math.cos(pi*u)**6+.029*v).add(V(0,0,.024)));
            patch(sail,ruby,8,2,(u,v)=>web(u,.84+.16*v).add(V(0,0,.015)));
            patch(sail,ember,8,1,(u,v)=>web(u,.982+.018*v).add(V(0,0,.02)));
          }
        }
        for(let j=0;j<26;j++){
          const joint=group(body);tail.push(joint);
          const r=.506*(1-(j/26)**2)+.048;
          if(j>1&&j<25&&j%2===0){
            sweep(joint,armor,1,[[0,r*.75,.09,r*.37],[0,r*1.21,-.08,r*.225],[0,r*1.77,-r*.76,0]]);
            sweep(joint,ember,1,[[0,r,.16,.033],[0,r*1.28,.017,.028],[0,r*1.75,-r*.75,0]]);
          }
          if(j===25){
            sweep(joint,ruby,1,[[0,0,.22,.08],[0,.05,-.33,.24],[0,.24,-.7,.15],[0,.32,-1.18,0]]);
            for(const s of [-1,1])sweep(joint,ember,s,[[.02,0,.07,.075],[.17,.08,-.36,.115],[.22,.33,-.77,0]]);
          }
        }
      }else{
        const jade=mat(0x11c6bd),sea=mat(0x21419e),pearl=mat(0xffebbc),surf=light(0x95fff6);
        skin.color.setHex(0x30b5dc);
        ell(body,pearl,0,-.29,-.21,1.24,.64,1.51);
        const reef=mat(0x096fa0),shell=(a,t,h=0)=>V(1.36*Math.cos(a)*Math.sin(t),.01+1.18*Math.cos(t)+h,-.26+1.63*Math.sin(a)*Math.sin(t));
        patch(body,armor,32,10,(a,u)=>shell(a*tau,u*pi*.55));
        for(let [y,r,material] of [[-.094,.101,pearl],[.016,.061,gold],[.09,.033,surf]]){
          patch(body,material,36,6,(a,u)=>V((1.36+r*Math.cos(u*tau))*Math.cos(a*tau),y+r*Math.sin(u*tau),-.26+(1.63+r*Math.cos(u*tau))*Math.sin(a*tau)));
        }
        for(let row=0;row<3;row++){
          const count=[1,6,12][row],lo=[0,.475,1.02][row],hi=[.441,.98,1.45][row];
          for(let k=0;k<count;k++){
            const center=tau*k/count+(row===2?pi/12:0);
            function tile(u,v,h){
              const a=(2*u-1),q=Math.abs(a);
              const angle=center+a*pi/count*(row? .979-.19*Math.abs(2*v-1)**5:1);
              const t=lo+(hi-lo)*v+(row?.06*q*(1-2*v):.036*Math.cos(6*angle));
              let p=shell(angle,t);
              return p.addScaledVector(V(p.x,p.y,p.z+.26).normalize(),h);
            }
            patch(body,row===1?sea:row===2?reef:jade,row?12:20,6,(u,v)=>tile(u,v,.036+.072*Math.sin(v*pi)*(row?Math.sin(pi*u):1)));
            if(row){
              patch(body,row===2?jade:edge,8,2,(u,v)=>tile(.11+.78*u,.48-.265*Math.sin(pi*u)+v*.12,.112));
              const p=tile(.5,.55,.119);
              ell(body,surf,...p.toArray(),.069,.092,.074,new T.OctahedronGeometry());
            }
          }
        }
        head.scale.set(1.178,1.195,1.056);
        const coral=mat(0xff9074,0x42120b),lagoon=mat(0x3374cd);
        profile(head,skin,[[-.944,.073,0,0],[-.631,.059,.745,.68],[-.13,.077,.934,.859],[.327,.037,.913,.805],[.667,-.04,.725,.595],[.868,-.117,.493,.375],[1.018,-.182,.12,.071],[1.027,-.188,.005,.003]]);
        profile(jaw,pearl,[[-.855,.07,0,0],[-.55,-.093,.699,.298],[-.119,-.079,.817,.326],[.348,-.055,.716,.273],[.66,-.056,.503,.166],[.78,-.023,.01,.008]]);
        const grin=light(0x341637);
        // The flexible oral lining bridges the snout and hinged lower jaw.
        // Extend it as the jaw opens to keep the muzzle and jaw connected.
        throat=group(head,0,-.259,.204);
        profile(throat,grin,[[.056,-.071,0,0],[.347,-.158,.532,.147],[.585,-.16,.437,.192],[.737,-.149,.294,.146],[.804,-.095,.129,.076],[.818,-.068,.01,.01]]);
        ell(jaw,grin,0,.038,.543,.362,.092,.238);
        ell(jaw,coral,0,.063,.62,.279,.062,.159);
        for(let s of [-1,1]){
          const eye=group(head,s*.524,.125,.729);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*.66;eye.rotation.z=s*.182;
          ell(eye,ink,0,.011,0,.316,.362,.138,cornea);
          ell(eye,lenses[1],0,0,.035,.291,.335,.151,lensDome);
          const brow=group(head);brows.push(brow);
          sweep(brow,sea,s,[[.195,.343,.864,0],[.48,.461,.712,.067],[.715,.551,.468,.073],[.895,.548,.136,0]]);
          sweep(brow,surf,s,[[.263,.428,.803,0],[.466,.536,.674,.024],[.715,.607,.42,.029],[.863,.589,.21,0]]);
          sweep(brow,lagoon,s,[[.265,.521,.704,0],[.487,.637,.481,.078],[.73,.609,.119,.101],[.812,.582,-.214,0]]);
          sweep(head,sea,s,[[.638,-.119,.764,.037],[.802,-.032,.551,.098],[.922,.139,.249,.112],[.978,.244,-.222,0]],.78);
          sweep(head,pearl,s,[[.56,-.244,.789,.026],[.764,-.176,.59,.058],[.902,-.065,.303,.054],[.974,.011,-.056,0]]);

          ell(head,sea,s*.085,-.114,1.004,.024,.031,.019).rotation.z=s*.48;
          sweep(head,grin,s,[[0,-.297,1.019,.021],[.17,-.293,1,.023],[.353,-.258,.957,.023],[.479,-.189,.881,0]]);
          ell(head,coral,s*.732,-.227,.643,.082,.035,.054).rotation.y=s*.799;
          for(let j=0;j<3;j++)ell(head,surf,s*(.872+.042*j),.051+.086*j,.501-.137*j,.041,.043,.044,new T.OctahedronGeometry());
          // A sweeping wave rather than a blank dome at the back of the head.
          sweep(head,lagoon,s,[[.279,.519,.706,0],[.427,.772,.171,.058],[.444,.804,-.213,.099],[.328,.685,-.684,.068],[.09,.481,-.892,0]]);
          sweep(head,surf,s,[[.346,.696,.364,0],[.38,.827,.101,.022],[.375,.87,-.207,.036],[.266,.747,-.658,0]]);
          sweep(head,sea,s,[[.216,.69,.294,.069],[.281,.876,-.081,.105],[.353,.933,-.62,.101],[.327,1.09,-1.177,0]]);
          sweep(head,jade,s,[[.75,.061,-.061,.14],[.968,.068,-.301,.206],[1.118,.074,-.703,.104],[1.152,.217,-1.032,0]]);
          sweep(head,sea,s,[[.67,-.097,-.092,.135],[.913,-.187,-.397,.162],[1.043,-.177,-.89,0]]);
          for(let j=0;j<2;j++){
            let l=group(body,s*.91,-.295,j?.586:-1.03);legs.push(l);
            l.rotation.y=s*(j?-.44:.71);
            if(!j)continue; // preserve joint indices without hidden paddle meshes
            sweep(l,skin,s,[[0,0,0,.275],[.46,-.074,.035,.475],[.94,-.12,-.182,.33],[1.4,-.11,-.712,0]],.52);
            sweep(l,jade,s,[[.18,.111,.23,.064],[.568,.09,.322,.104],[.948,.019,.063,.082],[1.4,-.11,-.71,0]],.55);
            for(let k=0;k<3;k++)ell(l,surf,s*(.475+.188*k),.169-.026*k,-.047-.047*k,.061,.027,.118-.019*k).rotation.y=s*.39;
          }
        }
        sweep(head,sea,1,[[0,.406,.819,.053],[0,.751,.518,.18],[0,1.053,.093,.224],[0,1.172,-.364,.156],[0,1.149,-.928,0]]);
        sweep(head,pearl,1,[[0,.402,.872,0],[0,.81,.616,.11],[0,1.197,.149,.118],[0,1.296,-.328,.062],[0,1.196,-.82,0]]);
        ell(head,sea,0,.526,.785,.161,.208,.12,new T.OctahedronGeometry());
        ell(head,surf,0,.526,.866,.114,.164,.084,new T.OctahedronGeometry());
        // A curling, wave-shaped tail with a pearl inner stripe.
        fan=group(body,0,-.28,-1.31);
        sweep(fan,pearl,1,[[0,.17,-.47,0],[.12,.24,-.832,.121],[.19,.497,-1.027,.135],[.212,.93,-1.025,.114],[.18,1.16,-.618,.128],[.15,1.04,-.613,0]]);
        sweep(fan,sea,1,[[0,0,0,.31],[.09,-.01,-.81,.335],[.26,.35,-1.41,.437],[.26,1.14,-1.46,.416],[.22,1.48,-.96,.31],[.18,1.31,-.59,.165],[.15,1.04,-.7,0]]);
        for(const s of [-1,1]){
          sweep(fan,jade,s,[[.15,0,-.18,.12],[.32,.04,-.94,.22],[.47,.52,-1.53,.218],[.55,1.16,-1.47,.175],[.395,1.57,-.95,.11],[.21,1.34,-.6,0]].map(([x,y,z,r])=>[x*.66+s*.19,y,z,r]));
          const ear=group(head,s*.64,.422,-.225);ears.push(ear);
          const top=[.789,.881,-.822],mid=[1.018,.318,-.893],low=[.86,-.211,-.897];
          for(const tip of [top,mid,low]){
            const [x,y,z]=tip;
            sweep(ear,sea,s,[[0,0,0,.14],[x*.48,y*.52,z*.43,.116],[x*.83,y*.82,z*.79,.067],[x,y,z,0]])
          }
          for(const [a,b] of [[top,mid],[mid,low]]){
            function fanWeb(u,v){
              const d=v*(1-.251*Math.sin(u*pi)*v);
              return V(s*((1-u)*a[0]+u*b[0])*d,((1-u)*a[1]+u*b[1])*d,((1-u)*a[2]+u*b[2])*d+.068*Math.sin(v*pi));
            }
            patch(ear,jade,8,5,fanWeb);
            patch(ear,pearl,8,1,(u,v)=>fanWeb(u,.89+.11*v).add(V(0,0,.007)))
          }
          sweep(ear,surf,s,[[.08,.084,.103,.019],[.336,.405,-.163,.048],[.789,.881,-.822,0]]);
        }
      }
      const stride=[],chest=group(body,0,0,0);
      // Tapered trunk, solid breastplate and paired articulated limbs.
      const trunk=group(chest);trunk.rotation.x=-pi/2;
      profile(trunk,skin,[[-.68,.02,.01,.01],[-.45,.03,.652,.524],[.04,0,.816,.63],[.57,0,.941,.648],[.92,-.09,.718,.521],[1.31,-.283,.43,.331],[1.51,-.39,.13,.12]]);
      const breast=mat(fire?0xffcc72:0xffe1a0);
      const collar=mat(fire?0x8f1834:0x183d8b);
      const bib=group(chest,0,.043,0);bib.rotation.x=-pi/2;
      profile(bib,breast,[[-.706,-.236,.133,.061],[-.431,-.441,.476,.237],[.069,-.451,.611,.324],[.48,-.445,.649,.313],[.88,-.41,.541,.258],[1.21,-.321,.292,.164],[1.46,-.274,.07,.061]]);
      for(const s of [-1,1]){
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
      ell(chest,collar,0,.592,.771,.269,.303,.124,new T.OctahedronGeometry());
      ell(chest,fire?gold:glow,0,.603,.859,.145,.226,.077,new T.OctahedronGeometry());
      for(const s of [-1,1]){
        const thigh=group(body,s*.531,-.157,0),shin=group(thigh,0,-.54,.285);
        const foot=group(shin,0,-.592,.115);
        thigh.rotation.order='ZXY';
        stride.push({thigh,shin,foot});
        sweep(thigh,skin,s,[[0,.34,-.06,.282],[.086,.02,.087,.419],[.085,-.345,.236,.358],[.04,-.587,.287,.26]]);
        sweep(shin,skin,s,[[.05,.13,0,.248],[.084,-.21,-.162,.25],[.092,-.546,-.095,.209]]);
        ell(shin,armor,s*.087,-.176,-.058,.312,.259,.301);
        ell(foot,skin,s*.09,0,0,.364,.212,.498);
        for(let j=-1;j<=1;j++)sweep(foot,bone,s,[[.102+j*.196,.02,.213,.118],[.105+j*.228,-.022,.443,.092],[.114+j*.257,-.111,.665-.1*Math.abs(j),0]]);

      }
      head.position.y=fire?1.716:1.592;
      head.scale.multiplyScalar(fire?.931:.893);
      if(fire){
        for(let j=0;j<2;j++){paws[j].position.set((j?1:-1)*.704,.68,0);paws[j].scale.set(1.37,1.98,1.49);wings[j].position.y=.82}
      }else{
        for(const m of body.children.slice())if(m.isMesh)carapace.add(m);
        carapace.position.set(0,.214,-.57);carapace.rotation.x=-1.09;carapace.scale.set(.905,.82,.832);
        for(let j=0;j<4;j++){
          let l=legs[j];if(j%2===0){l.visible=false;continue}
          const s=j===1?-1:1;
          l.position.set(s*.76,.718,.063);l.scale.set(.95,1.26,.936);
          ell(l,skin,s*.31,0,0,.49,.37,.403);
          ell(l,armor,s*.886,0,-.084,.404,.349,.38);
          ell(l,skin,s*1.24,0,-.123,.362,.334,.374);
          // Tapered webbed gauntlets, swept fins and three flexible claw tips.
          sweep(l,edge,s,[[.412,.21,.023,.079],[.737,.332,-.089,.105],[1.061,.386,-.431,.102],[1.347,.528,-.955,0]]);
          sweep(l,glow,s,[[.578,.298,.012,0],[.83,.392,-.11,.047],[1.062,.468,-.459,.035],[1.347,.528,-.955,0]]);
          sweep(l,armor,s,[[.78,.097,.269,.05],[1.012,.114,.256,.062],[1.373,.189,.171,0]]);
          for(let n=-1;n<=1;n++){
            const z=n*.196-.108;
            sweep(l,bone,s,[[1.34,.081,z,.116],[1.57,.047,z+.016*n,.083],[1.74-.056*Math.abs(n),-.041,z+.033*n,0]])
          }
        }
        fan.scale.setScalar(.834);
        const crest=mat(0x1855ad);
        // A tidal spiral in relief. The old hub meshes had zero radius.
        ell(carapace,crest,0,1.259,-.26,.556,.174,.564);
        ell(carapace,armor,0,1.348,-.26,.471,.127,.491);
        for(const s of [-1,1]){
          sweep(carapace,edge,s,[[.095,1.463,s*.035-.26,.069],[.251,1.45,s*.144-.26,.091],[.292,1.402,s*(-.169)-.26,.096],[.053,1.39,s*(-.351)-.26,.072],[-.207,1.359,s*(-.413)-.26,0]]);
          sweep(carapace,bone,s,[[.254,1.526,s*.159-.26,0],[.323,1.478,-.099*s-.26,.03],[.178,1.451,-.28*s-.26,0]])
        }
        ell(carapace,glow,0,1.501,-.26,.104,.089,.121,new T.OctahedronGeometry());
      }
      // Warm scale edges on the forearms.
      if(fire)for(const side of [-1,1]){
          const arm=paws[side>0?1:0];
          ell(arm,collar,side*.217,-.006,-.035,.288,.182,.292);
          sweep(arm,edge,side,[[.051,.132,.032,.078],[.368,.117,-.012,.137],[.614,.182,-.325,0]]);
          sweep(arm,armor,side,[[.381,-.228,-.018,.135],[.52,-.227,.123,.205],[.484,-.306,.338,.174]]);
          sweep(arm,gold,side,[[.475,-.26,.249,.192],[.492,-.282,.29,.184]]);
          sweep(arm,gold,side,[[.29,-.125,-.099,.025],[.526,-.158,.114,.042],[.597,-.24,.354,0]]);
      }
      // Give both silhouettes an ink edge, two light bands and a coloured rim.
      for(const side of [-1,1]){
        if(fire){
          sweep(head,armor,side,[[.28,.447,.355,.134],[.406,.773,-.18,.164],[.51,.942,-.64,.093],[.526,1.087,-1.19,0]]);
          sweep(head,glow,side,[[.32,.574,.32,.02],[.41,.904,-.123,.047],[.516,1.023,-.627,0]]);
        }else{
          // Tiny ivory keels extend the outline behind the forefins.
          sweep(carapace,bone,side,[[1.13,.538,-.094,.087],[1.305,.381,-.43,.117],[1.373,.265,-.91,0]]);
        }
      }
      consolidate(body);
      const flex=fire?serpent(body):null;
      const paint=inkLight.clone();
      body.traverse(o=>{if(o.material===inkLight)o.material=paint});
      const ease=T.MathUtils.smoothstep;
      const membrane=sails.map((sail,j)=>bindBend(sail,0,1,j?.68:-.68,.02,(x,y,z)=>ease(Math.abs(x)-.14*z,.37,2.02)));
      const curl=fire?null:bindBend(fan,1,2,.38,-1.16,(x,y,z)=>ease(y-.29*z,.26,1.64));
      const wrists=(fire?paws:[legs[1],legs[3]]).map((arm,j)=>fire?
        bindBend(arm,1,2,-.34,.445,(x,y,z)=>ease(z,.334,.665)):
        bindBend(arm,0,1,j?1.07:-1.07,0,(x,y,z)=>ease(Math.abs(x),.95,1.52)));
      const shade=obj(scene,new T.PlaneGeometry(5.8,5.2),new T.MeshBasicMaterial({map:contact,color:0x03031a,transparent:true,depthWrite:false,opacity:.85}));
      shade.rotation.x=-pi/2;
      let halo = ring(scene, 1.47, 0.06, glow, 0.055);
      const lamp = new T.PointLight(tones[i], 8, 5);
      g.add(lamp);
      lamp.position.set(0, 1.3, 1.6);
      return {throat,hip:V(),ankle:V(),counter:new T.Quaternion(),paint,membrane,curl,wrists,brows,spine:fire?restSpine.map(p=>p.clone()):null,stride,chosenAt:-2000,fan,ears,paws,eyes,sails, flex,age:10,duration:0,impact:10,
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
      const water=!!b.i,swim=water&&!!b.swim;
      const injured=b.hp<=0,alive=!!round&&!round.rest&&!injured&&state.phase==='fight';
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
      const afloat=Math.max(flight,swimPhase);
      const move=alive&&!b.evade?m:0;
      const stepping=move*(1-.6*brace)*(1-afloat);
      const heading=g.rotation.y,c=Math.cos(heading),s=Math.sin(heading);
      const forward=(b.v.x*s+b.v.z*c)/Math.max(1,b.v.length());
      const across=(b.v.x*c-b.v.z*s)/Math.max(1,b.v.length());
      const stride=b.stridePhase=((b.stridePhase||0)+dt*speed*1.88*(move>0?1:0))%tau;
      const lean=b.evade?Math.sin(pi*Math.min(6,b.evade)/6):0;
      const bank=(b.bank||1)*lean;
      const stroke=b.stroke=((b.stroke||0)+dt*(4.8+4.1*m))%tau;
      const wave=Math.sin(stroke),flap=Math.sin(t*8.62);
      const follow=heavy?windowed(.37,.68,1):0;
      const snapBack=quick?windowed(.286,.591,1):0;
      const crest=water&&fighter?.crest?charge+release:0;
      const recoilPulse=jet*Math.sin((water?8:5)*pi*t);
      const breath=Math.sin(t*(b.hp<28?5.2:2.7));
      body.position.z=.29*thrust-.29*recoil-(water?.18:.05)*jet-.051*jetPulse;
      body.rotation.y=twist+stepping*.114*Math.sin(stride)+recoil*.21
        +(water?1:-1)*(.174*spit-.138*snapBack)+.09*wave*swimPhase-.24*bank;
      body.position.y=1.451+.04*breath+stepping*(.054*Math.sin(2*stride)-.055)+.225*release-.274*pull-.14*settle-.095*jet
        +.129*flight*Math.sin(8.62*t-1.07)+.077*follow+.026*recoilPulse;
      b.roll=T.MathUtils.lerp(b.roll||0,injured?(water?-1.21:1.46):0,1-Math.exp(-dt*6));
      body.rotation.z=b.roll+.17*twist+.12*recoil-.092*stepping*across-.27*flight*across*m
        +.048*stepping*Math.sin(stride)+.059*jet*Math.sin(t*5);
      body.rotation.x=stepping*(.083+.049*forward)-.216*recoil+flight*(.185+.138*m*forward)-.149*crest;
      head.rotation.x=.049*Math.sin(2*t)-.12*recoil;
      const blink=Math.max(0,1-Math.abs((t+1.65)%4.8-2.4)*9);
      const focus=Math.min(1,.69*strike+.93*charge+.39*jet+.46*lean);
      b.eyes.forEach((eye,j)=>{
        const sign=j?1:-1;
        eye.scale.y=injured?.052:Math.max(.045,1-.957*blink-.56*recoil-(water?.224:.275)*focus);
        eye.rotation.z=sign*((water?.182:.296)+.113*focus-.057*blink);
        const brow=b.brows[j];
        brow.rotation.z=sign*(.139*focus-.116*recoil-.061*blink);
        brow.position.y=-.112*focus+.116*recoil-.016*blink+.03*Math.sin(t*2.1+j);
        brow.position.z=.025*focus-.024*recoil
      });
      head.rotation.y=.093*Math.sin(1.7*t)*(1-strike)-.128*stepping*across;
      wings.forEach((wing,j)=>{
        const side=j?1:-1;
        const beat=blend(.076*Math.sin(t*3),.63*flap,flight);
        wing.rotation.z=side*(.425-.418*flight+beat+.21*recoil+.27*charge-.455*release+.16*jet+.092*follow)+.331*bank;
        wing.rotation.y=side*(.436-.267*flight+.187*windBack-.22*release+.41*recoil+.26*lean+.074*spit);
        wing.scale.x=.918+.124*flight+.132*charge;
        wing.rotation.x=.118*flight*Math.cos(t*8.62)-.162*release+.119*settle;
        b.sails[j].rotation.z=side*(-.162+blend(.05*Math.sin(t*3-1.1),.284*Math.sin(t*8.62-1.1),flight)+.184*charge-.206*release);
        // The outer fingers trail both the leading edge and the wrist.
        b.membrane[j](side*(-.091+.061*Math.sin(t*3-2.1)+flight*.401*Math.sin(t*8.62-2.08)
          -.257*charge+.333*release-.202*settle-.179*lean))
      });
      if (!b.i) {
        const path=b.spine;
        path.forEach((p,j)=>{
          p.copy(restSpine[j]);
          p.x+=Math.sin(t*2.6+.176*Math.sin(stride)-j*.157)*j*.013+j*.019*twist+.011*j*bank-.014*j*reach;
          p.y+=flight*.31*Math.sin(j*.25-t*4)*(j/52)+.05*Math.cos(j*.23-t*3)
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
      head.position.y=(water?1.592:1.716)+.035*breath-.045*charge+.056*release+.029*recoilPulse;
      head.position.z=(water?1.062:.76)+.191*thrust+.06*jet-.1*recoil;
      jaw.rotation.x=.032+.026*breath+.32*strike+.08*pull+.25*release+.16*spit+.064*recoil;
      if(b.fan)b.fan.rotation.set(.075*Math.sin(t*4)+thrust*.33,.23*Math.sin(t*3.3)-twist*.64,0);
      const champion=round&&state.phase==='over'&&round.winner!==2&&actors[round.winner]===b;
      if(b.hp<=0&&b.i){head.position.z=.47;head.rotation.x=.61;body.rotation.x=.33}
      const preview=!round||champion;
      const selected=champion||preview&&pick===b.i;
      const hello=selected?Math.max(0,1-(performance.now()-b.chosenAt)/1120):0;
      const bounce=champion?.5+.5*Math.cos(t*4):Math.sin(pi*hello);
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
        ear.rotation.x=water?.165*Math.sin(t*4+j)+.24*swimPhase:-.08*flap*flight;
        const swipe=j===0?.583*windBack-.46*reach+.33*cross:0;
        b.wrists[j]((water?side:1)*(.08*Math.sin(t*3+j)+.24*charge+.24*jet+swipe-.31*release+.16*follow
          +.38*swimPhase*Math.sin(stroke-1.1)-.247*bounce))
      });
      b.paws.forEach((paw,j)=>{
        const side=j?1:-1,lead=j===0;
        paw.rotation.x=.09*Math.sin(t*3+j)+.43*flight+.19*lean-.15*spit+.18*snapBack-.18*strike-.35*bounce-.55*pull+.46*release-.29*jet-(lead?.104*reach:0);
        // The lead claw begins on -X. Positive yaw brings its tip forward.
        paw.rotation.y=-side*(.31*charge-.4*release)+(lead?.548*reach+.656*cross-.642*windBack:.35*reach);
        paw.position.z=lead?.478*reach+.217*cross-.163*windBack:0;
        paw.scale.z=1.49+(lead?.558*reach+.217*cross:0);
        paw.rotation.z=side*(.16*Math.sin(t*2)+.49*bounce+.52*charge+.21*jet+(lead?.45*windBack-.21*cross:0))
      });
      wings.forEach((wing,j)=>wing.rotation.z+=(j?1:-1)*bounce*.24);
      if(water)legs.forEach((l,j)=>{
        if(!(j%2))return;
        const side=j===1?1:-1;
        const swimSweep=.16+.429*wave,guard=.771-.572*pull-.84*release-.374*jet-.413*spit;
        l.rotation.z=side*(blend(guard,swimSweep,swimPhase*(1-strike))-.213*crest+.167*snapBack+.068*recoilPulse);
        l.rotation.x=.51*stepping*Math.sin(stride-side*1.57)+.31*swimPhase*Math.cos(stroke)-.172*jet;
        l.rotation.y=side*(.813+.371*stepping*Math.sin(stride-side*1.57)+.582*charge+.762*release-.183*jet
          -.264*settle+.261*spit+.446*swimPhase*Math.cos(stroke)-.213*lean);
        if(j===1){
          l.rotation.z-=1.3*bounce+1.27*windBack+.97*reach;
          l.rotation.y+=.719*reach+.963*cross-.85*windBack;
          l.position.z=.063+.238*reach+.174*cross-.136*windBack;
          l.scale.x=.95+.214*reach
        }
      });
      if(b.i){
        b.curl(.19*Math.sin(t*3.3-.8)+.414*swimPhase*Math.sin(stroke-1.31)-.39*pull+.332*release+.24*lean-.225*bounce);
        b.fan.rotation.y+=.44*swimPhase*wave+.164*bank;
        b.fan.rotation.x+=.138*swimPhase*Math.cos(stroke)-.13*charge;
        const submerged=T.MathUtils.smoothstep(-pos.y,.58,1.6);
        body.rotation.x+=(.87+.065*wave)*swimPhase;
        head.rotation.x-=.77*swimPhase;
        body.position.y+=(-.38+.068*wave-.98*submerged)*swimPhase;
        body.rotation.z+=.078*Math.sin(t*6)*swimPhase;
      }
      if(!b.i){
        const end=tail[25],pulse=1+.15*Math.sin(t*17);
        end.scale.set(pulse,pulse,1+.14*Math.cos(t*13))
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
      if(injured){head.rotation.x+=.47;body.position.y-=.43*Math.abs(b.roll)}
      if(champion){
        head.rotation.x-=(water?.122:.343)*bounce;body.rotation.y+=.18*Math.sin(t*3);
        if(water)body.rotation.z+=.113*Math.sin(t*4);
        else jaw.rotation.x+=.38*bounce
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
        if(b.paws[j])b.paws[j].rotation.x-=.44*step*forward
      });
      b.shade.position.set(pos.x, 0.04, pos.z);
      b.halo.position.set(pos.x, 0.055, pos.z);
      b.halo.visible = active;

      b.lamp.intensity = b.attack > 0 ? 30 : 6;
      b.paint.uniforms.pulse.value=.435*hurt+.049*charge;
      b.hit = Math.max(0, b.hit - dt);
      b.attack = Math.max(0, b.attack - dt);
    }
    const debrisPool=[];
    const effects = [],
      shots = [],
      sphere = new T.SphereGeometry(1, 8, 6),
      torus = new T.TorusGeometry(1, 0.025, 5, 56);
    function burst(p, m, n = 12, power = 4) {
      for (let i = 0; i < n && effects.length < 180; i++) {
        let o=debrisPool.pop();
        if(o){o.visible=true;o.material=m;scene.add(o)}else o=obj(scene,rock,m);
        o.position.copy(p);
        effects.push({
          o,
          v: V(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(power),
          life: 0.25 + Math.random() * 0.32,
        });
      }
    }
    function tickFlames(dt) {
      for (let i = effects.length - 1; i >= 0; i--) {
        let e = effects[i];
        e.life -= dt;
        e.o.position.addScaledVector(e.v, dt);
        e.v.y -= dt * 7;
        e.o.scale.setScalar(e.life * 0.29);
        if (e.life <= 0) {
          scene.remove(e.o);debrisPool.push(e.o);
          effects.splice(i, 1);
        }
      }
    }
    // Reusable geometry. Local +Z follows the shot or mouth-to-target vector.
    const fxWhite=light(0xfffcdf),fxIce=light(0xeaffff);
    const palette=[
      [fxWhite,light(0xffcf37),light(0xff5c14),light(0xe12b35)],
      [fxIce,light(0x68ffff),light(0x13bcea),light(0x305bd9)]
    ];
    const fxBall=new T.SphereGeometry(1,7,4),drop=new T.OctahedronGeometry(1);
    const fxRing=new T.TorusGeometry(1,.034,3,24);
    // Thicker than the arena markings so attack cues survive a distant camera.
    const attackRing=new T.TorusGeometry(1,.084,4,24);
    const jetPulse=new T.TorusGeometry(1,.16,4,14);
    const jetCore=new T.CylinderGeometry(1,1,1,8,1,true);
    const upAxis=V(0,1,0);
    const glows=[0xff590e,0x26ccff].map(color=>new T.MeshBasicMaterial({
      color,map:contact,transparent:true,opacity:.48,depthWrite:false,blending:T.AdditiveBlending
    }));
    const planeGlow=new T.PlaneGeometry(1,1);
    function flare(p,kind,size){
      stamp(planeGlow,glows[kind],p,size,size,1,camera.quaternion)
    }
    const fxCache=[];
    let drawn=0;
    function stamp(geo,mat,pos,x,y,z,q){
      let o=fxCache[drawn++];
      if(!o){o=obj(scene,geo,mat);fxCache.push(o)}
      o.visible=true;o.geometry=geo;o.material=mat;o.position.copy(pos);o.scale.set(x,y,z);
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
    function aim(axis){return new T.Quaternion().setFromUnitVectors(forward,axis.clone().normalize())}
    function haloAt(p,size,material){
      stamp(fxRing,material,p,size,size,size).rotation.x=-pi/2
    }
    function missile(s,actor,extra){
      const c=palette[actor.i],dir=V(Math.sin(s.a),0,Math.cos(s.a)),q=aim(dir);
      // Do not extrapolate the first visible release past the jaw on a
      // slow frame. Later snapshots start at their actual simulation tick.
      if(!s.k&&s.life===31&&!actor.launches?.has(s.id))extra=0;
      let p=V(s.x,s.y,s.z).addScaledVector(dir,extra);
      const mouth=actor.jaw.localToWorld(V(0,.08,actor.i?.76:1.13));
      // A travelling front at ground level should not snap back to the jaw.
      if(s.k){
        p.y=.1;
        const width=s.crest?.725:1;
        const swell=(s.crest?2.22:1.04)+.061*Math.sin(8*time);
        stamp(breaker,flamePaint,p,width,swell,1.28,q);
        // A narrow rising breaker is locked in at cast time for flying targets.
        const foamAt=p.clone().addScaledVector(dir,-.75);
        for(let i=0;i<3;i++){
          const r=.1+((time*2+i/3)%1);
          stamp(blade,foam[1+i%2],foamAt.clone().addScaledVector(dir,1-r*1.44),width*(2+r),.76,1.32,q)
        }
        for(let j=-5;j<=5;j++){
          const y=(3.19-.028*j*j)*swell+.16*Math.sin(j+time*13);
          const crest=V(j*.6*width,y,.74-.029*j*j).applyQuaternion(q).add(p);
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
      const speed=actor.i?1.18:1.02,travelled=(32-s.life)*speed;
      const launches=actor.launches??(actor.launches=new Map());
      if(!launches.has(s.id)){
        const origin=V(s.x,s.y,s.z).addScaledVector(dir,-travelled);
        const target=round.players[1-s.i];
        const span=Math.max(.2,Math.min(8,dist(origin,target)-1.52)-speed);
        launches.set(s.id,{mouth,span,offset:mouth.clone().sub(origin).addScaledVector(dir,-speed)})
      }
      const launch=launches.get(s.id);
      const headStart=Math.max(0,1-(travelled+extra-speed)/launch.span);
      p.addScaledVector(launch.offset,headStart);
      const trail=Math.min(3.8,Math.max(.1,p.distanceTo(launch.mouth)));
      const back=p.clone().addScaledVector(dir,-trail);
      if(headStart>0&&p.distanceTo(launch.mouth)<3.8)back.copy(launch.mouth);
      flare(p,actor.i,3.85);
      const ray=aim(p.clone().sub(back));
      for(const spin of [-1,1]){
        stamp(wake,c[actor.i?0:1],p,spin*1.62,1.8,trail,ray).rotateZ(spin*time*12)
      }
      if(actor.i){
        // Pressure slug with a white nose and a series of breaking rings.
        stamp(fxBall,c[2],p,.62,.62,1.08,q);
        stamp(fxBall,c[0],p.clone().addScaledVector(dir,.47),.44,.44,.82,q);
        stamp(drop,c[1],p.clone().lerp(back,.5),.48,.48,.59*trail,ray);
        for(let i=0;i<3;i++){
          const u=(time*2.3+i/3)%1,r=.84-.49*u;
          stamp(jetPulse,c[i%2],p.clone().lerp(back,u),r,r,r,ray)
        }
      }else{
        const rot=new T.Quaternion().setFromUnitVectors(upAxis,back.clone().sub(p).normalize());
        stamp(flameGeometry,flamePaint,p,.87,trail,.87,rot).rotateY(time*14);
        stamp(fxBall,c[1],p,.71,.71,.8,q);
        stamp(fxBall,c[0],p.clone().addScaledVector(dir,.38),.51,.51,.64,q);
        for(let i=0;i<5;i++){
          const a=i*tau/5+time*11;
          const at=V(.74*Math.cos(a),.74*Math.sin(a),-trail*.43).applyQuaternion(q).add(p);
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
    // Treat elemental light consistently in the distant and software views.
    for(const mat of [...palette.flat(),...foam,...glows,flamePaint]){
      mat.fog=false;
      mat.userData.elementLight=true
    }
    function erupt(p,c,water,u,ultimate){
      const rise=Math.sin(pi*u)**.65,rad=(ultimate?3.13:2.53)*(.62+.38*u);
      const base=V(p.x,.12,p.z),height=(ultimate?4.27:3.14)+Math.max(0,p.y-1.34);
      flare(base.clone().add(V(0,1,0)),water,rad*2.35);
      stamp(attackRing,c[1],base,rad,rad,rad).rotation.x=-pi/2;haloAt(base,rad*.86,c[2]);
      for(let j=0;j<(ultimate?9:6);j++){
        let a=j*tau/(ultimate?9:6)+time*(water?4:.64);
        let v=V(Math.sin(a),0,Math.cos(a)),h=rise*height*(.72+.27*Math.cos(j*4.45));
        if(water){
          stamp(plume,foam[1+j%3],base,rad,h,rad).rotation.y=a;
          if(j%2===0)stamp(plume,foam[0],base,rad*.93,h*1.04,rad*.93).rotation.y=a+.08;
        }else{
          const foot=base.clone().addScaledVector(v,rad*.68);
          const o=stamp(flameGeometry,flamePaint,foot,rad*.29,h*1.27,rad*.28);
          o.rotation.order='YXZ';o.rotation.y=a;o.rotation.x=.14+.14*Math.sin(time*15+j);
          const fork=stamp(flameGeometry,flamePaint,foot,rad*.136,h*.74,rad*.14);
          fork.rotation.order='YXZ';fork.rotation.y=a+.46;fork.rotation.x=.51;
        }
        let tip=base.clone().addScaledVector(v,rad*(.65+u)).add(V(0,h*1.14,0));
        stamp(water?fxBall:drop,c[j%3],tip,.112,.24,.112).rotation.z=Math.cos(a);
      }
    }
    function castArt(b){
      const k=b.move,u=b.age/b.duration;
      if(!(u>=0&&u<1))return;
      const c=palette[b.i],mouth=b.jaw.localToWorld(V(0,.08,b.i?.78:1.15));
      const end=b.target,axis=end.clone().sub(mouth),q=aim(axis),r=Math.sin(pi*u);
      if(k===5&&!b.i&&!b.quenched){
        erupt(end,c,0,u,true);
        for(let j=0;j<8;j++){
          const a=j*tau/8,at=V(end.x,.16,end.z),v=V(Math.cos(a),0,Math.sin(a));
          stamp(drop,c[1],at.clone().addScaledVector(v,1.85),.24*r,.1,2*r,aim(v));
          stamp(drop,boulder,at.addScaledVector(v,u*4).add(V(0,r*(3+j%3),0)),.24*r,.47*r,.34*r).rotation.x=u*9
        }
      }
      if(k===2){
        const yaw=round.players[actors.indexOf(b)].dir??b.g.rotation.y,scale=b.g.scale.x;
        const at=b.pos.clone().add(V(2.62*Math.sin(yaw),2.42*scale,2.62*Math.cos(yaw)));
        // Lead edge reaches the opponent first, followed by tapered claw marks.
        const contact=.1/b.duration;
        // Trace the first claw tip through the follow-through without extending the hitbox.
        if(u>.15&&u<.69){
          const side=b.i?-1:1;
          for(let z=0;z<6;z++){
            const progress=u-z*.028;
            if(progress<.08)break;
            const angle=yaw+side*(progress-contact)*3.8;
            const tip=at.clone().add(V(Math.sin(angle)*2.4,side*(progress-.27)*2.15,Math.cos(angle)*2.4));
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
          stamp(b.i?fxBall:drop,c[1],at.clone().add(V(3.7*span*Math.cos(a),.37*j,-3.7*span*Math.sin(a))),.25*span,.25*span,.52*span)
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
        const center=end.clone().add(V(0,1.1,0));
        for(let j=0;j<4;j++){
          const a=j*pi/2+u*6.28;
          let p=center.clone().add(V(2.55*Math.sin(a),0,2.55*Math.cos(a)));
          if(b.i){
            const rad=(1.45+.42*j)*r;
            stamp(fxRing,c[j%3],center.clone().add(V(0,j*.76,0)),rad,rad,rad).rotation.set(pi/2+.28*Math.cos(a),0,.3)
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
    function paintCombat(){
      drawn=0;basin.value.z=-1;
      for(const b of actors){
        if(b.age<b.duration)castArt(b);
        if(b.impact<.31){
          const u=b.impact/.31,c=palette[b.blocked?b.i:b.foe.i],p=b.pos.clone().add(V(0,1.44,0));
          const view=camera.position.clone().sub(p).normalize(),q=aim(view),rad=.63+2.16*u;
          // These sparks sit just above the visible hide and armor.
          p.addScaledVector(view,1.56*b.g.scale.x);
          flare(p,b.blocked?b.i:b.foe.i,4*(1-u));
          stamp(attackRing,c[b.blocked?1:0],p,rad,rad,1-u,q);
          for(let j=0;j<9;j++){
            let a=j*tau/9,r=(1-u)*.185;
            const v=V(Math.cos(a),Math.sin(a),0).applyQuaternion(q);
            stamp(drop,c[j%3],p.clone().addScaledVector(v,rad*(1+.42*Math.sin(j*7))),r,r,r*6,aim(v))
          }
        }
      }
      if(round)terrain();
      if(round&&!round.rest&&state.phase==='fight')for(const s of round.shots)missile(s,actors[s.i],playing?Math.max(0,Math.min(solo?1/30:.08,(performance.now()-latest)/1000))*(s.k?18.3:actors[s.i].i?35.4:30.6):0);
      for(let i=drawn;i<fxCache.length;i++)fxCache[i].visible=false;
    }
const falls=light(0xbafaff),melt=light(0xff951c);
const cascades=[];
for(const sign of [-1,1]){
 const x=4*sign,z=20*sign,tier=sign<0?7.4:6.1;
 const layer=wood(x,z,5,(shape,facet)=>{
   for(let n=-4;n<=4;n++){
     const h=tier*(1-.064*Math.abs(n))+.65*rnd(),dx=n*1.6,dz=sign*(1.78+rnd()*.53);
     shape(dx,h*.43,dz,2.1,h*.56,2.1,n%2?0x81918a:0x6b7979,1);
     shape(dx,h-.27,dz,1.96,.72,2.27,n%2?0x92c74e:0x78b854,1);
     if(Math.abs(n)>1){
       shape(dx,h*.17,-sign*1.1,1.58,h*.21,1.81,0x74857a,1);
       shape(dx,h*.37,-sign*1.1,1.52,.71,1.59,0x70ad49);
     }
   }
   for(let n=0;n<13;n++){
     const left=-1.84+n*.28,right=left+.3;
     const lip=sign*(-.67-rnd()*.54),stone=-sign*(1.74+rnd()*.58);
     const c=new T.Color([0x5be3ec,0xe1fffc,0x75dbf8,0xa4f7fb][n%4]);
     const deck=[left,tier+.7,lip],edge=[right,tier+.7,lip],foot=[left*1.18,.04,stone],tail=[right*1.18,.04,stone];
     facet(deck,edge,foot,c);facet(edge,tail,foot,c);
     facet(deck,edge,[left,tier+.5,sign*2],c);facet(edge,[right,tier+.5,sign*2],[left,tier+.5,sign*2],c)
   }
   for(let j=0;j<13;j++){
     shape(rnd()*4.66-2.33,.25,-sign*(1.65+rnd()*.86),.81,.24+rnd()*.62,.75,j%2?0xffffff:0xadf3ec);
   }
 });
 cascades.push({layer,sign,tier,x,z})
}
const poolMat=new T.MeshStandardMaterial({color:0x089cda,emissive:0x063965,transparent:true,opacity:.82,roughness:.16});
const lavaMat=mat(0xff6213,0xdd2700),floorDisk=new T.CylinderGeometry(1,1,.055,42),boulder=mat(0x536575);
const moss23=light(0x8abd54);
const mistMat=new T.MeshBasicMaterial({color:0xe8faff,transparent:true,opacity:.24,depthWrite:false});
const lakeSurface=new T.MeshBasicMaterial({color:0x26deeb,transparent:true,opacity:.26,depthWrite:false});
const seabed=light(0x075575);
function terrain(){
 fieldMaterial.uniforms.clock.value=time;
 secondLake.value.z=-1;
 for(const {layer,sign,tier,x,z} of cascades){
   if(!layer.visible)continue;
   for(let j=0;j<6;j++){
     const phase=(time*1.16+j*.36)%1;
     stamp(fxBall,falls,V(x+.61*(j-2.5),.47+tier*(1-phase),z-sign*(1.31+phase*1.27)),.058,.46,.07);
   }
 }
 for(const [x,z] of round.pillars||[]){
   stamp(rock,boulder,V(x,.69,z),.95,1.26,1).rotation.z=.24;
   stamp(rock,moss23,V(x-.16,1.57,z),.78,.37,.83).rotation.z=.19;
   stamp(rock,boulder,V(x+.59,.28,z+.14),.54,.52,.71);
 }
 for(const a of round.zones||[]){
  const p=V(a.x,.084,a.z),r=a.r*Math.min(1,a.life/9),wet=['water','vortex'].includes(a.type);
  if(a.type==='lake'){
    // An independent aperture for each lagoon lets two Aquoros dive at once.
    if(state.phase!=='over'&&actors.some(local=>local.i&&local.swim&&Math.hypot(local.pos.x-p.x,local.pos.z-p.z)<r)){
      (basin.value.z<0?basin:secondLake).value.set(p.x,p.z,(r-.21)**2);
      stamp(floorDisk,seabed,V(a.x,-3.9,a.z),r+3,1,r+3);
      stamp(floorDisk,lakeSurface,p,r-.13,1,r-.13);
    }
    for(let n=0;n<5;n++){
     const f=.7+.3*Math.sin(3*time+5*n);
     stamp(fxBall,falls,V(p.x+Math.cos(n*4)*3.41,.042,p.z+Math.sin(n*4)*3.41+Math.sin(time+4*n)*.4),.54*f,.017,.052)
    }
    continue
  }
  if(a.type==='steam'){
   for(let i=0;i<7;i++)stamp(fxBall,mistMat,V(p.x+Math.cos(i*4)*1.26,1.23+.74*Math.sin(time*3+i),p.z+Math.sin(i*4)),1.4,1.15,1.1);
   continue
  }
  stamp(floorDisk,wet?poolMat:a.type==='stone'||a.type==='ash'?boulder:lavaMat,p,r,1,r);
  if(a.type==='stone'||a.type==='ash')continue;
  haloAt(V(p.x,.146,p.z),r*(.87+.08*Math.sin(time*6)),wet?ice:hot);
  if(!wet)for(let j=0;j<7;j++)stamp(drop,boulder,V(a.x+.47*r*Math.cos(j*4),.144,a.z+.47*r*Math.sin(j*4)),.18*r,.055,.39*r).rotation.y=-j*4;
 }
 for(let i=0;i<2;i++){
  const p=round.players[i],b=actors[i],q=actors[1-i];
  if(state.phase==='intro'&&p.kind&&b.swim&&b.pos.y> -2.25){
   const splash=1.7+.64*Math.cos(time*12);
   for(let j=0;j<3;j++)haloAt(V(b.pos.x,.12+j*.095,b.pos.z),splash+j*.45,foam[j])
  }
  if(p.wind){
   if(round.rest||state.phase!=='fight')continue;
   const charge=1-p.wind/(p.kind?14:16),c=palette[p.kind];
   if(!p.kind){
    const focus=V(p.tx,.25,p.tz);
    stamp(attackRing,c[2],focus,3.7,3.7,1).rotation.x=-pi/2;
    const radius=3.3-2.42*charge;
    stamp(attackRing,c[1],focus,radius,radius,1).rotation.x=-pi/2
   }else{
    // Converging foam marks the locked travel direction during the windup.
    const axis=V(Math.sin(p.dir),0,Math.cos(p.dir)),rot=aim(axis);
    for(let j=0;j<3;j++){
      const d=3.1+2.7*j+charge;
      const at=V(p.x,.3,p.z).addScaledVector(axis,d);
      stamp(blade,c[j%2],at,(p.crest?.73:1)*(2.85-j*.42),1,1.77,rot);
      if(p.crest){
        const rise=V(at.x,1.1+j*1.64+charge,at.z);
        stamp(fxRing,c[j%2],rise,1.64,1.64,1).rotation.x=pi/2
      }
    }
   }
   const chargeAt=b.jaw.localToWorld(V(0,.08,b.i?.78:1.15)),r=.31+.55*charge;
   stamp(fxBall,c[1],chargeAt,r,r,r);
   flare(chargeAt,b.i,2+4.5*charge)
  }
  if(p.burn)flare(b.pos.clone().add(V(0,1.8,0)),0,2.4+.7*Math.sin(time*22));
  if(p.dash)for(let n=1;n<=4;n++)stamp(drop,palette[p.kind][1],b.pos.clone().add(V(-p.dx*.57*n,1+p.y*.02,-p.dz*.57*n)),.11,.14,.64,aim(V(p.dx,0,p.dz)));
  if(p.dive){
   for(let j=0;j<8;j++)stamp(fxBall,fxIce,V(p.x+.68*Math.sin(j*5),.15+.55*((time+j*.31)%1),p.z+.66*Math.cos(j*5)),.075,.085,.075);

   for(let j=0;j<3;j++)haloAt(V(p.x+Math.sin(time+j*2)*2,.23,p.z+Math.cos(time+j*2)*2),.74+.28*Math.sin(time*7+j),ice);
  }
  if(!p.jet||p.dive&&!p.exposed||round.rest||state.phase!=='fight')continue;
  const opponent=round.players[1-i];
  const distance=Math.hypot(p.x-opponent.x,p.z-opponent.z),reach=p.jetRange??14;
  const d=Math.min(distance,reach)*(round.clash?.5:1);
  const start=b.jaw.localToWorld(V(0,.042,b.i?.78:1.137));
  const end=V(p.x+Math.sin(p.aim)*d,q.pos.y+1.64,p.z+Math.cos(p.aim)*d);
  if(opponent.dive&&!opponent.exposed)end.y=.19;
  if(reach<distance)end.y=T.MathUtils.lerp(p.y+2.4,end.y,reach/distance);
  if(round.clash){
    // Beams share one collision point, even at different altitudes or when
    // the combatants are closer than the combined length of both snouts.
    const other=q.jaw.localToWorld(V(0,.042,q.i?.78:1.137));
    end.copy(start).lerp(other,.5);
    if((end.x-start.x)*Math.sin(p.aim)+(end.z-start.z)*Math.cos(p.aim)<0)start.copy(end)
  }else if(distance>0&&d<Math.hypot(start.x-p.x,start.z-p.z))start.lerp(V(p.x,start.y,p.z),.76);
  const v=end.clone().sub(start),axis=aim(v),len=v.length();
  // Spray leaves the tip along the impact normal and falls away from the beam.
  if(round.clash||reach<distance)for(let j=0;j<5;j++){
    const t=(time*3+j*.23)%1,a=j*2.4;
    const spray=V(Math.sin(a)*t,Math.cos(a)*t,-t*t).applyQuaternion(axis).add(end);
    stamp(drop,palette[b.i][j%2],spray,.09,.12,.37*(1-t),axis)
  }
  if(len<.05){flare(end,b.i,4);continue}
  const c=palette[b.i];
  if(b.i){
   const rot=new T.Quaternion().setFromUnitVectors(upAxis,v.clone().normalize());
   stamp(jetCore,c[1],start.clone().lerp(end,.5),.45,len,.45,rot);
   stamp(coil,c[0],start,.6,.6,len,axis).rotateZ(time*19);
   stamp(coil,c[2],start,.55,.55,len,axis).rotateZ(time*19+pi);
   for(let j=0;j<5;j++){
     const u=(time*2.7+j*.2)%1,r=.59+.25*u;
     stamp(jetPulse,c[0],start.clone().lerp(end,u),r,r,r,axis)
   }
  }else{
   const rot=new T.Quaternion().setFromUnitVectors(upAxis,v.clone().normalize());
   stamp(jetCore,c[1],start.clone().lerp(end,.5),.32,len,.32,rot);
   // Overlap flowing tongues of unequal length and light the core all
   // the way from the muzzle to the server-confirmed stopping point.
   stamp(coil,c[0],start,.55,.56,len,axis).rotateZ(time*15);
   for(let j=0;j<8;j++){
    const u=(time*1.9+j/8)%1,r=(.36+.79*u)*(.92+.26*Math.sin(j*4+time*9));
    const a=j*2.36+time*6;
    let here=start.clone().lerp(end,u);
    here.add(V(Math.cos(a)*u*.49,Math.sin(a)*u*.45,0).applyQuaternion(axis));
    stamp(flameGeometry,flamePaint,here,r,Math.min(len*(1-u),len*(.41+.15*Math.cos(a))),r,rot).rotateY(j*2.4+time*11);
    stamp(drop,c[j%3],here.add(V(0,r*1.11,0)),.135,.15,r*.61,axis)
   }
  }
  const pulse=.73+.18*Math.sin(35*time);
  stamp(fxBall,c[0],end,pulse,pulse,pulse);
  flare(end,b.i,5.7)
 }
}

// Unlit, opaque burst and spell pieces differ in transform and tint only.
// Group them for WebGL. Keep translucent water, steam, glows and strike
// meshes with custom vertex colours in their original rendering passes.
const instanceSets=new Map(),batched=[],lodSwaps=[];
const sharedFX=new T.MeshBasicMaterial({side:T.DoubleSide});
function queueInstance(o){
 const m=o.material;
 if(!o.visible||!m.isMeshBasicMaterial||m.transparent||m.map||m.vertexColors||m.side!==T.DoubleSide)return;
 const g=o.geometry;
 let set=instanceSets.get(g);
 if(!set){
   const mesh=new T.InstancedMesh(g,sharedFX,192);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
   mesh.setColorAt(0,m.color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   scene.add(mesh);set={mesh};instanceSets.set(g,set)
 }
 const batch=set.mesh;
 if(batch.count>=batch.instanceMatrix.count)return;
 o.updateMatrix();batch.setMatrixAt(batch.count,o.matrix);batch.setColorAt(batch.count,m.color);
 batch.count++;batched.push(o);o.visible=false
}
function beginPass(){
 if(renderer.software)return;
 for(let i=0;i<drawn;i++){
   const o=fxCache[i];
   const smaller=compactMode&&simpleFX.get(o.geometry);
   if(smaller){lodSwaps.push(o,o.geometry);o.geometry=smaller}
   queueInstance(o)
 }
 for(const item of effects)queueInstance(item.o);
 for(const {mesh} of instanceSets.values())if(mesh.count){
   mesh.visible=true;
   for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
     a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
   }
 }
 if(compactMode)for(const b of actors)if(b.g.visible)b.g.traverseVisible(o=>{
  if(!o.isMesh)return;
  const low=reducedBodies.get(o.geometry);
  if(low){lodSwaps.push(o,o.geometry);o.geometry=low}
 })
}
function finishPass(){
 if(renderer.software)return;
 for(let i=0;i<lodSwaps.length;i+=2)lodSwaps[i].geometry=lodSwaps[i+1];
 lodSwaps.length=0;
 for(const o of batched)o.visible=true;
 batched.length=0;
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
 const pixelRadial=new Float32Array(256);
 for(let j=0;j<256;j++){
  const d=Math.sqrt(j/255);
  pixelRadial[j]=d<.44?.56-d*(.26/.44):.30*(1-d)/.56
 }
 const mists=[];
 // Additive glows and vapour need alpha, unlike the opaque z buffer.
 function vapour(o){
  const center=o.position.clone().project(camera),m=camera.projectionMatrix.elements;
  const distance=-o.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
  if(distance<.5)return;
  let x=(1+center.x)*width*.5,y=(1-center.y)*height*.5,r=o.scale.x*.58*height*m[5]/distance;
  if(r<1)return;
  // Blend into the same image. Drawing gradients on the canvas after a
  // putImageData used to require another series of browser paint operations.
  const l=Math.max(0,Math.floor(x-r)),end=Math.min(width,Math.ceil(x+r)),scale=255/(r*r);
  for(let py=Math.max(0,Math.floor(y-r));py<Math.min(height,y+r);py++){
   const row=(py-y)**2*scale;
   for(let px=l;px<end;px++){
    const k=(row+(px-x)**2*scale)|0;
    if(k>=255)continue;
    const a=pixelRadial[k],f=1-a,i=py*width+px,c=pixels[i];
    pixels[i]=pack((c&255)*f+224*a,((c>>8)&255)*f+249*a,((c>>16)&255)*f+255*a)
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
  // A subpixel face that touches no sample row or column cannot write
  // depth. Cull it before sorting the corners or computing edge slopes.
  if((Math.ceil(ay)===Math.ceil(by)&&Math.ceil(ay)===Math.ceil(cy))||
     (Math.ceil(xy[i])===Math.ceil(xy[j])&&Math.ceil(xy[i])===Math.ceil(xy[k])))return;
  if(ay>by){let a=ay;ay=by;by=a;a=i;i=j;j=a}
  if(by>cy){let a=by;by=cy;cy=a;a=j;j=k;k=a}
  if(ay>by){let a=ay;ay=by;by=a;a=i;i=j;j=a}
  let y=ay<0?0:Math.ceil(ay),stop=cy>=height?height:Math.ceil(cy);
  if(y>=stop)return;
  const ax=xy[i],bx=xy[j],cx=xy[k];
  if((ax<0&&bx<0&&cx<0)||(ax>=width&&bx>=width&&cx>=width))return;
  const az=xy[i+2],bz=xy[j+2],cz=xy[k+2];
  if(!az||!bz||!cz)return;
  const ac=1/(cy-ay),dx=(cx-ax)*ac,dz=(cz-az)*ac;
  const span=bx-ax-dx*(by-ay);
  if(span<.001&&span>-.001)return;
  const zx=(bz-az-dz*(by-ay))/span;
  let x1=ax+dx*(y-ay),z1=az+dz*(y-ay);
  for(let half=0;half<2;half++){
   const end=half?stop:Math.min(stop,Math.ceil(by));
   if(y>=end)continue;
   const step=half?(cx-bx)/(cy-by):(bx-ax)/(by-ay);
   let x2=half?bx+step*(y-by):ax+step*(y-ay);
   for(;y<end;y++,x1+=dx,x2+=step,z1+=dz){
    let l=span>0?x1:x2,h=span>0?x2:x1;
    l=l<=0?0:Math.ceil(l);h=h>=width?width:Math.ceil(h);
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
   pixels.fill(pack(86+f*162,183+f*65,241-f*26),y*width,(y+1)*width)
  }
  depth.fill(0);
  // Floor layers draw first. Cut out the local lake by ray intersection
  // to show the swimmer below its surface, matching the WebGL depth rule.
  const land=meadow.pixels;
  {
   const world=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
   for(let y=0;y<height;y++){
    const v=(1-2*y/height)/proj[5],dy=v*world[5]-world[9];
    if(dy>=0)continue;
    const k=-(camera.position.y+.014)/dy,dx=camera.position.x+k*(v*world[4]-world[8]),dz=camera.position.z+k*(v*world[6]-world[10]);
    const stride=2*k/(width*proj[0]),xs=stride*world[0],zs=stride*world[2];
    const groundDepth=1/k,poolDepth=1/(k+5);
    let px=dx-k*world[0]/proj[0],pz=dz-k*world[2]/proj[0];
    for(let x=0,at=y*width;x<width;x++,at++,px+=xs,pz+=zs){
     if(px< -32||px>=32||pz< -32||pz>=32){
      if(k<135){pixels[at]=0xff976a28;depth[at]=groundDepth}
      continue
     }
     const inPool=(lake.z>0&&(px-lake.x)**2+(pz-lake.y)**2<lake.z)||(lake2.z>0&&(px-lake2.x)**2+(pz-lake2.y)**2<lake2.z);
     pixels[at]=inPool?0xff995713:land[(((pz+32)*16|0)<<10)+((px+32)*16|0)];
     depth[at]=inPool?poolDepth:groundDepth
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
  // Blend contact shadows into the ground before drawing opaque fighters.
  // Bound the work to the projected footprint, including in full-map view.
  for(const b of actors){
   if(!b.shade.visible)continue;
   const origin=b.shade.position.clone().applyMatrix4(camera.matrixWorldInverse);
   if(origin.z>=-camera.near)continue;
   const rx=1.45*b.shade.scale.x*height*camera.projectionMatrix.elements[5]/(-origin.z);
   const ry=Math.max(1,rx*.9*camera.position.y/(-origin.z));
   origin.applyMatrix4(camera.projectionMatrix);
   const cx=(origin.x+1)*width*.5,cy=(1-origin.y)*height*.5;
   const strength=.68/(1+.26*Math.max(0,b.pos.y));
   const x0=Math.max(0,Math.floor(cx-rx)),x1=Math.min(width,Math.ceil(cx+rx));
   for(let y=Math.max(0,Math.floor(cy-ry));y<Math.min(height,cy+ry);y++){
    const row=1-((y-cy)/ry)**2;
    for(let x=x0;x<x1;x++){
     const f=row-((x-cx)/rx)**2;
     if(f<=0)continue;
     const i=y*width+x,c=pixels[i],a=1-strength*f*f;
     pixels[i]=pack((c&255)*a,((c>>8)&255)*a,((c>>16)&255)*(.2+a*.8))
    }
   }
  }
  mists.length=0;scene.traverseVisible(mesh);
  for(const o of mists)vapour(o);context.putImageData(image,0,0)
 }
 return {software:true,domElement:canvas,getPixelRatio:()=>ratio,setPixelRatio(r){ratio=r;if(width)size(innerWidth,innerHeight)},setSize:size,render}
}
