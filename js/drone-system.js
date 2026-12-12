(function(root){
'use strict';
const wrap=t=>(t%1+1)%1,angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function createRaceDrones(api){
 const drones=[{id:'white'},{id:'black'}],N=1600;
 function segmentFor(id,points){
  const zs=points.map(p=>p.z),middle=(Math.min(...zs)+Math.max(...zs))/2,top=id==='white';
  const eligible=points.map(p=>Math.abs(Math.cos(p.angle))<.12&&(top?Math.sin(p.angle)>.9&&p.z<middle:Math.sin(p.angle)<-.9&&p.z>middle));
  let first=eligible.findIndex((v,i)=>v!==eligible[(i+N-1)%N]);if(first<0)return null;
  const runs=[];let run=[];for(let j=0;j<N;j++){const i=(first+j)%N;if(eligible[i])run.push(i);else if(run.length){runs.push(run);run=[]}}if(run.length)runs.push(run);runs.sort((a,b)=>b.length-a.length);if(!runs.length)return null;
  const straight=runs[0],index=straight[0];let corner=index,foundBend=false,quiet=0;
  // Walk back through the preceding bend until the incoming straight is reached.
  for(let j=1;j<N*.12;j++){const i=(index-j+N)%N,turn=Math.abs(angleDelta(points[(i+2)%N].angle,points[(i-2+N)%N].angle))/4;if(turn>.0015){foundBend=true;quiet=0;corner=i}else if(foundBend){quiet++;if(quiet>=8)break}else if(j>12)break}
  const startT=corner/N,endT=((straight.at(-1)+1)%N)/N,span=wrap(endT-startT);
  return {startT,endT,straightStartT:index/N,span};
 }
 function reset(){
  const enabled=api.enabled(),points=enabled?Array.from({length:N},(_,i)=>api.at(i/N)):[];
  for(const drone of drones){const segment=enabled?segmentFor(drone.id,points):null,home=segment?api.at(segment.startT,18*api.carScale()):{x:0,z:0,angle:0};Object.assign(drone,{segment,home:{x:home.x,z:home.z},x:home.x,z:home.z,vx:0,vz:0,angle:home.angle,state:'waiting',lastPass:null,clock:0})}
 }
 function update(dt){
  if(!api.enabled()||!api.running()||dt<=0)return;const p=api.player(),unit=api.worldPerMeter();
  for(const drone of drones){if(!drone.segment)continue;drone.clock+=dt;const segment=drone.segment,inside=wrap(p.t-segment.startT)<=segment.span,pass=Math.floor(p.progress-segment.startT+1e-6),route=api.at(p.t),forward=p.vx*Math.sin(route.angle)+p.vz*Math.cos(route.angle),available=!p.inPit&&!p.retired;
   // A new pass can interrupt the return flight, even before home is reached.
   if(drone.state!=='following'&&inside&&available&&forward>.05&&drone.lastPass!==pass){drone.state='following';drone.lastPass=pass}
   if(drone.state==='following'&&(!inside||!available))drone.state='returning';
   let tx=drone.home.x,tz=drone.home.z;
   if(drone.state==='following'){const lane=api.at(p.t,18*api.carScale());tx=p.x+lane.x-route.x+Math.sin(p.angle)*7*api.carScale();tz=p.z+lane.z-route.z+Math.cos(p.angle)*7*api.carScale()}
   if(drone.state!=='waiting'){const dx=tx-drone.x,dz=tz-drone.z,distance=Math.hypot(dx,dz),following=drone.state==='following',maxSpeed=following?Math.max(110*unit,Math.hypot(p.vx,p.vz)*1.6):85*unit,factor=1-Math.exp(-(following?12:6)*dt);
    // Match the car velocity while correcting position, so speed does not create a permanent trailing gap.
    let desiredX=following?p.vx+(dx-p.vx*dt)*8:dx*4,desiredZ=following?p.vz+(dz-p.vz*dt)*8:dz*4;
    const desiredSpeed=Math.hypot(desiredX,desiredZ);
    if(desiredSpeed>maxSpeed){desiredX*=maxSpeed/desiredSpeed;desiredZ*=maxSpeed/desiredSpeed}
    drone.vx+=(desiredX-drone.vx)*factor;drone.vz+=(desiredZ-drone.vz)*factor;drone.x+=drone.vx*dt;drone.z+=drone.vz*dt;
    const heading=drone.state==='following'?p.angle:Math.atan2(drone.vx,drone.vz);if(Math.hypot(drone.vx,drone.vz)>.1)drone.angle+=angleDelta(heading,drone.angle)*(1-Math.exp(-5*dt));
    if(drone.state==='returning'&&distance<unit*.3&&Math.hypot(drone.vx,drone.vz)<unit){drone.state='waiting';drone.x=drone.home.x;drone.z=drone.home.z;drone.vx=drone.vz=0}
   }
  }
 }
 reset();return {drones,reset,update};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createRaceDrones;else root.createRaceDrones=createRaceDrones;
})(globalThis);
