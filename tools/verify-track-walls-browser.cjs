const fs=require('fs'),path=require('path');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
const exercise=async()=>{
 const d=window.__raceDebug,assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 d.applyTrack('modular');
 assert(!d.trackWalls,'Walls leaked into another circuit');
 d.applyTrack('protonPark');
 const walls=d.trackWalls,pit=d.pitLane,player=d.player;
 assert(walls&&walls.segments.length>100,'Missing wall geometry');
 const obstacles=[];
 for(let i=0;i<2500;i++)for(const lane of d.PASSING_LANES){
  const c=d.at(i/2500,lane);
  if(walls.contact(c))obstacles.push(['track',i,lane]);
 }
 for(const c of d.cars){
  assert(!walls.contact(c),'Grid blocked');
  const plan=pit.forCar(c);
  for(let i=0;i<=1000;i++){
   const p=plan.path.getPointAt(i/1000),v=plan.path.getTangentAt(i/1000);
   if(walls.contact({x:p.x,z:p.z,angle:Math.atan2(v.x,v.z)}))obstacles.push(['pit',c.index,i]);
  }
 }
 const mid=pit.divider[0].clone().lerp(pit.divider[1],.5);
 const barriers=walls.segments.filter(s=>Math.min(s.x,s.x+s.len*s.tx)<=mid.x&&Math.max(s.x,s.x+s.len*s.tx)>mid.x)
  .map(s=>s.z+(mid.x-s.x)*s.tz/s.tx).sort((a,b)=>a-b);
 assert(barriers.length>=4,'Incomplete boundary');
 const speed=90*d.worldPerMeter;
 for(const [z,sign] of [[barriers[1],-1],[barriers[2],1]]){
  Object.assign(player,{x:mid.x,z:z-sign*40,vz:sign*speed,vx:0,v:speed,angle:sign>0?0:Math.PI});
  walls.move(player,0,sign*90);
  assert((z-player.z)*sign>d.BODY_HALF_LENGTH&&player.vz*sign<=0,'High speed crossing');
  assert(!walls.contact(player),'Penetration after collision');
  assert(player.damage.engineHits>0,'Missing damage');
 }
 d.reset();
 Object.assign(player,{x:mid.x,z:barriers[1]+12,angle:Math.PI/2,v:speed,vx:speed,vz:-speed*.35});
 for(let i=0;i<24;i++)d.integrate(player,1/120);
 assert(player.x>mid.x+speed*.12&&player.z>barriers[1]+d.BODY_HALF_WIDTH,'Glancing hit must slide');
 assert(!walls.contact(player)&&player.vz>=0,'Glancing hit did not stop penetration');
 d.reset();
 const shots=[];
 for(const time of ['day','dusk','night']){
  document.getElementById('timeSelect').value=time;d.start();
  Object.assign(player,{x:mid.x,z:(barriers[1]+barriers[2])/2});
  for(let i=0;i<60&&Math.abs(d.snapshot().camera.x-mid.x)>.1;i++)await new Promise(r=>setTimeout(r,50));
  shots.push(d.renderCapture());d.reset();
 }
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 shots.push(d.renderCapture());
 return {segments:walls.segments.length,obstacleCount:obstacles.length,first:obstacles.slice(0,5),last:obstacles.slice(-5),shots};
};
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
if(!script.includes(hook))throw Error('Browser fixture changed');
script=script.replace(hook,`{
 const result=await evaluate(${JSON.stringify('('+exercise.toString()+')()')});
 if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
 const {shots,...report}=result.result.value;
 shots.forEach((shot,i)=>fs.writeFileSync(path.join(tempRoot,'gt3-walls-'+i+'.png'),Buffer.from(shot.split(',')[1],'base64')));
 console.log('WALLS',report);
 if(errors.length||report.obstacleCount)throw Error('Track clearance or browser error '+JSON.stringify(errors));
 return;
}`);
eval(script);
