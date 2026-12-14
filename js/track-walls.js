'use strict';

// The wide magenta strokes are the two course boundaries and the pit separator.
// Narrow construction marks (including the pairs above each stall) are not solid.
function readWallPaths(svg,project,slots){
 const walls=[];
 for(const path of svg.querySelectorAll('path')){
  if(path.style.stroke!=='rgb(255, 0, 255)'&&!/stroke:#ff00ff;/i.test(path.getAttribute('style')))continue;
  const width=parseFloat(path.style.strokeWidth);
  if(width>=60){
   const length=path.getTotalLength(),count=Math.ceil(length/35);
   const points=[];
   for(let i=0;i<=count;i++){
    const p=path.getPointAtLength(length*i/count);
    points.push(project(path,p.x,p.y));
   }
   const closed=/z\s*$/i.test(path.getAttribute('d'));
   walls.push({id:path.id,points,closed,width});
   // Hide the guide under the mesh even when the map texture uses mipmaps.
   path.style.stroke='#cccccc';
  }
 }
 const outer=walls.find(w=>w.id==='path526');
 if(!outer||walls.length!==3)throw Error('Contornos do Proton Park v4 não encontrados');
 // Close the only open stretch of the perimeter behind the garages, clear of both ramps.
 const back=Math.min(...slots.map(s=>s.backY))-3;
 const end=outer.points.at(-1);
 outer.points.push({x:end.x,y:back},{x:slots[0].x-slots[0].width,y:back},outer.points[0]);
 outer.closed=true;
 return walls;
}

function createTrackWalls(THREE,scene,paths,toWorld,lights,halfLength,halfWidth,onHit){
 const segments=[],cells=new Map(),cellSize=40;
 const height=7.5,reach=Math.hypot(halfWidth,halfLength);
 const key=(x,z)=>x*4096+z;
 const surface=[],shade=[],indices=[],shadowIndices=[];
 function register(a,b,r){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  const s={x:a.x,z:a.z,tx:dx/len,tz:dz/len,len,r};
  segments.push(s);
  // Expand cells by the car's half diagonal, so only one bucket is needed per car.
  const pad=reach+r+.1;
  for(let x=Math.floor((Math.min(a.x,b.x)-pad)/cellSize);x<=Math.floor((Math.max(a.x,b.x)+pad)/cellSize);x++)
   for(let z=Math.floor((Math.min(a.z,b.z)-pad)/cellSize);z<=Math.floor((Math.max(a.z,b.z)+pad)/cellSize);z++){
    const id=key(x,z);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push(s);
   }
  return s;
 }
 function simplify(points){
  // Retain sharp bends, limit chord error to a fraction of a screen pixel.
  const result=[points[0]];
  function span(i,j){
   const a=points[i],b=points[j],dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
   let max=.10**2,split=-1;
   for(let k=i+1;k<j;k++){
    const x=points[k].x-a.x,z=points[k].z-a.z;
    const t=len2?Math.max(0,Math.min(1,(x*dx+z*dz)/len2)):0;
    const d=(x-t*dx)**2+(z-t*dz)**2;
    if(d>max){max=d;split=k}
   }
   if(split>=0){span(i,split);span(split,j);return}
   const n=Math.ceil(Math.sqrt(len2)/14);
   for(let k=1;k<=n;k++)result.push({x:a.x+dx*k/n,z:a.z+dz*k/n});
  }
  span(0,points.length-1);
  return result;
 }
 function lampAt(p){
  let x=0,z=0,power=0;
  for(const item of lights){
   const light=item.source.position,dx=light.x-p.x,dz=light.z-p.z,d=Math.hypot(dx,dz);
   const weight=Math.max(0,1-d/320)**3;
   x+=dx*weight/(d||1);z+=dz*weight/(d||1);power+=weight;
  }
  const norm=Math.max(.035,Math.hypot(x,z));
  return [x/norm,z/norm,Math.min(1,power*2)];
 }
 function join(out,start,n){
  for(let j=start;j<start+n-1;j++)out.push(j,j+n,j+1,j+1,j+n,j+n+1);
 }
 for(const wall of paths){
  const points=simplify(wall.points.map(toWorld));
  const r=wall.radius,edges=[];
  for(let i=1;i<points.length;i++)edges.push(register(points[i-1],points[i],r));
  let distance=0;
  for(let i=0;i<points.length;i++){
   const p=points[i],prev=edges[i-1]||(wall.closed?edges.at(-1):edges[0]),next=edges[i]||(wall.closed?edges[0]:edges.at(-1));
   const m=Math.max(.5,1+prev.tx*next.tx+prev.tz*next.tz);
   const nx=-(prev.tz+next.tz)/m,nz=(prev.tx+next.tx)/m;
   const lamp=lampAt(p),start=surface.length/9,base=shade.length/9;
   if(i)distance+=prev.len;
   // Six profile vertices form the vertical faces, sloping shoulders and concrete cap.
   for(const [side,y,slope] of [[-1,0,-1],[-1,height-1,-.84],[-.68,height,0],[.68,height,0],[1,height-1,.84],[1,0,1]]){
    surface.push(p.x+nx*side*r,y,p.z+nz*side*r,nx*slope,nz*slope,distance,...lamp);
   }
   for(const side of [-2,-1,1,2])shade.push(p.x,.16,p.z,nx,nz,side*r,...lamp);
   if(i){join(indices,start-6,6);join(shadowIndices,base-4,4)}
   if(!wall.closed&&(i===0||i===edges.length))indices.push(start,start+1,start+2,start,start+2,start+3,start,start+3,start+4,start,start+4,start+5);
  }
 }
 const uniforms={sun:{value:new THREE.Vector2()},tint:{value:new THREE.Color()},night:{value:0},shadowLength:{value:0},opacity:{value:0},direct:{value:0}};
 function mesh(data,faces,shadow){
  const geometry=new THREE.BufferGeometry(),buffer=new THREE.InterleavedBuffer(new Float32Array(data),9);
  for(const [name,offset] of [['position',0],['profile',3],['lamp',6]])geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(buffer,3,offset));
  geometry.setIndex(faces);
  const material=new THREE.ShaderMaterial({
   uniforms,side:THREE.DoubleSide,transparent:shadow,depthWrite:!shadow,
   defines:shadow?{CAST_STRIP:1}:{},
   vertexShader:`
    attribute vec3 profile, lamp;
    uniform vec2 sun;
    uniform float night, shadowLength, direct;
    varying vec3 detail;
    void main(){
     vec3 p=position;
     vec2 lightDir=mix(sun,lamp.xy,night);
     #ifdef CAST_STRIP
      float side=sign(profile.z);
      float feather=step(4.0,abs(profile.z));
      float extension=max(0.0,-side*dot(lightDir,normalize(profile.xy)))*shadowLength;
      p.xz+=profile.xy*side*(abs(profile.z)/(1.0+feather)+extension+feather*1.8);
      detail=vec3(1.0-feather,lamp.z,0.);
     #else
      float edge=length(profile.xy);
      float lighting=1.-.33*edge+direct*dot(profile.xy,lightDir);
      detail=vec3(lighting,profile.z,lamp.z);
     #endif
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    uniform vec3 tint;
    uniform float opacity,night;
    varying vec3 detail;
    void main(){
     #ifdef CAST_STRIP
      gl_FragColor=vec4(.012,.014,.02,opacity*detail.x*(1.+night*detail.y*.6));
     #else
      float seam=1.-smoothstep(.04,.32,abs(fract(detail.y/16.+.5)-.5)*16.);
      // sRGB #cccccc in linear space.
      vec3 concrete=vec3(.603827)*tint*(detail.x-.17*seam);
      gl_FragColor=vec4(concrete+vec3(.32,.36,.42)*night*detail.z,1.);
     #endif
     #include <encodings_fragment>
    }`
  });
  const object=new THREE.Mesh(geometry,material);
  object.name=shadow?'Sombra dos muros':'Muros do Proton Park';
  object.renderOrder=shadow?1:2;scene.add(object);
  return object;
 }
 const wallMesh=mesh(surface,indices,false),shadowMesh=mesh(shade,shadowIndices,true);
 function lighting(direction,tint,dusk,night,rain){
  uniforms.sun.value.copy(direction);
  uniforms.tint.value.copy(tint);
  uniforms.night.value=night;
  uniforms.shadowLength.value=height*(.85+dusk*.95);
  uniforms.opacity.value=(rain?.19:.4)*(1-night*.55);
  uniforms.direct.value=rain?.18:.4;
 }
 // Test the oriented body against the wall normal and both body axes.
 function contact(c){
  const nearby=cells.get(key(Math.floor(c.x/cellSize),Math.floor(c.z/cellSize)));
  if(!nearby)return null;
  const fx=Math.sin(c.angle),fz=Math.cos(c.angle);
  let best=null;
  for(const s of nearby){
   const x=c.x-s.x,z=c.z-s.z,along=x*s.tx+z*s.tz;
   if(along < -reach-s.r||along>s.len+reach+s.r)continue;
   const normal=z*s.tx-x*s.tz;
   const nf=fx*s.tz-fz*s.tx,tf=fx*s.tx+fz*s.tz;
   let depth=s.r+halfLength*Math.abs(nf)+halfWidth*Math.abs(tf)-Math.abs(normal);
   if(depth<=0)continue;
   let nx=-s.tz*Math.sign(normal||1),nz=s.tx*Math.sign(normal||1);
   const dx=x-s.tx*s.len*.5,dz=z-s.tz*s.len*.5;
   const f=dx*fx+dz*fz,w=dx*fz-dz*fx;
   const df=halfLength+s.r+Math.abs(tf)*s.len*.5-Math.abs(f);
   const dw=halfWidth+s.r+Math.abs(nf)*s.len*.5-Math.abs(w);
   if(df<=0||dw<=0)continue;
   if(df<depth){depth=df;nx=fx*Math.sign(f);nz=fz*Math.sign(f)}
   if(dw<depth){depth=dw;nx=fz*Math.sign(w);nz=-fx*Math.sign(w)}
   if(!best||depth>best.depth)best={depth,nx,nz};
  }
  return best;
 }
 function resolve(c){
  let touched=false;
  for(let i=0;i<8;i++){
   const hit=contact(c);
   if(!hit)break;
   const {nx,nz,depth}=hit;
   c.x+=nx*(depth+.015);c.z+=nz*(depth+.015);
   const speed=-(c.vx*nx+c.vz*nz);
   if(speed>0){
    if(!touched)onHit(c,speed,-nx,-nz);
    const rebound=speed>8 ? .12 : 0,friction=Math.min(.24,.22*speed/Math.max(1,Math.hypot(c.vx,c.vz)));
    c.vx=(c.vx+nx*speed)*(1-friction)+nx*speed*rebound;
    c.vz=(c.vz+nz*speed)*(1-friction)+nz*speed*rebound;
    c.v=c.vx*Math.sin(c.angle)+c.vz*Math.cos(c.angle);
    if(c.index!==0)c.v=Math.max(0,c.v);
   }
   touched=true;
  }
  return touched;
 }
 function move(c,dx,dz){
  // Subdivide fast motion and large corrections from multi-car contacts.
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/halfWidth));
  for(let i=0;i<steps;i++){
   c.x+=dx/steps;c.z+=dz/steps;
   if(resolve(c))break;
  }
 }
 function dispose(){
  for(const obj of [wallMesh,shadowMesh]){
   scene.remove(obj);obj.geometry.dispose();obj.material.dispose();
  }
 }
 return {lighting,move,resolve,contact,dispose,wallMesh,shadowMesh,segments};
}
