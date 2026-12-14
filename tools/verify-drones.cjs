const assert=require('node:assert/strict'),THREE=require('../js/three.min.js'),create=require('../js/drone-system.js'),data=require('../assets/pista/proton-park-route.json');
const scale=1.92,curve=new THREE.CatmullRomCurve3(data.points.map(([x,z])=>new THREE.Vector3((x-836)*scale,0,(z-470.5)*scale)),true,'centripetal');curve.arcLengthDivisions=4000;const length=curve.getLength(),unit=length/4309,wrap=t=>(t%1+1)%1;let enabled=true,running=true;const p={t:0,progress:0,x:0,z:0,angle:0,vx:0,vz:0,inPit:false,retired:false};const at=(t,lane=0)=>{const u=wrap(t+.91),q=curve.getPointAt(u),v=curve.getTangentAt(u);return {x:q.x-v.z*lane,z:q.z+v.x*lane,angle:Math.atan2(v.x,v.z)}};
const system=create({enabled:()=>enabled,running:()=>running,player:()=>p,at,worldPerMeter:()=>unit,carScale:()=>1.10592});const place=progress=>{const q=at(progress);Object.assign(p,q,{progress,t:wrap(progress),vx:Math.sin(q.angle)*40*unit,vz:Math.cos(q.angle)*40*unit})};
for(const drone of system.drones){const segment=drone.segment;assert.ok(segment&&segment.span>.02&&segment.span<.5,'Straight and preceding bend detected');if(drone.id==='white'){assert.ok(drone.home.x<0&&drone.home.z<0,'White drone at upper left bend');assert.ok(at(segment.endT).x>0)}else{assert.ok(drone.home.x>0&&drone.home.z>0,'Black drone at lower right bend');assert.ok(at(segment.endT).x<0)}
 place(segment.startT+.002);const x=drone.x,z=drone.z;system.update(1/120);assert.equal(drone.state,'following');assert.ok(Math.hypot(drone.x-x,drone.z-z)<3,'No teleport when follow starts');for(let i=0;i<1200;i++)system.update(1/120);const previous={x:drone.x,z:drone.z,clock:drone.clock};running=false;system.update(1);assert.deepEqual({x:drone.x,z:drone.z,clock:drone.clock},previous,'Pause freezes flight');running=true;
 place(segment.startT+segment.span+.005);system.update(1/120);assert.equal(drone.state,'returning');for(let i=0;i<20000&&drone.state==='returning';i++)system.update(1/120);assert.equal(drone.state,'waiting');assert.equal(drone.x,drone.home.x);assert.equal(drone.z,drone.home.z);
 place(segment.startT+.002);system.update(1/120);assert.equal(drone.state,'waiting','No repeated follow in the same pass');place(segment.startT+1.002);system.update(1/120);assert.equal(drone.state,'following','Follow on next lap');p.inPit=true;system.update(1/120);assert.equal(drone.state,'returning');p.inPit=false;system.reset();
}

for(const dt of [1/120,1/30,.1])for(const speed of [40,95,170]){
 system.reset();
 const white=system.drones[0],segment=white.segment;
 let progress=segment.startT,largestGap=0,samples=0;
 for(let i=0;i<20000&&progress<segment.startT+segment.span-speed*unit/length*dt;i++){
  progress+=speed*unit/length*dt;place(progress);
  p.vx=Math.sin(p.angle)*speed*unit;p.vz=Math.cos(p.angle)*speed*unit;
  system.update(dt);
  assert.equal(white.state,'following','White drone follows throughout a moving pass');
  if(wrap(p.t-segment.straightStartT)<wrap(segment.endT-segment.straightStartT)*.75&&wrap(p.t-segment.straightStartT)>.015){
   const lane=at(p.t,18*1.10592),route=at(p.t);
   const tx=p.x+lane.x-route.x+Math.sin(p.angle)*7*1.10592;
   const tz=p.z+lane.z-route.z+Math.cos(p.angle)*7*1.10592;
   largestGap=Math.max(largestGap,Math.hypot(white.x-tx,white.z-tz)/unit);samples++;
  }
 }
 assert.ok(samples>0,'Moving straight sampled');
 assert.ok(largestGap<10,'Tracking error below 10 m at '+speed+' m/s, dt '+dt+': '+largestGap);
 place(segment.startT+segment.span+.005);system.update(dt);
 assert.equal(white.state,'returning');
 place(segment.startT+1.002);system.update(dt);
 assert.equal(white.state,'following','Next lap interrupts return flight');
}
system.reset();
console.log('Drones: moving white drone tracks at 40/95/170 m/s, 10/30/120 updates per second, and reacquires during return OK.');

enabled=false;system.reset();assert.ok(system.drones.every(d=>!d.segment&&d.state==='waiting'));enabled=true;system.reset();assert.ok(system.drones.every(d=>d.segment&&d.lastPass===null));
console.log('Drones: curve/straight geometry, smooth follow, return home, repeat next lap, pause, pit entry and track reset OK.');
