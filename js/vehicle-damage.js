(function(root){
'use strict';
const WHEELS={frontLeft:{end:1,side:1,label:'DE'},frontRight:{end:1,side:-1,label:'DD'},rearLeft:{end:-1,side:1,label:'TE'},rearRight:{end:-1,side:-1,label:'TD'}};
const BODY_REGIONS=['front','rear','left','right',...Object.keys(WHEELS)];
function createVehicleDamageSystem(api){
 const contacts=new Map(),settings={minimumKmh:90,brakedMinimumKmh:120,mediumKmh:140,brakedMediumKmh:180,highKmh:190,brakedHighKmh:220,separationSeconds:.25,pullRate:.06};
 const competition=c=>c.category==='carros';
 const healthy=()=>({engineHits:0,engineBroken:false,engineFailureKmh:0,lights:{frontLeft:true,frontRight:true,rearLeft:true,rearRight:true},tyres:{frontLeft:0,frontRight:0,rearLeft:0,rearRight:0},body:Object.fromEntries(BODY_REGIONS.map(key=>[key,0])),bodyRevision:0,lastImpact:null});
 function reset(){contacts.clear();for(const c of api.cars){if(!competition(c))continue;c.damage=healthy();c.retired=false;c.damageSmokeCarry=0;c.damageFireCarry=0;c.damageSparkCarry={}}}
 function impactPart(c,other,nx,nz){
  const fx=Math.sin(c.angle),fz=Math.cos(c.angle),dx=other.x-c.x,dz=other.z-c.z,forward=dx*fx+dz*fz,lateral=dx*fz-dz*fx,nf=nx*fx+nz*fz,nr=nx*fz-nz*fx;
  const front=Math.abs(nf)>=Math.abs(nr)?nf>=0:forward>=0;
  // The source cars face +Z: positive texture X is the driver's left side.
  const left=Math.abs(lateral)>.1*api.scale()?lateral>0:nr>=0;
  return (front?'front':'rear')+(left?'Left':'Right');
 }
 function impactBodyRegions(c,other,nx,nz){
  const fx=Math.sin(c.angle),fz=Math.cos(c.angle),dx=other.x-c.x,dz=other.z-c.z,forward=dx*fx+dz*fz,lateral=dx*fz-dz*fx,nf=nx*fx+nz*fz,nr=nx*fz-nz*fx;
  const end=(Math.abs(nf)>=Math.abs(nr)?nf:forward)>=0?'front':'rear',side=(Math.abs(nr)>Math.abs(nf)?nr:lateral)>=0?'left':'right',frontal=Math.abs(nf)>=Math.abs(nr),region=frontal?end:side;
  const corner=frontal?Math.abs(lateral)>api.halfWidth()*.5:Math.abs(forward)>api.halfLength()*.4;
  return corner?[[region,.55],[end+(side==='left'?'Left':'Right'),1]]:[[region,1]];
 }
 function apply(c,level,part,kmh,regions){
  if(!competition(c)||c.retired)return;
  const d=c.damage||(c.damage=healthy());
  const lampBroken=d.lights[part],punctured=level==='medium'&&d.tyres[part]===1;
  d.lights[part]=false;
  if(level==='medium')d.tyres[part]=Math.min(2,d.tyres[part]+1);
  else if(level==='high'){d.engineHits=Math.min(3,d.engineHits+1);d.engineBroken=d.engineHits===3;if(d.engineBroken)d.engineFailureKmh=kmh}
  const strength={low:.24,medium:.48,high:.72}[level];for(const [region,weight] of regions)d.body[region]=Math.min(1,d.body[region]+strength*weight);d.bodyRevision++;
  d.lastImpact={level,part,kmh,time:api.now()};api.onChange?.(c,d.lastImpact);return {lampBroken,punctured};
 }
 function recordCollision(a,b,closingSpeed,nx,nz){
  const kmh=closingSpeed/api.worldPerMeter()*3.6,reaches=threshold=>kmh+1e-9>=threshold;
  const towardA=a.vx*nx+a.vz*nz,towardB=-(b.vx*nx+b.vz*nz),driver=towardA>=towardB?a:b;
  const minimumKmh=driver.braking?settings.brakedMinimumKmh:settings.minimumKmh,mediumKmh=driver.braking?settings.brakedMediumKmh:settings.mediumKmh,highKmh=driver.braking?settings.brakedHighKmh:settings.highKmh;
  if(!reaches(minimumKmh))return null;
  const key=[a.index,b.index].sort((x,y)=>x-y).join(':');
  const previous=contacts.get(key);if(previous&&!(previous.separatedAt!==null&&api.now()-previous.separatedAt>=settings.separationSeconds)){previous.separatedAt=null;return null}
  contacts.set(key,{a,b,separatedAt:null});
  const level=reaches(highKmh)?'high':reaches(mediumKmh)?'medium':'low';
  const first=apply(a,level,impactPart(a,b,nx,nz),kmh,impactBodyRegions(a,b,nx,nz));
  const second=apply(b,level,impactPart(b,a,-nx,-nz),kmh,impactBodyRegions(b,a,-nx,-nz));
  api.onImpact?.(a,b,level,kmh,!!(first?.lampBroken||second?.lampBroken),!!(first?.punctured||second?.punctured));
  return level;
 }
 function near(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,margin=.8*api.scale(),hw=api.halfWidth(),hl=api.halfLength();
  const radius=(c,x,z)=>Math.abs(x*Math.sin(c.angle)+z*Math.cos(c.angle))*hl+Math.abs(x*Math.cos(c.angle)-z*Math.sin(c.angle))*hw;
  for(const angle of [a.angle,b.angle])for(const [x,z] of [[Math.sin(angle),Math.cos(angle)],[Math.cos(angle),-Math.sin(angle)]])if(Math.abs(dx*x+dz*z)>radius(a,x,z)+radius(b,x,z)+margin)return false;
  return true;
 }
 function updateContacts(){for(const [key,pair] of contacts){if(pair.a.inPit||pair.b.inPit||!near(pair.a,pair.b)){if(pair.separatedAt===null)pair.separatedAt=api.now();else if(api.now()-pair.separatedAt>=settings.separationSeconds)contacts.delete(key)}else pair.separatedAt=null}}
 function pullRate(c){if(!c.damage||c.damage.engineBroken)return 0;let pull=0;for(const [key,wheel] of Object.entries(WHEELS)){const hits=c.damage.tyres[key];if(hits>=1)pull+=wheel.side*settings.pullRate*(hits>=2?3:1)}return pull}
 function applyPhysics(c,dt){if(!c.damage)return;if(c.retired){c.v=c.vx=c.vz=0;return}if(c.damage.engineBroken){const speed=Math.abs(c.v),decel=1.5+Math.min(4,c.damage.engineFailureKmh*.012),next=Math.max(0,speed-decel*dt);c.v=Math.sign(c.v)*next;if(speed>0){const ratio=next/speed;c.vx*=ratio;c.vz*=ratio}return}const scale=Math.min(1.5,Math.abs(c.v)/(60/3.6*api.worldPerMeter()));c.angle+=pullRate(c)*scale*Math.sign(c.v)*dt}
 function lightWorks(c,end,side){if(!c.damage)return true;return c.damage.lights[(end>0?'front':'rear')+(side>0?'Left':'Right')]}
 function summary(c){const d=c.damage;if(!d)return null;return {engine:d.engineBroken?'MOTOR QUEBRADO · SEM TRAÇÃO':d.engineHits?'MOTOR '+d.engineHits+'/3 · FUMAÇA BRANCA':'MOTOR ÍNTEGRO',tyres:Object.entries(d.tyres).filter(([,hits])=>hits).map(([key,hits])=>WHEELS[key].label+' '+hits+'/2'+(hits>=2?' FURADO':' PUXANDO')).join(' · ')||'PNEUS ÍNTEGROS',lights:Object.entries(d.lights).filter(([,works])=>!works).map(([key])=>WHEELS[key].label).join(', '),critical:d.engineBroken,retired:!!c.retired}}
 reset();return {reset,recordCollision,updateContacts,applyPhysics,pullRate,lightWorks,summary,wheels:WHEELS,settings};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createVehicleDamageSystem;else root.createVehicleDamageSystem=createVehicleDamageSystem;
})(globalThis);
