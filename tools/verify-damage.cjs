const assert=require('node:assert/strict');
const createDamage=require('../js/vehicle-damage.js');
function fixture(worldPerMeter=1){
 let time=0;const car=(index,x,z)=>({category:'carros',index,x,z,angle:0,v:10,vx:0,vz:10,braking:false});
 const a=car(0,0,0),b=car(1,4,25),support={...car(24,0,25),category:'carros_apio'},cars=[a,b];
 const damage=createDamage({cars,now:()=>time,worldPerMeter:()=>worldPerMeter,scale:()=>1,halfWidth:()=>5.25,halfLength:()=>12.7});
 b.v=b.vx=b.vz=0;
 const release=()=>{const x=a.x;a.x+=100;damage.updateContacts();time+=.3;damage.updateContacts();a.x=x};
 const hit=(kmh=a.braking?200:250,nx=0,nz=1)=>damage.recordCollision(a,b,kmh/3.6*worldPerMeter,nx,nz);
 return {a,b,support,damage,hit,release,advance:t=>{time+=t;damage.updateContacts()}};
}
{
 for(const scale of [1,1.92])for(const braking of [false,true])for(const kmh of [0,50,89.99,90,119.99,120,139.99,140,149.99,179.99,180,189.99,190,219.99,220,300]){
  const f=fixture(scale);f.a.braking=braking;
  const [low,medium,high]=braking?[120,180,220]:[90,140,190];
  const expected=kmh<low?null:kmh<medium?'low':kmh<high?'medium':'high';
  assert.equal(f.hit(kmh),expected,`impact ${kmh} km/h, braking=${braking}, scale=${scale}`);
  if(expected===null){assert.equal(f.a.damage.lastImpact,null);assert.equal(f.b.damage.lastImpact,null);assert.ok(Object.values(f.a.damage.lights).every(Boolean));assert.equal(f.a.damage.engineHits,0);assert.ok(Object.values(f.a.damage.tyres).every(n=>n===0))}
 }
}
{
 const f=fixture();assert.equal(f.hit(.1),null);assert.ok(Object.values(f.a.damage.lights).every(Boolean));
 assert.equal(f.hit(90),'low');assert.equal(f.a.damage.lights.frontLeft,false);assert.equal(f.b.damage.lights.rearRight,false);assert.equal(f.a.damage.lights.frontRight,true);assert.equal(f.damage.lightWorks(f.a,1,1),false);assert.equal(f.damage.lightWorks(f.a,1,-1),true);assert.equal(f.a.damage.engineHits,0);assert.equal(f.a.damage.tyres.frontLeft,0);
 for(let i=0;i<100;i++){f.advance(.02);f.hit(250)}assert.equal(f.a.damage.engineHits,0,'continuous contact must not escalate into repeated impacts');
}
{
 const f=fixture();f.a.braking=true;
 assert.equal(f.hit(),'medium');assert.equal(f.a.damage.tyres.frontLeft,1);const slight=f.damage.pullRate(f.a);assert.ok(slight>0);
 f.release();f.hit();assert.equal(f.a.damage.tyres.frontLeft,2);assert.ok(Math.abs(f.damage.pullRate(f.a)/slight-3)<1e-12);assert.equal(f.a.damage.engineHits,0);assert.equal(f.a.damage.lights.frontLeft,false);
 f.a.v=60/3.6;const old=f.a.angle;f.damage.applyPhysics(f.a,.5);assert.ok(f.a.angle>old,'left damaged tyre pulls left');
 f.a.damage.tyres.frontLeft=0;f.a.damage.tyres.frontRight=2;assert.ok(f.damage.pullRate(f.a)<0,'right damaged tyre pulls right');
}
{
 const f=fixture();f.a.braking=false;f.b.braking=true;assert.equal(f.hit(),'high','brakes on the stationary victim do not downgrade an unbraked impact');assert.equal(f.a.damage.engineHits,1);assert.equal(f.a.damage.engineBroken,false);
 f.release();f.a.v=f.a.vz=10;f.hit();assert.equal(f.a.damage.engineHits,2);assert.equal(f.a.damage.engineBroken,false);
 f.release();f.hit();assert.equal(f.a.damage.engineHits,3);assert.equal(f.a.damage.engineBroken,true);
 f.a.v=f.a.vx=f.a.vz=50;f.damage.applyPhysics(f.a,1);assert.ok(f.a.v>0&&f.a.v<50);f.damage.applyPhysics(f.a,40);assert.deepEqual([f.a.v,f.a.vx,f.a.vz],[0,0,0],'broken engine has no propulsion');
 f.damage.reset();assert.equal(f.a.damage.engineHits,0);assert.equal(f.a.damage.engineBroken,false);assert.ok(Object.values(f.a.damage.lights).every(Boolean));
}
{
 const f=fixture();f.damage.recordCollision(f.a,f.support,250/3.6,0,1);assert.equal(f.a.damage.engineHits,1);assert.equal(f.support.damage,undefined,'support vehicle is not damaged');
}
{
 const f=fixture();f.a.braking=true;f.b.x=-4;f.hit();assert.equal(f.a.damage.tyres.frontRight,1);assert.equal(f.a.damage.tyres.frontLeft,0,'wheel counters are independent');
 f.release();f.a.angle=Math.PI/2;f.b.x=-25;f.b.z=4;f.damage.recordCollision(f.a,f.b,150/3.6,-1,0);assert.equal(f.a.damage.lights.rearRight,false,'local rear/right remains correct after rotation');
}
console.log('Danos: níveis, contato único, luz atingida, pneus por roda, puxada 3x, pane em 3 impactos e imunidade do apoio OK.');
