// Chuva em câmera ortográfica. As poças e os respingos usam coordenadas da pista.
function createRainEffects(scene, asphaltAt) {
  const group = new THREE.Group();
  scene.add(group);
  group.visible = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = x => Math.min(1, Math.max(0, x));
  const uniforms = {
    clock: {value: 0}, intensity: {value: 0}, flash: {value: 0},
    dark: {value: 0}, view: {value: new THREE.Vector4()}, pixels: {value: 1},
    noiseMap: {value: null}, bolt: {value: null}
  };
  const pools = [];
  let seed, wind, nextFlash, thunderAt, pan, active = false;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function draw(geometry, vertexShader, fragmentShader, order, Type = THREE.Mesh) {
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, transparent: true,
      depthWrite: false, depthTest: order < 10, side: THREE.DoubleSide
    });
    const mesh = new Type(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }

  // Ruído periódico para o teto de nuvens e o reflexo da água.
  const noise = new Uint8Array(256*256*4);
  seed = 491;
  for (let i=0; i<noise.length; i++) noise[i] = random()*256;
  const texture = new THREE.DataTexture(noise,256,256);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  uniforms.noiseMap.value = texture;
  const cloud = `
    uniform sampler2D noiseMap;
    uniform float clock, intensity, flash, dark;
    float clouds(vec2 p){
      vec2 q = p + vec2(-.32,.17)*clock;
      return dot(vec4(texture2D(noiseMap,q/256.).r,
                      texture2D(noiseMap,q/119.).g,
                      texture2D(noiseMap,q/55.).b,
                      texture2D(noiseMap,q/23.).a),vec4(.48,.29,.15,.08));
    }`;
  const water = draw(new THREE.BufferGeometry(), `
    varying vec2 local, world;
    void main(){
      local = uv;
      world = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`, cloud + `
    varying vec2 local, world;
    void main(){
      float d = length(local) + (clouds(world*.26 + vec2(.32,-.17)*clock)-.5)*.55;
      float edge = 1.-smoothstep(.78,1.,d);
      vec2 ripples = texture2D(noiseMap,(world*vec2(.53,2.3)+vec2(-.6,1.4)*clock)/256.).rg-.5;
      float reflection = clouds(world*.055 + vec2(.08,.22)*ripples);
      float shine = smoothstep(.34,.76,reflection + .11*ripples.y);
      vec3 sky = mix(vec3(.13,.19,.26),vec3(.68,.79,.86),shine);
      sky *= 1.-dark*.52;
      sky += flash*.6 + (.14+.26*ripples.x)*smoothstep(.74,.87,d);
      gl_FragColor = vec4(sky,edge*(.56+.19*intensity));
    }`, 0);

  function buildPools(at, length) {
    seed = 731;
    pools.length = 0;
    const positions = [], uv = [];
    for (let s=65; s<length; s+=74+random()*81) {
      const a = 12+random()*11, b = 5+random()*5;
      for (let attempt=0; attempt<5; attempt++) {
        const {x,z,angle} = at(s/length,(random()-.5)*(32-attempt*7));
        const fx = Math.sin(angle), fz = Math.cos(angle);
        const px = (u,v) => x+fx*a*u+fz*b*v;
        const pz = (u,v) => z+fz*a*u-fx*b*v;
        let valid = asphaltAt(x,z);
        for (let i=0; valid && i<16; i++) {
          const t = i*Math.PI/8;
          valid = asphaltAt(px(Math.cos(t),Math.sin(t)),pz(Math.cos(t),Math.sin(t)));
        }
        if (!valid) continue;
        pools.push({x,z,fx,fz,a,b});
        for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
          positions.push(px(u,v),.09,pz(u,v));
          uv.push(u,v);
        }
        break;
      }
    }
    water.geometry.dispose();
    water.geometry = new THREE.BufferGeometry();
    water.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    water.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  }

  // A borda tem menos água. A velocidade e o sulco dos pneus determinam a perda de contato.
  function depth(c) {
    if (!active || c.off || c.inPit) return 0;
    for (const p of pools) {
      const dx = c.x-p.x, dz = c.z-p.z;
      if (Math.abs(dx)>26 || Math.abs(dz)>26) continue;
      const u = (dx*p.fx+dz*p.fz)/p.a, v = (dx*p.fz-dz*p.fx)/p.b;
      const d = u*u+v*v;
      if (d<1) return clamp((1-d)*1.55)*(.6+.4*uniforms.intensity.value);
    }
    return 0;
  }
  function slip(c,unit) {
    const speed = Math.abs(c.v)/unit;
    return depth(c)*clamp((speed-10)/36)*(c.tyres?.type==='wet' ? .32 : .57);
  }

  // Um único lote para riscos de chuva, anéis de impacto e névoa dos pneus.
  const drops = Array.from({length:1250},()=>({x:random(),z:random(),age:random(),rate:1.3+random()*1.3}));
  const spray = Array.from({length:800},()=>({life:0}));
  let cursor = 0;
  const geometry = new THREE.BufferGeometry();
  const xyz = new THREE.BufferAttribute(new Float32Array((drops.length+spray.length)*3),3);
  const shape = new THREE.BufferAttribute(new Float32Array(xyz.array.length),3);
  geometry.setAttribute('position',xyz);
  geometry.setAttribute('shape',shape);
  const particles = draw(geometry,`
    attribute vec3 shape;
    uniform float pixels;
    varying vec3 info;
    void main(){
      info = shape;
      gl_PointSize = min(96.,max(2.,shape.x*pixels));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,`
    varying vec3 info;
    void main(){
      vec2 p = gl_PointCoord*2.-1.;
      float r = length(p), alpha;
      if(info.y < .5){
        float side = abs(p.x+.43*p.y);
        alpha = (1.-smoothstep(.015,.115,side))*(.59+.41*p.y);
      }else if(info.y < 1.5){
        alpha = 1.-smoothstep(.025,.18,abs(r-.80));
      }else{
        alpha = pow(max(0.,1.-r*r),2.);
      }
      gl_FragColor = vec4(.79,.9,1.,alpha*info.z);
    }`,94,THREE.Points);

  function updateParticles(dt,camera,cars,unit) {
    const {x,z} = camera.position, w = camera.right*2, h = camera.top*2;
    const rain = uniforms.intensity.value;
    let n = 0;
    const count = Math.floor((530+720*rain)*(reduced.matches ? .28 : 1));
    for (let i=0; i<count; i++) {
      const d = drops[i];
      d.age += dt*d.rate;
      if (d.age>=1) { d.age%=1; d.x=random(); d.z=random(); }
      // Repetição ao redor da câmera mantém o impacto fixo durante o deslocamento.
      const tx = w*(d.x+Math.round(x/w-d.x)), tz = h*(d.z+Math.round(z/h-d.z));
      if (d.age<.68) {
        const drift = (.68-d.age)*wind;
        xyz.setXYZ(n,tx+.43*drift,10,tz-drift);
        shape.setXYZ(n++,2+d.rate*1.55,0,.26+.09*d.rate);
      } else if (asphaltAt(tx,tz)) {
        const t = (d.age-.68)/.32;
        xyz.setXYZ(n,tx,.2,tz);
        shape.setXYZ(n++,.65+3.15*t,1,.72*(1-t));
      }
    }
    for (const c of cars) {
      if (c.inPit || c.off || c.retired || Math.abs(c.x-x)>w/2+45 || Math.abs(c.z-z)>h/2+45) continue;
      const speed = clamp((c.v/unit-4)/45);
      if (!speed) continue;
      const splash = depth(c), fx = Math.sin(c.angle), fz = Math.cos(c.angle);
      const amount = Math.floor(dt*speed*(96+160*splash)+random());
      for (let i=0; i<amount; i++) {
        const p = spray[cursor++%spray.length], side = random()<.5 ? -1 : 1;
        const back = 10+random()*6, spread = side*(4+random()*3);
        p.x = c.x-fx*back+fz*spread;
        p.z = c.z-fz*back-fx*spread;
        p.vx = fz*spread*4-fx*14;
        p.vz = -fx*spread*4-fz*14;
        p.life = .34;
        p.alpha = speed*(.18+.17*splash);
      }
    }
    for (const p of spray) {
      if (p.life<=0) continue;
      p.life = Math.max(0,p.life-dt);
      p.x += dt*p.vx; p.z += dt*p.vz;
      xyz.setXYZ(n,p.x,1,p.z);
      shape.setXYZ(n++,4+(.34-p.life)*40,2,p.alpha*p.life/.34);
    }
    geometry.setDrawRange(0,n);
    xyz.needsUpdate = shape.needsUpdate = true;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 768;
  const ctx = canvas.getContext('2d');
  uniforms.bolt.value = new THREE.CanvasTexture(canvas);
  function lightning() {
    ctx.clearRect(0,0,1024,768);
    ctx.strokeStyle = '#effaff';
    ctx.shadowColor = '#96cfff';
    function branch(x,y,dx,steps,thickness) {
      ctx.beginPath();
      ctx.moveTo(x,y);
      const forks = [];
      for (let i=0; i<steps; i++) {
        x += dx+(random()-.5)*32;
        y += 3+random()*12;
        ctx.lineTo(x,y);
        if (thickness>1 && random()<.14) forks.push([x,y]);
      }
      ctx.shadowBlur = 10*thickness;
      ctx.lineWidth = thickness;
      ctx.stroke();
      for (const [xx,yy] of forks) branch(xx,yy,dx+(random()-.5)*22,6+random()*12,.8);
    }
    pan = random()<.5 ? -.62 : .62;
    branch(512+pan*560,-5,-pan*6,30+random()*23,2);
    uniforms.bolt.value.needsUpdate = true;
  }
  draw(new THREE.PlaneGeometry(2,2),`
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,cloud+`
    uniform vec4 view;
    uniform sampler2D bolt;
    varying vec2 vUv;
    void main(){
      vec2 offset = (vUv-.5)*vec2(1.,-1.);
      vec2 coord = (view.xy*.36+offset*view.zw)*.027;
      float f = clouds(coord);
      f = smoothstep(.22,.78,clouds(coord+vec2(f,-f)*2.7));
      float edge = smoothstep(.18,.65,length(offset));
      float mist = (.12+f)*(.085+edge*.35);
      vec3 color = mix(vec3(.055,.10,.18),vec3(.64,.72,.81),f)*(1.-.44*dark);
      float arc = texture2D(bolt,vUv).a*flash;
      float glow = flash*(.19+.29*f)+arc;
      gl_FragColor = vec4(mix(color,vec3(.83,.92,1.),glow/(mist+glow+.001)),min(.97,mist+glow));
    }`,96);

  function reset() {
    active = group.visible = false;
    uniforms.clock.value = uniforms.flash.value = 0;
    nextFlash = 6+random()*3;
    thunderAt = Infinity;
    for (const p of spray) p.life = 0;
  }
  function configure(weather,forecast,at,length) {
    reset();
    if (weather!=='rain') return;
    active = group.visible = true;
    uniforms.intensity.value = clamp(forecast.rainfall/14);
    wind = forecast.wind*1.65;
    buildPools(at,length);
  }
  function update(dt,camera,cars,unit,pixelHeight,night,overview) {
    if (!active) return;
    const time = uniforms.clock.value += dt;
    uniforms.dark.value = night;
    uniforms.view.value.set(camera.position.x,camera.position.z,camera.right*2,camera.top*2);
    uniforms.pixels.value = pixelHeight/(camera.top*2);
    particles.visible = !overview;
    if (!overview) updateParticles(dt,camera,cars,unit);
    uniforms.flash.value *= Math.exp(-dt*7);
    if (time>=nextFlash) {
      lightning();
      uniforms.flash.value = reduced.matches ? 0 : 1;
      nextFlash = time+10+random()*15;
      thunderAt = time+.65+random()*2.4;
    }
    const thunder = time>=thunderAt;
    if (thunder) thunderAt = Infinity;
    return {rain:uniforms.intensity.value,water:depth(cars[0]),thunder,pan,time,flash:uniforms.flash.value};
  }
  return {configure,update,reset,slip,depth,pools};
}
