    const $ = (id) => document.getElementById(id),
      V = (...a) => new T.Vector3(...a),
      pi = Math.PI,
      tau = 2 * pi;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
    let renderer;
try{ renderer=new T.WebGLRenderer({antialias:false,powerPreference:"high-performance"})}
catch{const c=document.createElement("canvas");renderer=softwareRenderer(c,c.getContext("2d"))}
    document.body.prepend(renderer.domElement);
    function size() {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(1.15, devicePixelRatio, Math.sqrt(980000 / (innerWidth * innerHeight))),
      );
      renderer.setSize(innerWidth, innerHeight);
    }
    size();
    addEventListener("resize", size);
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
    const sky = obj(
      scene,
      new T.SphereGeometry(110, 24, 12),
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader:
          "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 v;void main(){vec3 d=normalize(v);float h=smoothstep(-.06,.38,d.y);vec3 col=mix(mix(vec3(.99,.38,.19),vec3(.25,.65,.88),smoothstep(-.6,.6,d.x)),vec3(.055,.047,.17),pow(h,.7));float r=length(d-vec3(0.,.065,-.998));col+=vec3(1.,.66,.37)*(.06/(r+.01));col=mix(vec3(.16,.09,.2),col,smoothstep(.073,.078,r));gl_FragColor=vec4(col,1.);}",
      }),
    );
    const basalt = mat(0x27263b),

      gold = light(0xffcf84),
      ice = light(0x66eeff),
      hot = light(0xff6626),
      dark = mat(0x101326);
    // A continuous outer contour keeps all camera headings inside the
    // skyline, even when the player zooms out at the edge of the arena.
    const sentinels=[];
    for(let layer=0;layer<2;layer++){
      const count=113,points=[],colors=[],ids=[];
      for(let j=0;j<count;j++){
        const angle=tau*j/count,s=Math.sin(angle),c=Math.cos(angle);
        const radius=50+layer*21+4*rnd();
        const h=3+layer*6+Math.pow(rnd(),2)*9+3*Math.cos(7*angle+layer);
        const tone=new T.Color(layer?0x74638d:0x34304d).lerp(new T.Color(s>0?0x4278a0:0x995363),.12+rnd()*.48);
        const n=j*3,k=(n+3)%(count*3);
        points.push(s*radius,-10,c*radius,s*(radius+3),h*.46,c*(radius+3),s*(radius+6),h,c*(radius+6));
        for(const light of [.26,.63,1])colors.push(tone.r*light,tone.g*light,tone.b*light);
        ids.push(n,n+1,k,k,n+1,k+1,n+1,n+2,k+1,k+1,n+2,k+2)
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setIndex(ids);obj(scene,geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
    }
    const disk = (r, h, y, m) => obj(scene, new T.CylinderGeometry(r, r + 0.1, h, 80), m, 0, y - h / 2, 0);
    // Cut an opening into every floor layer for the local swimmer. Keeping
    // the hole and water tied to the same zone avoids fake x-ray overlays.
    const basin={value:V(0,0,-1)};
    function floorPaint(color){
      const m=light(color);m.userData.ground=true;
      m.onBeforeCompile=shader=>{
        shader.uniforms.basin=basin;
        shader.vertexShader='varying vec2 floorXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfloorXZ=(modelMatrix*vec4(position,1.)).xz;');
        shader.fragmentShader='uniform vec3 basin;varying vec2 floorXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          'vec2 off=floorXZ-basin.xy;if(dot(off,off)<basin.z)discard;');
      };
      return m
    }
    // Below the ring, the caldera and lagoon meet along the north/south seam.
    const chasm=new T.ShaderMaterial({
      uniforms:{clock:{value:0}},
      vertexShader:'varying vec2 xz;void main(){xz=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 xz;uniform float clock;
      void main(){
        float d=length(xz),s=smoothstep(-11.,11.,xz.x);
        float wave=sin(2.*d-.7*clock+sin(.62*xz.y+clock*.33))*.5+.5;
        float band=exp(-abs(d-20.5)*.25);
        float pulse=pow(wave,10.)*band;
        vec3 colour=mix(vec3(.18,.069,.132),vec3(.04,.125,.23),s);
        vec3 element=mix(vec3(.78,.23,.046),vec3(.03,.56,.8),s);
        colour+=element*(band*.48+pulse*.41)*(.64+.36*sin(xz.x*.7+xz.y));
        colour=mix(colour,vec3(.088,.069,.159),smoothstep(32.,61.,d));
        gl_FragColor=vec4(colour,1.);
      }`
    });
    chasm.userData.ground=true;
    disk(110,.4,-4.5,chasm);
    // The surrounding stepped rocks are below the playable surface.
    const rimStone=light(0x27253a),rimLight=light(0x44314c),outcrop=new T.OctahedronGeometry();
    for(let j=0;j<110;j++){
      const a=tau*j/110,far=j%4===0,r=far?30+rnd()*13:20+rnd()*6;
      const h=far?2+rnd()*4:.8+2.8*rnd();
      const o=ell(scene,j%5?rimStone:rimLight,Math.sin(a)*r,-4.35,Math.cos(a)*r,far?5:1.4,h,far?5:1.6,outcrop);
      o.rotation.y=-a;o.rotation.z=.13*Math.sin(j*17)
    }
    for(let j=0;j<64;j++){
      const a=tau*j/64,r=17.84,x=Math.sin(a),z=Math.cos(a);
      ell(scene,x<0?hot:ice,r*x,-.55,r*z,.77,.072,.24,box).rotation.y=a
    }

    disk(18,4.5,-.08,floorPaint(0x27263b));
    function ring(g, r, w, m, y) {
      let o = obj(g, new T.RingGeometry(r - w, r, 96), m, 0, y, 0);
      o.rotation.x = -pi / 2;
      return o;
    }
    const stone = [0x393448, 0x433b52, 0x34364e, 0x43384b].map(floorPaint);
    for (let j = 0; j < 9; j++)
      for (let i = 0, n = 8 * (j + 1); i < n; i++) {
        let o = obj(
          scene,
          new T.RingGeometry(j * 2 + 0.025, j * 2 + 1.99, 2, 1, (tau * i) / n + 0.003, tau / n - 0.006),
          stone[Math.floor(rnd() * 4)],
        );
        o.rotation.x = -pi / 2;
      }
    const floorGold=floorPaint(0xffcf84);
    for (let r of [1.9, 2.04, 7.94, 14.93, 15.06, 17.7]) ring(scene, r, 0.036, floorGold, 0.02);
    for (let i = 0; i < 48; i++) {
      let a = (i * tau) / 48,
        x = Math.sin(a),
        z = Math.cos(a),
        m = x < 0 ? hot : ice;
      ell(scene, m, x * 16.35, 0.025, z * 16.35, 0.055, 0.018, i % 3 ? 0.13 : 0.32, box).rotation.y = a;
      if (i % 3 === 0 && z < -0.12 && Math.abs(x) > 0.15) {
        let h = 2 + rnd() * 3;
        const tower=group(scene,20*x,0,20*z);sentinels.push(tower);
        ell(tower,basalt,0,h*.5-3,0,.73,h*.5+2,.73,box).rotation.y=a;
        ell(tower,m,0,h-1,0,.75,.06,.75,box).rotation.y=a;
        ell(tower,m,0,h,0,.28,.76,.28,new T.OctahedronGeometry());
        batch(tower)
      }
    }
    // Merge rigid surfaces in local space. Keep every joint independent.
    function batch(g, staticOnly = false) {
      const bins = new Map();
      for (let child of g.children.slice()) {
        if (!staticOnly && child.isGroup) batch(child);
        if (!child.isMesh || child === sky) continue;
        let bin = bins.get(child.material) || [];
        bin.push(child);
        bins.set(child.material, bin);
      }
      for (let [material, objects] of bins) {
        if (objects.length < 2) continue;
        const pos = [],
          normal = [];
        for (let o of objects) {
          o.updateMatrix();
          let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
          geo.applyMatrix4(o.matrix);
          pos.push(...geo.attributes.position.array);
          normal.push(...geo.attributes.normal.array);
          g.remove(o);
          geo.dispose();
        }
        const result = new T.BufferGeometry();
        result.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        result.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
        obj(g, result, material);
      }
    }
    batch(scene, true);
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
      const mesh=new T.BufferGeometry(),n=20,rows=53;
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
      geo.setIndex(idx);geo.computeVertexNormals();
      return obj(parent,geo,material);
    }
    function sweep(parent,material,s,points,flatten=1){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>V(s*x,y,z)));
      const n=2*(points.length-1),frames=curve.computeFrenetFrames(n,false);
      return patch(parent,material,6,n,(a,u)=>{
        const j=Math.round(u*n),k=Math.min(points.length-2,Math.floor(j/2));
        const r=T.MathUtils.lerp(points[k][3],points[k+1][3],j/2-k);
        let offset=frames.normals[j].clone().multiplyScalar(r*Math.cos(tau*a)).addScaledVector(frames.binormals[j],r*Math.sin(tau*a));
        offset.y*=flatten;
        return curve.getPoint(u).add(offset);
      });
    }
    function profile(parent,material,rows){
      const path=new T.CatmullRomCurve3(rows.map(([z,y,w])=>V(z,y,w)));
      const height=new T.CatmullRomCurve3(rows.map(([z,y,w,h])=>V(z,h,0)));
      patch(parent,material,24,rows.length*2,(a,u)=>{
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
    const cornea=new T.SphereGeometry(1,16,10);
// Combine rigid surfaces once per articulated joint. Keep corneas, dynamic
// scales and transparent surfaces separate. Lighting runs at vertices.
const inkLight=new T.ShaderMaterial({
 side:T.DoubleSide,vertexColors:true,
 vertexShader:`varying vec3 col;
 void main(){
 vec3 n=normalize(normalMatrix*normal);
 vec4 eye=modelViewMatrix*vec4(position,1.);
 float rim=abs(dot(n,normalize(-eye.xyz)));
 float l=dot(n,normalize(vec3(-.47,.8,.44)));
 float tone=.52+.31*smoothstep(-.32,-.14,l)+.36*smoothstep(.24,.52,l);
 col=color*mix(.31,tone,smoothstep(.02,.22,rim))+
 vec3(.085,.14,.22)*(1.-smoothstep(.1,.46,rim))*max(0.,n.y);
 gl_Position=projectionMatrix*eye;
 }`,
 fragmentShader:`varying vec3 col;
 void main(){gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
});
function consolidate(root){
 const parts=[];
 for(const o of root.children.slice()){
  if(o.isGroup)consolidate(o);
  if(o.isMesh&&o.material.isMeshStandardMaterial&&!o.material.vertexColors&&!o.material.transparent)parts.push(o)
 }
 if(!parts.length)return;
 const positions=[],normals=[],colors=[],indices=[],seen=new Map();
 for(const o of parts){
  o.updateMatrix();
  const geo=o.geometry.clone().applyMatrix4(o.matrix),pos=geo.attributes.position.array,norm=geo.attributes.normal.array;
  const c=o.material.color.clone().add(o.material.emissive);
  for(let j=0;j<(geo.index?.count??pos.length/3);j++){
   const k=(geo.index?geo.index.array[j]:j)*3;
   const key=[pos[k],pos[k+1],pos[k+2],norm[k],norm[k+1],norm[k+2],o.material.id].join(',');
   let ix=seen.get(key);
   if(ix===undefined){
    ix=positions.length/3;seen.set(key,ix);
    positions.push(pos[k],pos[k+1],pos[k+2]);normals.push(norm[k],norm[k+1],norm[k+2]);colors.push(c.r,c.g,c.b)
   }
   indices.push(ix)
  }
  root.remove(o);geo.dispose()
 }
 const g=new T.BufferGeometry();
 for(const [attr,data] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(attr,new T.Float32BufferAttribute(data,3));
 g.setIndex(indices);obj(root,g,inkLight)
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
      const carapace=group(body),paws=[],ears=[],eyes=[],sails=[],gold=mat(0xffae42,0x512204),ink=mat(0x070d23),shine=light(0xfffdeb);
      gold.roughness=.29;gold.metalness=.52;
      let fan;
      const head=group(body,0,fire?1.45:.67,fire?.76:1.23),jaw=group(head,0,fire?-.19:-.28,.22);
      if(fire){
        const ruby=mat(0xd92c18,0x3c0400),ember=light(0xff8125),sunset=mat(0x842035,0x370412);
        skin.color.setHex(0xe44624);
        armor.color.setHex(0x411938);
        const cream=mat(0xffda92),wine=mat(0x801d39);
        head.scale.set(1.2,1.18,1.075);
        profile(head,skin,[[-.87,.08,.01,.01],[-.52,.115,.638,.598],[0,.107,.816,.74],[.44,.062,.745,.618],[.766,-.011,.57,.376],[1,.002,.484,.284],[1.269,-.04,.398,.213],[1.387,-.083,.013,.01]]);
        profile(jaw,cream,[[-.61,.036,0,0],[-.17,-.07,.637,.266],[.36,-.096,.536,.219],[.86,-.093,.414,.164],[1.103,-.08,0,0]]);
        ell(jaw,wine,0,.01,.493,.487,.084,.61);
        ell(jaw,ruby,0,.049,.712,.313,.077,.32);
        sweep(head,ruby,1,[[0,.565,.46,.14],[0,.854,.043,.228],[0,1.035,-.388,.192],[0,1.105,-.88,.112],[0,1.39,-1.092,0]]);
        sweep(head,gold,1,[[0,.378,.803,0],[0,.619,.503,.109],[0,.827,.228,.108],[0,.987,-.055,.057],[0,1.063,-.41,0]]);
        for(const s of [-1,1]){
          // Paired ram horns curve out and back to a warm gold tip.
          sweep(head,armor,s,[[.356,.537,-.2,.256],[.68,.797,-.346,.216],[.907,1.04,-.696,.153],[.963,1.25,-.937,.1]]);
          sweep(head,gold,s,[[.824,.935,-.54,.191],[.938,1.148,-.811,.139],[.965,1.364,-.946,.091],[.932,1.63,-1.009,0]]);
          sweep(head,gold,s,[[.501,.66,-.285,.249],[.592,.726,-.322,.249],[.63,.749,-.34,.199]]);
          const ear=group(head,s*.64,.115,-.155);ears.push(ear);
          sweep(ear,wine,s,[[0,0,0,.188],[.284,.064,-.188,.258],[.52,.237,-.415,.166],[.758,.53,-.729,0]]);
          sweep(ear,ember,s,[[.058,.021,.156,.095],[.34,.103,-.015,.111],[.61,.343,-.429,0]]);
          sweep(ear,ruby,s,[[0,-.16,0,.186],[.226,-.21,-.25,.179],[.436,-.179,-.474,.112],[.58,-.107,-.75,0]]);
          const eye=group(head,s*.472,.174,.668);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*.716;eye.rotation.z=s*.224;
          ell(eye,ink,0,.01,0,.325,.303,.131,cornea);
          ell(eye,lenses[0],0,-.002,.032,.305,.282,.139,cornea);
          sweep(head,armor,s,[[.153,.309,.85,.017],[.404,.426,.717,.085],[.662,.535,.419,.115],[.874,.592,-.01,0]]);
          sweep(head,ruby,s,[[.154,.343,.832,.026],[.415,.516,.656,.113],[.64,.639,.325,.118],[.771,.789,-.223,0]]);
          ell(head,wine,s*.226,.115,1.244,.061,.032,.078).rotation.x=.608;
          sweep(head,wine,s,[[0,-.205,1.315,.014],[.356,-.212,1.149,.026],[.543,-.19,.793,.026],[.714,-.131,.445,.023],[.749,-.07,.363,0]]);
          sweep(head,shine,s,[[.449,-.195,.969,.074],[.469,-.285,.964,.055],[.476,-.398,.925,0]]);
          for(let j=0;j<2;j++)ell(head,gold,s*(.74+j*.033),-.044+j*.066,.317-j*.17,.049,.047,.092,new T.OctahedronGeometry());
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
            return new T.CatmullRomCurve3(r.map(([x,y,z])=>V(s*x,y,z)));
          });
          for(let j=0;j<4;j++){
            const web=(u,t)=>{
              const arch=Math.sin(u*pi),v=t*(1-.18*arch*t);
              let p=curves[j].getPoint(v).lerp(curves[j+1].getPoint(v),u);
              p.z+=.18*arch*Math.sin(t*pi);
              return p;
            };
            patch(sail,sunset,12,12,web);
            patch(sail,ruby,12,2,(u,v)=>web(u,.86+.14*v).add(V(0,0,.009)));
            patch(sail,ember,12,1,(u,v)=>web(u,.982+.018*v).add(V(0,0,.02)));
          }
        }
        for(let j=0;j<26;j++){
          const joint=group(body);tail.push(joint);
          const r=.506*(1-(j/26)**2)+.048;
          if(j>1&&j<25){
            sweep(joint,armor,1,[[0,r*.75,.09,r*.37],[0,r*1.21,-.08,r*.225],[0,r*1.66,-r*.65,0]]);
            sweep(joint,ember,1,[[0,r,.16,.033],[0,r*1.28,.017,.028],[0,r*1.64,-r*.64,0]]);
          }
          if(j===25){
            sweep(joint,ruby,1,[[0,0,.22,.08],[0,.05,-.33,.24],[0,.24,-.7,.15],[0,.32,-1.18,0]]);
            for(const s of [-1,1])sweep(joint,ember,s,[[.02,0,.07,.075],[.17,.08,-.36,.115],[.22,.33,-.77,0]]);
          }
        }
      }else{
        const jade=mat(0x20c1ac),sea=mat(0x164189),pearl=mat(0xffebbc),surf=light(0x7bffed);
        skin.color.setHex(0x36badd);
        ell(body,pearl,0,-.29,-.21,1.24,.64,1.51);
        const shell=(a,t,h=0)=>V(1.36*Math.cos(a)*Math.sin(t),.01+1.18*Math.cos(t)+h,-.26+1.63*Math.sin(a)*Math.sin(t));
        patch(body,armor,56,18,(a,u)=>shell(a*tau,u*pi*.55));
        for(let [y,r,material] of [[-.094,.101,pearl],[.016,.061,gold],[.09,.033,surf]]){
          patch(body,material,56,10,(a,u)=>V((1.36+r*Math.cos(u*tau))*Math.cos(a*tau),y+r*Math.sin(u*tau),-.26+(1.63+r*Math.cos(u*tau))*Math.sin(a*tau)));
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
            patch(body,row===1?sea:jade,16,9,(u,v)=>tile(u,v,.036+.072*Math.sin(v*pi)*(row?Math.sin(pi*u):1)));
            if(row){
              patch(body,jade,10,4,(u,v)=>tile(.11+.78*u,.48-.265*Math.sin(pi*u)+v*.12,.112));
              const p=tile(.5,.55,.119);
              ell(body,surf,...p.toArray(),.061,.084,.061,new T.OctahedronGeometry());
            }
          }
        }
        head.scale.set(1.178,1.195,1.056);
        const coral=mat(0xff9074,0x42120b),lagoon=mat(0x3374cd);
        profile(head,skin,[[-.944,.073,0,0],[-.631,.059,.745,.68],[-.13,.077,.934,.859],[.327,.037,.913,.805],[.667,-.04,.725,.595],[.868,-.117,.493,.375],[1.018,-.182,.12,.071],[1.027,-.188,.005,.003]]);
        profile(jaw,pearl,[[-.855,.07,0,0],[-.55,-.093,.699,.298],[-.119,-.079,.817,.326],[.348,-.055,.716,.273],[.66,-.056,.503,.166],[.78,-.023,.01,.008]]);
        const grin=light(0x341637);
        ell(jaw,grin,0,.004,.543,.319,.076,.182);
        ell(jaw,coral,0,.026,.58,.211,.041,.103);
        for(let s of [-1,1]){
          const eye=group(head,s*.449,.126,.764);eyes.push(eye);
          eye.rotation.order="YXZ";eye.rotation.y=s*.551;eye.rotation.z=-s*.092;
          ell(eye,ink,0,.019,0,.266,.328,.128,cornea);
          ell(eye,lenses[1],0,0,.036,.256,.321,.141,cornea);
          sweep(head,lagoon,s,[[.331,.547,.664,0],[.475,.583,.555,.051],[.616,.559,.421,.038],[.703,.499,.33,0]]);
          ell(head,sea,s*.085,-.114,1.004,.024,.031,.019).rotation.z=s*.48;
          sweep(head,grin,s,[[0,-.297,1.019,.021],[.17,-.293,1,.023],[.353,-.258,.957,.023],[.479,-.189,.881,0]]);
          ell(head,coral,s*.68,-.196,.712,.128,.064,.047,cornea).rotation.y=s*.799;
          for(let j=0;j<3;j++)ell(head,surf,s*(.826+.041*j),-.105+.072*j,.534-.163*j,.042,.049,.049);
          sweep(head,jade,s,[[.75,.061,-.061,.14],[.968,.068,-.301,.206],[1.118,.074,-.703,.104],[1.152,.217,-1.032,0]]);
          sweep(head,sea,s,[[.67,-.097,-.092,.135],[.913,-.187,-.397,.162],[1.043,-.177,-.89,0]]);
          for(let j=0;j<2;j++){
            let l=group(body,s*.91,-.295,j?.586:-1.03);legs.push(l);
            l.rotation.y=s*(j?-.44:.71);
            l.scale.setScalar(j?1:.76);
            sweep(l,skin,s,[[0,0,0,.275],[.46,-.074,.035,.475],[.94,-.12,-.182,.33],[1.4,-.11,-.712,0]],.52);
            sweep(l,jade,s,[[.18,.111,.23,.064],[.568,.09,.322,.104],[.948,.019,.063,.082],[1.4,-.11,-.71,0]],.55);
            for(let k=0;k<3;k++)ell(l,surf,s*(.475+.188*k),.169-.026*k,-.047-.047*k,.061,.027,.118-.019*k).rotation.y=s*.39;
          }
        }
        sweep(head,pearl,1,[[0,.472,.823,0],[0,.773,.521,.132],[0,.96,.098,.187],[0,1.027,-.398,.119],[0,1.164,-.681,0]]);
        ell(head,surf,0,.57,.747,.103,.141,.089,new T.OctahedronGeometry());
        // A curling, wave-shaped tail with a pearl inner stripe.
        fan=group(body,0,-.28,-1.31);
        sweep(fan,sea,1,[[0,0,0,.31],[.09,-.01,-.81,.335],[.26,.35,-1.41,.437],[.26,1.14,-1.46,.416],[.22,1.48,-.96,.31],[.18,1.31,-.59,.165],[.15,1.04,-.7,0]]);
        for(const s of [-1,1]){
          sweep(fan,jade,s,[[.15,0,-.18,.12],[.32,.04,-.94,.22],[.47,.52,-1.53,.218],[.55,1.16,-1.47,.175],[.395,1.57,-.95,.11],[.21,1.34,-.6,0]].map(([x,y,z,r])=>[x*.66+s*.19,y,z,r]));
          const ear=group(head,s*.595,.519,-.208);ears.push(ear);
          sweep(ear,sea,s,[[0,0,0,.196],[.259,.279,-.103,.268],[.47,.633,-.125,.178],[.53,.887,-.149,0]]);
          sweep(ear,jade,s,[[.031,.013,.095,.111],[.238,.267,.079,.184],[.429,.598,.014,.103],[.511,.796,-.097,0]]);
          sweep(ear,pearl,s,[[.065,.122,.203,.035],[.239,.311,.221,.075],[.417,.618,.12,0]]);
        }
      }
      const stride=[],chest=group(body,0,0,0);
      // Tapered trunk, segmented breastplate and paired articulated limbs.
      const trunk=group(chest);trunk.rotation.x=-pi/2;
      profile(trunk,skin,[[-.68,.02,.01,.01],[-.45,.03,.652,.524],[.04,0,.816,.63],[.57,0,.941,.648],[.92,-.09,.718,.521],[1.31,-.283,.43,.331],[1.51,-.39,.13,.12]]);
      const breast=mat(fire?0xffbb61:0xffdf97);
      for(let j=0;j<5;j++)ell(chest,breast,0,.824-j*.279,.456-.02*j,.688-.052*j,.29,.257);
      for(const s of [-1,1]){
        const thigh=group(body,s*.531,-.157,0),shin=group(thigh,0,-.54,.285);
        stride.push({thigh,shin});
        sweep(thigh,skin,s,[[0,.34,-.06,.282],[.086,.02,.087,.419],[.085,-.345,.236,.358],[.04,-.587,.287,.26]]);
        sweep(shin,skin,s,[[.05,.13,0,.248],[.084,-.21,-.162,.25],[.092,-.546,-.095,.209]]);
        ell(shin,armor,s*.087,-.176,-.058,.312,.259,.301);
        ell(shin,skin,s*.09,-.592,.115,.364,.212,.498);
        for(let j=-1;j<=1;j++)sweep(shin,bone,s,[[.102+j*.196,-.572,.328,.118],[.105+j*.228,-.614,.558,.092],[.114+j*.257,-.703,.78-.1*Math.abs(j),0]]);
        for(let j=0;j<3;j++)sweep(chest,glow,s,[[.59,.81-j*.236,.536,.038],[.762,.73-j*.231,.391,.043],[.893,.868-j*.241,.149,0]]);
      }
      head.position.y=fire?1.62:1.358;
      head.scale.multiplyScalar(fire?.865:.895);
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
          for(let n=-1;n<=1;n++)ell(l,bone,s*1.416,.047,n*.18-.108,.184,.129,.116)
        }
        fan.scale.setScalar(.71);
      }
      // Inset fin rays on the shell and warm scale edges on the forearms.
      for(const side of [-1,1]){
        if(fire){
          const arm=paws[side>0?1:0];
          sweep(arm,gold,side,[[.29,-.125,-.099,.025],[.526,-.158,.114,.042],[.597,-.24,.354,0]]);
        }else{
          const ear=ears[side>0?1:0];
          sweep(ear,glow,side,[[.08,.075,.205,.01],[.234,.299,.31,.034],[.436,.576,.164,0]]);
          for(let n=0;n<3;n++)sweep(carapace,edge,side,[[.39,.938,-.56+n*.52,.176],[.665,1.122,-.625+n*.52,.137],[.826,1.2,-.819+n*.52,0]])
        }
      }
      // Give both silhouettes an ink edge, two light bands and a coloured rim.
      for(const side of [-1,1]){
        if(fire){
          sweep(head,armor,side,[[.28,.53,.31,.17],[.43,.8,-.16,.15],[.65,1,-.63,.085],[.76,1.12,-1.04,0]]);
          sweep(head,glow,side,[[.32,.61,.3,.02],[.49,.85,-.14,.048],[.71,1,-.62,0]]);
          for(let n=0;n<3;n++)sweep(paws[side>0?1:0],bone,side,[[n*.14-.14,-.22,.2,.068],[n*.16-.16,-.28,.35,.045],[n*.16-.16,-.39,.43,0]]);
        }else{
          for(let j=-1;j<=1;j++){
            sweep(carapace,glow,side,[[0,1.265,j*.49+.26,.026],[.37,1.19,j*.49+.11,.047],[.74,.98,j*.49-.08,.025],[.93,.76,j*.49-.22,0]]);
            ell(carapace,armor,.37*side,1.115,j*.49+.11,.21,.12,.2)
          }
          sweep(ears[side>0?1:0],edge,side,[[.07,.1,.13,.11],[.32,.35,.1,.12],[.72,.49,-.32,0]])
        }
      }
      consolidate(body);
      const flex=fire?serpent(body):null;
      body.traverse(o=>{
        if(!o.material?.isMeshStandardMaterial)return;
        o.material.roughness=.72;
        o.material.onBeforeCompile=shader=>{
          const anchor='#include <opaque_fragment>';
          shader.fragmentShader=shader.fragmentShader.replace(anchor,`
            float edgeFacing=abs(dot(normal,normalize(vViewPosition)));
            float key=dot(normal,normalize(vec3(-.44,.77,.54)));
            float bands=.61+.30*smoothstep(-.12,-.06,key)+.22*smoothstep(.55,.63,key);
            vec3 painted=mix(outgoingLight,diffuseColor.rgb*bands+totalEmissiveRadiance,.53);
            painted+=vec3(.19,.17,.25)*(1.-smoothstep(.04,.40,edgeFacing))*smoothstep(-.3,.5,normal.y);
            outgoingLight=mix(vec3(.009,.006,.029),painted,smoothstep(.065,.195,edgeFacing));
            #include <opaque_fragment>
          `);
        };
      });
      const shade=obj(scene,new T.PlaneGeometry(5.8,5.2),new T.MeshBasicMaterial({map:contact,color:0x03031a,transparent:true,depthWrite:false,opacity:.85}));
      shade.rotation.x=-pi/2;
      let halo = ring(scene, 1.47, 0.06, glow, 0.055);
      const lamp = new T.PointLight(tones[i], 8, 5);
      g.add(lamp);
      lamp.position.set(0, 1.3, 1.6);
      return {spine:fire?restSpine.map(p=>p.clone()):null,stride,chosenAt:-2000,fan,ears,paws,eyes,sails, flex,age:10,duration:0,impact:10,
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
        m = Math.min(1, b.v.length() / 4),
        fl = b.flying ? 1 : 0;
      
      const u=Math.min(1,b.age/(b.duration||1)),k=b.move;
      const pull=Math.sin(pi*Math.min(1,u*5)),strike=Math.sin(pi*Math.max(0,(u-.2)/.8))**.74;
      const strength=k===5?1.45:k===6?1.13:k===0?.53:.87;
      const thrust=(strike-.65*pull)*strength;
      const twist=(k===1||k===2?Math.sin(u*tau):0);
      body.position.z=.35*thrust-b.hit*.9;
      body.rotation.y=.36*twist;
      body.position.y = 1.475-.125*pull+.095*strike + 0.06 * Math.sin(3 * t) + 0.09 * m * Math.sin(14 * t);
      b.roll=T.MathUtils.lerp(b.roll||0,b.hp<=0?(b.i?-1.21:1.46):0,1-Math.exp(-dt*6));body.rotation.z=b.roll;
      body.rotation.x = m * 0.12 - b.hit * 0.68;
      head.rotation.x = Math.sin(t * 2) * 0.055 + (b.attack > 0 ? -0.15 : 0);

      const blink=Math.max(0,1-Math.abs((t+1.65)%4.8-2.4)*9);
      b.eyes.forEach(eye=>eye.scale.y=b.hp<=0?.04:1-.955*blink);
      b.sails.forEach((s,j)=>s.rotation.z=(j?1:-1)*(-.194+(fl?.41:.06)*Math.sin(t*(fl?9:3)-1.1)));
      head.rotation.y=.109*Math.sin(1.7*t);
      wings.forEach(
        (w, j) => (w.rotation.z = (j ? 1 : -1) * ((fl?.04:.59)+ Math.sin(t * (fl ? 9 : 3)) * (fl ? 0.73 : 0.08))),
      );
      legs.forEach(
        (l, j) => (l.rotation.x = 0.68 * m * Math.sin(t * 11 + (j === 1 || j === 2 ? pi : 0)) - 0.74 * fl),
      );
      if (!b.i) {
        // A raised neck flows into a travelling S-curve along the ground.
        const path=b.spine;

        path.forEach((p, j) => {
          p.copy(restSpine[j]);
          p.x += Math.sin(t * (2.6 + 2 * m) - j * 0.2) * j * 0.013;
          p.y += fl * 0.38 * Math.sin(j * 0.28 - t * 4) + 0.05 * Math.cos(j * 0.23 - t * 3);
        });
        const spineFrame=new T.Matrix4();b.flex(path);tail.forEach((joint, j) => {
          joint.position.copy(path[j * 2]);
          joint.quaternion.setFromRotationMatrix(spineFrame.lookAt(path[j*2],path[j*2+2],joint.up));
        });
        head.rotation.y = 0.09 * Math.sin(t * 2);
        body.rotation.x = -b.hit * 0.46;
      } else {
        head.position.z = 1.23;
        legs.forEach((l, j) => {
          l.rotation.z =
            (j < 2 ? 1 : -1) * (0.39 + Math.sin(t * (4+4*m) + j * pi) * (0.075 + 0.25 * m));
        });
      }
      head.rotation.x+=.245*thrust-.12*pull;
      head.rotation.y-=.27*twist;
      head.position.z=b.i?head.position.z+.27*thrust:.76+.23*thrust;
      jaw.rotation.x=.024+.045*Math.sin(3*t)+.53*strike+.21*pull;
      body.rotation.x+=.135*thrust;
      wings.forEach((w,j)=>w.rotation.z+=(j?1:-1)*(.35*pull-.48*strike));
      legs.forEach((l,j)=>l.rotation.y=(j<2?-1:1)*((j%2?-.44:.71)+.66*thrust));
      if(b.fan)b.fan.rotation.set(.075*Math.sin(t*4)+thrust*.33,.23*Math.sin(t*3.3),0);
      const champion=round&&state.phase==='over'&&round.winner!==2&&actors[round.winner]===b;
      if(b.hp<=0&&b.i){head.position.z=.47;head.rotation.x=.61;body.rotation.x=.33}
      const preview=!round||champion;
      const selected=champion||preview&&pick===b.i;
      const hello=selected?Math.max(0,1-(performance.now()-b.chosenAt)/1120):0;
      const bounce=champion?.5+.5*Math.cos(t*4):Math.sin(pi*hello);
      const glance=preview?(b.i?1:-1)*(selected?.294:.18):0;
      head.rotation.y+=glance;
      head.rotation.z=preview?(b.i?1:-1)*(.048*Math.sin(2*t)+.17*bounce):0;
      head.rotation.x+=preview?-.052-.087*bounce:0;
      body.position.y+=.136*bounce;
      jaw.rotation.x+=bounce*(b.i?.28:.19);
      b.ears.forEach((ear,j)=>{
        const side=j?1:-1;
        ear.rotation.z=side*(.073*Math.sin(t*3+j*.54)+.31*bounce*Math.sin(hello*11)-.26*strike);
      });
      b.paws.forEach((paw,j)=>{
        paw.rotation.x=.087*Math.sin(t*3+j)+.46*fl-.345*strike-.35*bounce;
        paw.rotation.z=(j?1:-1)*(.155*Math.sin(t*2)+.49*bounce);
      });
      if(b.i&&bounce)legs[1].rotation.z-=.97*bounce*(.79+.21*Math.cos(hello*19));
      wings.forEach((wing,j)=>wing.rotation.z+=(j?1:-1)*bounce*.24);
      const swim=b.swim||false;
      b.stride.forEach(({thigh,shin},j)=>{
        const cycle=Math.sin(t*10+j*pi),step=m*cycle;
        thigh.rotation.x=fl||swim?.91:.59*step-(b.jump?.56:0);
        shin.rotation.x=fl?.48:Math.max(0,step)*.73;
        b.paws[j]&&(b.paws[j].rotation.x-=.48*step);
      });
      if(b.i)legs.forEach((l,j)=>{if(j%2){l.rotation.z=(j===1?1:-1)*(swim?.19+.42*Math.sin(t*9):.97-.38*thrust);l.rotation.y=(j===1?1:-1)*(.62+.41*m*Math.sin(t*10+j*1.57)+.47*strike);if(j===1)l.rotation.z-=1.3*bounce}});
      if(b.i){
        b.paddle=T.MathUtils.lerp(b.paddle??0,swim?1:0,1-Math.exp(-dt*13));
        const swimPhase=b.paddle,wave=Math.sin(t*(5+4*m));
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

      if(b.jet){jaw.rotation.x=b.i?.34:.56;body.position.z-=b.i?.18+.12*Math.sin(t*29):.06*Math.sin(t*17);head.rotation.x+=.05*Math.sin(t*17)}
      if(b.move===2&&b.age<b.duration){
        const slice=Math.sin(pi*b.age/b.duration);
        body.rotation.y+=(b.i?-1:1)*slice*.87;head.rotation.y-=(b.i?-1:1)*slice*.51;
        body.position.z+=.43*slice;body.rotation.z+=.23*slice
      }
      if(b.wind){body.position.y-=.29;head.rotation.x-=.26;body.rotation.x+=.21}
      if(b.i){b.ears.forEach((ear,j)=>ear.rotation.x=.22*Math.sin(t*4+j));if(b.swim)b.fan.rotation.y=.55*Math.sin(t*7)}
      else if(fl)body.rotation.z+=.08*Math.sin(t*7);
      if(b.evade){
        const lean=Math.sin(pi*b.evade/6);
        body.rotation.z+=(b.bank||1)*lean*(fl?1.18:swim?.91:.63);
        body.position.y-=.25*lean;head.rotation.z-=.19*lean
      }
      if(b.hit>0)head.rotation.x-=b.hit*.85;
      if(b.hp<28)body.position.y+=.105*Math.sin(t*6);
      if(round&&state.phase==='fight'&&actors[seatNo]===b){
        wings.forEach((wing,j)=>{wing.rotation.y=(j?1:-1)*(fl?.24:.66);wing.scale.x=fl?.93:.78})
      }else wings.forEach(w=>{w.rotation.y=0;w.scale.x=1});
      b.shade.position.set(pos.x, 0.04, pos.z);
      b.halo.position.set(pos.x, 0.055, pos.z);
      b.halo.visible = active;

      b.lamp.intensity = b.attack > 0 ? 30 : 6;
      b.skin.emissive.setScalar(b.hit * 3+.12*pull);
      b.hit = Math.max(0, b.hit - dt);
      b.attack = Math.max(0, b.attack - dt);
    }
    const effects = [],
      shots = [],
      sphere = new T.SphereGeometry(1, 8, 6),
      torus = new T.TorusGeometry(1, 0.025, 5, 56);
    function burst(p, m, n = 12, power = 4) {
      for (let i = 0; i < n && effects.length < 180; i++) {
        let o = obj(scene, rock, m);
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
          scene.remove(e.o);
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
    const fxBall=new T.SphereGeometry(1,8,5),drop=new T.OctahedronGeometry(1);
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
      let p=V(s.x,s.y,s.z).addScaledVector(dir,extra);
      const mouth=actor.jaw.localToWorld(V(0,.08,actor.i?.76:1.13));
      // A travelling front at ground level should not snap back to the jaw.
      if(s.k){
        p.y=.1;
        const swell=1.13+.07*Math.sin(8*time);
        stamp(breaker,flamePaint,p,1,swell,1.28,q);
        for(let j=-5;j<=5;j++){
          const y=(3.19-.028*j*j)*swell+.16*Math.sin(j+time*13);
          const crest=V(j*.6,y,.74-.029*j*j).applyQuaternion(q).add(p);
          stamp(fxBall,foam[Math.abs(j)%2],crest,.52,.42,.55,q);
          const u=(time*2.75+j+6)%1;
          crest.addScaledVector(dir,.53+u*1.12);crest.y+=.39*Math.sin(u*pi)-u*u*1.24;
          stamp(drop,c[0],crest,.17,.24,.36,q)
        }
        return
      }
      const distance=p.distanceTo(actor.pos);
      if(distance<4.5)p.lerp(mouth,Math.max(0,Math.min(1,(4.5-distance)/2.3)));
      const trail=Math.min(3.8,Math.max(.1,p.distanceTo(mouth))),back=p.clone().addScaledVector(dir,-trail);
      flare(p,actor.i,3.85);
      if(actor.i){
        // Pressure slug with a white nose and a series of breaking rings.
        stamp(fxBall,c[2],p,.62,.62,1.08,q);
        stamp(fxBall,c[0],p.clone().addScaledVector(dir,.47),.44,.44,.82,q);
        stamp(drop,c[1],p.clone().lerp(back,.5),.48,.48,.59*trail,q);
        for(let i=0;i<3;i++){
          const u=(time*2.3+i/3)%1,r=.84-.49*u;
          stamp(jetPulse,c[i%2],p.clone().lerp(back,u),r,r,r,q)
        }
      }else{
        const rot=new T.Quaternion().setFromUnitVectors(upAxis,dir.clone().negate());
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
      if(k===5&&!b.i){
        erupt(end,c,0,u,true);
        for(let j=0;j<8;j++){
          const a=j*tau/8,at=V(end.x,.16,end.z),v=V(Math.cos(a),0,Math.sin(a));
          stamp(drop,c[1],at.clone().addScaledVector(v,1.85),.24*r,.1,2*r,aim(v));
          stamp(drop,boulder,at.addScaledVector(v,u*4).add(V(0,r*(3+j%3),0)),.24*r,.47*r,.34*r).rotation.x=u*9
        }
      }
      if(k===2){
        const yaw=b.g.rotation.y,scale=b.g.scale.x;
        const at=b.pos.clone().add(V(2.62*Math.sin(yaw),2.42*scale,2.62*Math.cos(yaw)));
        // Lead edge reaches the opponent first, followed by tapered claw marks.
        const span=Math.sin(pi*Math.min(1,u**.71))**.62;
        flare(at,b.i,4.9*span);
        for(let j=0;j<3;j++){
          let arc=stamp(blade,c[2-j],at,(4.52-.31*j)*span,1.82,(4.2-.37*j)*span);
          arc.rotation.order='YXZ';arc.rotation.y=yaw+(u-.44)*(b.i?-2.45:2.19);arc.rotation.z=b.i?(u-.5)*1.81+.18*j:.23+.09*j;
          arc.position.y+=b.i?.17*j:(j-1)*.68;
          arc.rotation.y+=b.i?-.37*j:.17*j;
          const a=arc.rotation.y;
          stamp(b.i?fxBall:drop,c[1],at.clone().add(V(3.7*span*Math.cos(a),.37*j,-3.7*span*Math.sin(a))),.25*span,.25*span,.52*span)
        }
      }
      if(k<=1||k===6||k===5){
        const size=(k>=5?.71:k?.54:.39)*r;
        flare(mouth,b.i,size*6);
        stamp(fxBall,c[0],mouth,size,size,size);
        stamp(jetPulse,c[1],mouth,size*1.65,size*1.65,size,q);
      }
      if(k===5&&!b.i){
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
      if(round)terrain();if(round)for(const s of round.shots)missile(s,actors[s.i],playing?Math.min(.08,(performance.now()-latest)/1000)*(s.k?18.3:actors[s.i].i?35.4:30.6):0);
      for(let i=drawn;i<fxCache.length;i++)fxCache[i].visible=false;
    }
const falls=mat(0x4ebfe8,0x06385c),melt=mat(0xf04112,0xca2900);
for(const side of [-1,1]){
 const cliffFace=group(scene,side*17,-1,0);
 for(let n=-5;n<=5;n++){
   const h=2.4+2.2*Math.cos(n*.7);
   ell(cliffFace,basalt,side*(4+Math.cos(n)),h*.4,n*1.65,2,h,2,rock);
   if(Math.abs(n)<3)ell(cliffFace,side===1?falls:melt,side*2.07,h*.53,n*1.58,.57,h*.78,1.08,rock)
 }
 batch(cliffFace)
}
const poolMat=new T.MeshStandardMaterial({color:0x089cda,emissive:0x063965,transparent:true,opacity:.82,roughness:.16});
const lavaMat=mat(0xff6213,0xdd2700),floorDisk=new T.CylinderGeometry(1,1,.055,42),boulder=mat(0x374057);
const mistMat=new T.MeshBasicMaterial({color:0xe8faff,transparent:true,opacity:.24,depthWrite:false});
const lakeSurface=new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{clock:{value:0},basin},
 vertexShader:'varying vec2 coord;varying float wet;uniform vec3 basin;void main(){wet=basin.z>0.&&length(modelMatrix[3].xz-basin.xy)<.1?1.:0.;coord=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 coord;varying float wet;uniform float clock;
 void main(){
 float r=length(coord);vec2 p=coord*13.;
 float s=sin(p.x+clock*2.+sin(p.y*1.2))+cos(p.y-clock*1.8+sin(p.x*.9));
 float coast=smoothstep(.56,1.,r+.024*s);
 vec3 col=mix(vec3(.004,.068,.234),vec3(.02,.81,.83),coast);
 col+=vec3(.01,.21,.31)*smoothstep(1.25,1.99,s);
 col+=vec3(.64,.94,1.)*smoothstep(.945,.97,r+.027*s);
 gl_FragColor=vec4(col,1.-wet*(1.-coast)*(.76-.059*s));
 #include <colorspace_fragment>
 }`
});
const seabed=light(0x063257);
function terrain(){
 lakeSurface.uniforms.clock.value=chasm.uniforms.clock.value=time;

 for(const side of [-1,1]){
   if(Math.abs(camera.position.x-side*17)<9)continue;
   for(let j=0;j<8;j+=2){
     let phase=(time*(side>0?1.3:.4)+j*.27)%1;
     stamp(fxBall,side>0?ice:hot,V(side*18.52,4.42*(1-phase),Math.sin(j*8)*3),.086,.36,.09)
   }
 }
 for(const [x,z] of round.pillars||[])stamp(rock,boulder,V(x,.69,z),.91,1.35,1);
 for(const a of round.zones||[]){
  const p=V(a.x,.084,a.z),r=a.r*Math.min(1,a.life/9),wet=['water','vortex'].includes(a.type);
  if(a.type==='lake'){
    const local=actors[seatNo];
    if(state.phase!=='over'&&local.i&&local.swim&&Math.hypot(local.pos.x-p.x,local.pos.z-p.z)<r){
      basin.value.set(p.x,p.z,(r-.04)**2);
      stamp(floorDisk,seabed,V(a.x,-3.95,a.z),r+3,1,r+3)
    }
    stamp(floorDisk,lakeSurface,p,r,1,r);
    for(let j=0;j<3;j++)haloAt(V(p.x,.14,p.z),r*(.78+j*.056+.02*Math.sin(time*2+j)),ice);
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
  if(p.wind){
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
      stamp(blade,c[j%2],at,2.85-j*.42,1,1.77,rot)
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
  if(!p.jet||p.dive)continue;
  const opponent=round.players[1-i];
  const distance=Math.hypot(p.x-opponent.x,p.z-opponent.z),reach=p.jetRange??14;
  const d=Math.min(distance,reach)*(round.clash?.5:1);
  const start=b.jaw.localToWorld(V(0,.042,b.i?.78:1.137));
  const end=V(p.x+Math.sin(p.aim)*d,q.pos.y+1.64,p.z+Math.cos(p.aim)*d);
  if(opponent.dive)end.y=.19;
  if(reach<distance)end.y=T.MathUtils.lerp(p.y+2.4,end.y,reach/distance);
  if(distance>0&&d<Math.hypot(start.x-p.x,start.z-p.z))start.lerp(V(p.x,start.y,p.z),.76);
  const v=end.clone().sub(start),axis=aim(v),len=v.length();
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
   stamp(coil,c[1],start,.83,.77,len,axis).rotateZ(time*15);
   for(let j=0;j<8;j++){
    let u=(time*1.9+j/8)%1,r=.45+.95*u;
    let here=start.clone().lerp(end,u);
    stamp(flameGeometry,flamePaint,here,r,Math.min(len*(1-u),len*.38),r,rot).rotateY(j*2.4+time*11);
    stamp(drop,c[j%3],here.add(V(0,r*1.11,0)),.135,.15,r*.61,axis)
   }
  }
  const pulse=.73+.18*Math.sin(35*time);
  stamp(fxBall,c[0],end,pulse,pulse,pulse);
  flare(end,b.i,5.7)
 }
}

// Small software rasterizer for browsers without WebGL. Use the same scene,
// articulated geometry, depth and camera matrices. Skip GPU-only materials.
function softwareRenderer(canvas,context){
 let ratio=1,width=0,height=0,image,pixels,depth;
 const mvp=new T.Matrix4(),view=new T.Matrix4(),mv=new T.Matrix4(),normal=new T.Matrix3();
 let xy=new Float32Array(4096),rgb=new Int32Array(4096);
 function size(w,h){
  const s=Math.min(ratio,Math.sqrt(440000/(w*h)));
  width=canvas.width=Math.max(2,Math.floor(w*s));height=canvas.height=Math.max(2,Math.floor(h*s));
  image=context.createImageData(width,height);pixels=new Uint32Array(image.data.buffer);
  depth=new Float32Array(width*height);
 }
 function pack(r,g,b){
  return 0xff000000|(Math.min(255,r)|0)|((Math.min(255,g)|0)<<8)|((Math.min(255,b)|0)<<16)
 }
 function triangle(i,j,k){
  const az=xy[i+2],bz=xy[j+2],cz=xy[k+2];
  if(!az||!bz||!cz)return;
  const ax=xy[i],ay=xy[i+1],bx=xy[j],by=xy[j+1],cx=xy[k],cy=xy[k+1];
  const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),r=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
  if(l>r)return;
  const t=Math.max(0,Math.ceil(Math.min(ay,by,cy))),b=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
  if(t>b)return;
  const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(Math.abs(area)<.02)return;
  const ux=(cy-ay)/area,uy=(ax-cx)/area,vx=(ay-by)/area,vy=(bx-ax)/area;
  const dz1=bz-az,dz2=cz-az,c=rgb[i];
  for(let y=t;y<=b;y++){
   let u=(l-ax)*ux+(y-ay)*uy,v=(l-ax)*vx+(y-ay)*vy;
   for(let x=l,ix=y*width+l;x<=r;x++,ix++,u+=ux,v+=vx){
    if(u<-.0001||v<-.0001||u+v>1.0001)continue;
    const z=az+u*dz1+v*dz2;
    if(z>depth[ix]){depth[ix]=z;pixels[ix]=c}
   }
  }
 }
 function mesh(o){
  if(!o.isMesh||o===sky||o.material.map||o.material.userData.ground||o.material===mistMat)return;
  const geo=o.geometry,mat=o.material,arr=geo.attributes.position.array;
  const norm=geo.attributes.normal?.array,col=geo.attributes.color?.array;
  if(xy.length<arr.length){xy=new Float32Array(arr.length*2);rgb=new Int32Array(arr.length*2)}
  mvp.multiplyMatrices(view,o.matrixWorld);mv.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld);
  normal.getNormalMatrix(mv);
  const m=mvp.elements,n=normal.elements,c=mat.color;
  const lens=mat===lenses[0]||mat===lenses[1],water=mat===lakeSurface;
  if(water)return;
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
   if(lens){
    const pupil=x*x*3+y*y*1.45<.48;
    rgb[i]=x<-.13&&y>.24&&y<.52?0xffffffff:pupil?0xff200c08:pack(255*red,134,255*blue)
   }else rgb[i]=pack(255*light*Math.sqrt(red),255*light*Math.sqrt(green),255*light*Math.sqrt(blue))
  }
  const idx=geo.index?.array;
  if(idx){for(let j=0;j<idx.length;j+=3)triangle(3*idx[j],3*idx[j+1],3*idx[j+2])}
  else for(let j=0;j<arr.length;j+=9)triangle(j,j+3,j+6)
 }
 function render(){
  camera.updateMatrixWorld();scene.updateMatrixWorld();view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const skyMix=(1+camera.matrixWorld.elements[8])*.5;
  for(let y=0;y<height;y++){
   const f=Math.min(1,y*2/height+.16);
   pixels.fill(pack(41+f*(181-165*skyMix),32+f*(48+99*skyMix),68+f*(13+120*skyMix)),y*width,(y+1)*width)
  }
  depth.fill(0);
  // Floor layers draw first. Cut out the local lake by ray intersection
  // to show the swimmer below its surface, matching the WebGL depth rule.
  const lake=basin.value,pools=round?.zones?.filter(zone=>zone.type==="lake")||[];
  {
   const world=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
   for(let y=0;y<height;y++){
    const v=(1-2*y/height)/proj[5],dy=v*world[5]-world[9];
    if(dy>=0)continue;
    const k=-(camera.position.y+.014)/dy,dx=camera.position.x+k*(v*world[4]-world[8]),dz=camera.position.z+k*(v*world[6]-world[10]);
    for(let x=0;x<width;x++){
     const u=k*(2*x/width-1)/proj[0],px=dx+u*world[0],pz=dz+u*world[2];
     const d=px*px+pz*pz;
     if(d>110*110)continue;
     if(d>324){
       const tint=clampView(px*.045+.5,0,1),rim=Math.max(0,1-Math.abs(d-420)*.0035);
       pixels[y*width+x]=pack(44-31*tint+rim*76*(1-tint),21+13*tint+rim*(17+34*tint),34+22*tint+rim*68*tint);
       depth[y*width+x]=1/(k+4.5/-dy);continue
     }
     const inPool=(px-lake.x)**2+(pz-lake.y)**2<lake.z;
     if(!inPool&&pools.length){
       const water=px<0?pools[0]:pools[1];
       if(water){
        const edge=((px-water.x)**2+(pz-water.z)**2)/(water.r*water.r);
        if(edge<1){
          pixels[y*width+x]=edge>.91?0xffeace56:edge>.66?0xffb59515:0xff8e4411;
          depth[y*width+x]=1/(k-.11/-dy);continue
        }
       }
     }
     pixels[y*width+x]=inPool?0xff884411:(Math.floor(Math.sqrt(d)*.5)%2===0?0xff493439:0xff534046);
     depth[y*width+x]=1/(k+(inPool?5:0))
    }
   }
  }
  scene.traverseVisible(mesh);
  context.putImageData(image,0,0)
 }
 return {software:true,domElement:canvas,getPixelRatio:()=>ratio,setPixelRatio(r){ratio=r;if(width)size(innerWidth,innerHeight)},setSize:size,render}
}
