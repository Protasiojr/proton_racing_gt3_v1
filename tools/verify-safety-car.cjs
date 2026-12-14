const assert=require('node:assert/strict');
const createRaceControl=require('../js/race-control.js');
const wrap=t=>(t%1+1)%1;
function fixture({lapped=false,recoverable=true,pitEntry=.94}={}){
 let time=0;
 const make=(index,t)=>({category:'carros',index,numberValue:index,x:t*1000,z:0,t,progress:t,v:0,vx:0,vz:0,angle:Math.PI/2,lap:0});
 const leader=make(1,.3),player=make(0,.28),incident=make(2,.2),cars=[player,leader,incident],safety={category:'carros_apio'};
 leader.v=leader.vx=10;if(lapped)player.progress-=1;
 const pit={entryT:pitEntry,exitT:wrap(pitEntry+.1),span:.1,length:100},at=t=>({x:wrap(t)*1000,z:0,angle:Math.PI/2});
 const api={cars,player:()=>player,safetyCar:()=>safety,now:()=>time,length:()=>1000,worldPerMeter:()=>1,isNight:()=>false,carLength:()=>28,laneSpacing:()=>16,pit:()=>pit,at,nearest:x=>({t:wrap(x/1000),dist:0}),onAsphalt:()=>true,
  positionPit:(c,f)=>{Object.assign(c,at(pit.entryT+.1*f));if(c===safety)c.t=wrap(pit.entryT+.1*f)},placeOnTrack:(c,t)=>{Object.assign(c,at(t));c.progress+=t-c.t;c.t=wrap(t)},
  recover:c=>{if(!recoverable)return false;c.v=c.vx=1;return true},lapUpdate:(c,n)=>{c.t=n.t},onPitExit:()=>{}};
 const control=createRaceControl(api);
 const place=(c,travel)=>Object.assign(c,at(travel),{t:wrap(travel),controlTravel:travel,controlLastT:wrap(travel),v:0,vx:0,vz:0,queueLocked:false});
 const tick=(duration,follow=false)=>{let left=duration;while(left>1e-8){const dt=Math.min(.05,left);time+=dt;control.beforeStep(dt);if(follow&&safety.active&&!safety.inPit)control.snapshot().queue.map(id=>cars.find(c=>c.index===id)).forEach((c,i)=>{place(c,safety.controlTravel-(i+1)*.035);c.v=c.vx=safety.v});control.afterStep(dt);left-=dt}};
 const crash=()=>{incident.damage={engineBroken:true};control.recordCollision(incident,leader,20);tick(1.1);assert.equal(control.snapshot().phase,'deploying');assert.ok(cars.every(c=>!c.forcedLimiter));tick(6);assert.equal(control.snapshot().phase,'active')};
 const form=(playerFirst=false)=>{control.clearIncident(incident);incident.inPit=true;const order=playerFirst?[player,leader]:[leader,player];order.forEach((c,i)=>{control.clearIncident(c);place(c,safety.controlTravel-(i+1)*.035)});tick(.05);assert.ok(order.filter(c=>!control.snapshot().waveBy.includes(c.index)).every(c=>c.forcedLimiter),'joining activates each limiter '+JSON.stringify({snapshot:control.snapshot(),cars:order.map(c=>({id:c.index,t:c.t,forced:c.forcedLimiter,pit:c.inPit,stopped:control.isStopped(c)}))}));return order};
 return {control,cars,safety,leader,player,incident,tick,crash,form,place,pit,at,time:()=>time,allowRecovery:()=>{recoverable=true}};
}
function pass(f){f.place(f.player,f.safety.controlTravel+.02);f.tick(.05);assert.ok(f.control.snapshot().warningSeconds>14.9)}
function crossRestart(f,c=f.leader){const lap=Math.floor(c.controlTravel);f.place(c,lap+.99);f.tick(.01);f.place(c,lap+1.005);f.tick(.01)}
function service(f,c,duringStop=()=>{}){assert.ok(f.control.requestTyreChange(c,{type:'dry',compound:'medium'}));f.tick(.05);assert.equal(c.inPit,true);for(let i=0;i<1000&&c.pitState.f<.45;i++)f.tick(.05);assert.equal(c.pitState.f,.45);duringStop();for(let i=0;i<1000&&c.inPit;i++)f.tick(.05);assert.equal(c.inPit,false,'pit service safely rejoins')}
{
 const f=fixture();f.crash();
 assert.ok(f.control.recoveryAge(f.incident)>5,'Recovery remains audible after crash timer expires');
 f.tick(5);assert.equal(f.control.recoveryAge(f.incident),null,'Recovery ends after service');
}
{
 const f=fixture();f.tick(3);assert.equal(f.control.snapshot().phase,'idle');f.control.recordCollision(f.incident,f.leader,.5);f.tick(2);assert.equal(f.control.snapshot().phase,'idle');
 f.crash();assert.equal(f.player.forcedLimiter,false,'car initially ahead remains free');assert.equal(f.control.aiPlan(f.player).maxSpeed,Infinity);assert.match(f.control.hud().message,/Velocidade liberada/);
 f.player.v=f.player.vx=100;f.control.limit(f.player);assert.equal(f.player.v,100);assert.equal(f.control.snapshot().warningSeconds,null,'being ahead at deployment is not an illegal pass');
 f.player.hazards=true;f.control.limit(f.player);assert.ok(f.player.v<=80/3.6);f.player.hazards=false;
 f.form();f.player.v=f.player.vx=100;f.control.limit(f.player);assert.ok(f.player.v<=80/3.6);assert.equal(f.control.aiPlan(f.leader).lane,0);
 pass(f);assert.equal(f.player.forcedLimiter,true,'illegal pass cannot unlock limiter');f.place(f.player,f.leader.controlTravel-.035);f.tick(.05);assert.equal(f.control.snapshot().warningSeconds,null);assert.equal(f.control.snapshot().penalties,0);
 f.control.reset();assert.equal(f.safety.active,false);assert.ok(f.cars.every(c=>!c.forcedLimiter));
}
{
 const f=fixture({recoverable:false});f.crash();f.player.inPit=true;
 for(let i=0;i<80;i++){f.place(f.leader,f.safety.controlTravel+.4);f.tick(.1);assert.ok(f.safety.v*3.6>=35-1e-8&&f.safety.v*3.6<=80+1e-8)}
 assert.ok(f.safety.v*3.6<35.01,'SC waits for leader');f.player.inPit=false;f.place(f.player,f.safety.controlTravel-.035);f.tick(.05);assert.deepEqual(f.control.snapshot().queue,[]);f.form();assert.deepEqual(f.control.snapshot().queue,[1,0]);f.tick(3,true);assert.ok(Math.abs(f.safety.v*3.6-80)<1e-8);assert.ok(f.player.forcedLimiter);
}
{
 const f=fixture();f.crash();f.form();pass(f);f.tick(14.8);assert.equal(f.control.snapshot().penalties,0);f.tick(.3);assert.equal(f.control.snapshot().penalties,1);assert.equal(f.control.canFinish(f.player),false);
 assert.ok(f.control.requestPit());f.place(f.player,f.pit.entryT);f.tick(.05);assert.ok(f.player.inPit);while(f.player.pitState.f<.45)f.tick(.05);const stoppedAt=f.time();f.tick(9.8);assert.equal(f.control.snapshot().penalties,1);assert.equal(f.player.v,0);f.tick(.3);assert.equal(f.control.snapshot().penalties,0);assert.ok(f.time()-stoppedAt>=10);
 f.place(f.leader,f.pit.exitT);f.tick(5);assert.ok(f.player.inPit);assert.equal(f.player.pitState.f,.8);f.place(f.leader,.3);f.tick(4);assert.equal(f.player.inPit,false);
}
{
 const f=fixture({lapped:true});f.crash();f.form();assert.deepEqual(f.control.snapshot().waveBy,[0]);assert.equal(f.control.aiPlan(f.player).waveBy,true);assert.equal(f.control.aiPlan(f.player).maxSpeed,Infinity);
 f.place(f.player,f.safety.controlTravel+.02);f.tick(.05);assert.equal(f.control.snapshot().warningSeconds,null);f.tick(15,true);f.player.progress=f.leader.progress-.2;f.place(f.player,f.safety.controlTravel+1-.07);f.tick(.05);assert.deepEqual(f.control.snapshot().waveBy,[]);assert.equal(f.player.forcedLimiter,true);assert.equal(f.control.snapshot().queue.at(-1),0);
}
{
 const f=fixture();f.crash();f.form();f.tick(20,true);assert.equal(f.control.snapshot().phase,'active');assert.ok(f.control.snapshot().safety.laps<1);
 for(let i=0;i<2000&&f.control.snapshot().phase==='active';i++)f.tick(.05,true);assert.equal(f.control.snapshot().phase,'inThisLap');assert.ok(f.control.snapshot().safety.laps>=.74&&f.control.snapshot().safety.laps<.76);assert.equal(f.safety.stayOnTrack,false);
 for(let i=0;i<200&&f.control.snapshot().phase!=='restart';i++)f.tick(.5,true);assert.equal(f.control.snapshot().phase,'restart');assert.equal(f.safety.active,false);assert.ok(Math.abs(f.control.snapshot().safety.laps-.9)<1e-6);assert.ok(f.player.forcedLimiter);crossRestart(f);assert.equal(f.control.snapshot().phase,'idle');assert.ok(f.cars.every(c=>!c.forcedLimiter));
}
{
 const f=fixture({lapped:true});f.crash();f.tick(25);assert.ok(f.safety.v*3.6>=79.99);
 for(let i=0;i<200&&f.control.snapshot().phase!=='inThisLap';i++)f.tick(1);assert.equal(f.control.snapshot().phase,'inThisLap');assert.match(f.control.hud().message,/recolhe aos boxes/);
 for(let i=0;i<150&&f.control.snapshot().phase!=='restart';i++)f.tick(.5);assert.equal(f.control.snapshot().phase,'restart');crossRestart(f);assert.equal(f.control.snapshot().phase,'idle');assert.deepEqual(f.control.snapshot().waveBy,[]);
}
{
 const f=fixture({recoverable:false});f.crash();f.tick(80);assert.ok(f.control.snapshot().safety.laps<=1);assert.equal(f.control.snapshot().incidents,1);assert.equal(f.control.snapshot().phase,'restart');crossRestart(f);assert.ok(f.control.isNeutralized());f.allowRecovery();f.tick(.05);assert.equal(f.control.snapshot().phase,'idle');
}
{
 const f=fixture();f.crash();f.form();for(let i=0;i<300&&f.control.snapshot().phase!=='returning';i++)f.tick(.5,true);assert.equal(f.control.snapshot().phase,'returning');crossRestart(f);for(let i=0;i<30&&f.control.snapshot().phase!=='idle';i++)f.tick(.5);assert.equal(f.control.snapshot().phase,'idle');
}
{
 const f=fixture({pitEntry:.34});f.crash();f.form();f.place(f.leader,.34);f.place(f.player,.30);service(f,f.leader,()=>{f.tick(7.8);f.place(f.player,.50);f.tick(.05);assert.equal(f.control.snapshot().warningSeconds,null)});f.tick(17);assert.equal(f.control.snapshot().warningSeconds,null);assert.equal(f.control.snapshot().penalties,0);
}
{
 const f=fixture({pitEntry:.34});f.crash();f.form();f.place(f.leader,.34);f.place(f.player,.30);service(f,f.leader);f.place(f.player,f.leader.controlTravel+.02);f.tick(.05);assert.ok(f.control.snapshot().warningSeconds>14.9,'passing after pit exit is still illegal on track');f.tick(15.1);assert.equal(f.control.snapshot().penalties,1);
}
for(const passedDuringStop of [false,true]){
 const f=fixture({pitEntry:.34});f.place(f.player,.7);f.player.progress=.7;f.place(f.leader,.68);f.leader.progress=.68;f.crash();f.form(true);f.place(f.player,.34);f.place(f.leader,.30);service(f,f.player,()=>{if(passedDuringStop)f.place(f.leader,.50)});f.tick(17);assert.equal(f.control.snapshot().warningSeconds,null);assert.equal(f.control.snapshot().penalties,0,JSON.stringify({passedDuringStop,snapshot:f.control.snapshot(),p:f.player.controlTravel,leader:f.leader.controlTravel}));
}
{
 const f=fixture({pitEntry:.34});f.crash();f.form();f.place(f.player,.36);f.place(f.leader,.34);f.tick(.05);assert.ok(f.control.snapshot().warningSeconds>14.9);assert.ok(f.control.requestTyreChange(f.leader,{type:'dry',compound:'medium'}));f.tick(.05);assert.ok(f.leader.inPit);assert.ok(f.control.snapshot().warningSeconds>14.8);f.place(f.player,.50);f.tick(15.1);assert.equal(f.control.snapshot().penalties,1);
}
{
 const f=fixture({lapped:true});f.player.progress-=1;f.crash();f.form();f.tick(15,true);
 for(let lap=0;lap<2;lap++){f.place(f.player,f.safety.controlTravel+.02);f.tick(.05);f.player.progress+=1;f.place(f.player,f.safety.controlTravel+1-.07);f.tick(.05);assert.equal(f.control.snapshot().waveBy.includes(0),lap===0,'authorization repeats for each lap of delay')}
 assert.ok(f.player.forcedLimiter);assert.equal(f.control.snapshot().warningSeconds,null);
}
{
 const f=fixture();f.crash();f.form();f.control.recordCollision(f.player,f.leader,20);f.tick(3);
 assert.equal(f.control.snapshot().incidents,0,'a drivable car stays in the queue after a collision');
 assert.equal(f.player.forcedLimiter,true);
}
{
 const f=fixture();
 f.incident.damage={engineHits:2,engineBroken:false};
 f.control.recordCollision(f.incident,f.player,45);f.tick(3);
 assert.equal(f.control.snapshot().phase,'idle','a stalled but drivable car does not deploy the SC');
 f.place(f.leader,.3);f.place(f.incident,.272);f.place(f.player,.244);
 f.control.recordCollision(f.incident,f.leader,28);
 f.control.recordCollision(f.player,f.incident,19);f.tick(3);
 assert.equal(f.control.snapshot().phase,'idle','pileup without a fire');
 f.incident.damage.engineBroken=true;
 f.incident.vx=2;f.tick(2);
 assert.equal(f.control.snapshot().phase,'idle','burning car still rolling');
 f.incident.vx=0;f.tick(.9);
 assert.equal(f.control.snapshot().phase,'idle');
 f.tick(.2);
 assert.equal(f.control.snapshot().phase,'deploying','burning car blocks the pileup');
 assert.equal(f.control.snapshot().incidents,1);
 assert.equal(f.control.recoveryAge(f.player),null);
 assert.equal(f.control.recoveryAge(f.leader),null);
 assert.ok(f.control.recoveryAge(f.incident)>0);
}
console.log('Safety Car: aproximação livre, limitador ao entrar na fila, espera pelo líder, máximo de uma volta, relargada, boxes e punições de pista OK.');
