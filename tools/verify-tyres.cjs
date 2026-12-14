const assert=require('node:assert/strict'),createTyres=require('../js/tyre-system.js'),createControl=require('../js/race-control.js');
function fixture(){let progress=0,weather='sun';const player={category:'carros',index:0,progress:0,v:0,vx:0,vz:0,damage:{tyres:{frontLeft:0,frontRight:0,rearLeft:0,rearRight:0},lights:{frontLeft:false},engineHits:1}},ai={category:'carros',index:1,progress:0,v:0,vx:0,vz:0},cars=[player,ai];const tyres=createTyres({cars,player:()=>player,weatherPlan:()=>weather,playerSelection:()=>({type:'dry',compound:'medium'}),raceDistance:()=>3000,laps:()=>3,progress:()=>progress});return {player,ai,tyres,weather:plan=>{weather=plan;tyres.reset()},progress:value=>{progress=value;tyres.updateWeather()}}}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
{
 const f=fixture(),t=f.tyres;
 for(const [type,weather,grip,wear] of [['dry','sun',.95,1],['dry','rain',.2,2],['wet','rain',.65,1],['wet','sun',.5,3]]){const p=t.preview({type,compound:'fast'},weather);near(p.grip,grip);near(p.wear,wear)}
 for(const [compound,life,bonus] of [['fast',.33,.9],['medium',.5,.7],['durable',.8,.5]]){t.fit(f.player,{type:'dry',compound});near(t.preview(f.player.tyres).life,life);near(t.dynamics(f.player).performance,1+bonus);f.player.vx=3000*life;t.update(f.player,1);near(t.summary(f.player).average,0)}
 t.fit(f.player,{type:'dry',compound:'medium'});f.player.vx=0;t.update(f.player,999);near(t.summary(f.player).average,1);
 f.weather('rain');t.fit(f.player,{type:'dry',compound:'medium'});f.player.vx=750;t.update(f.player,1);near(t.summary(f.player).average,0);
 f.weather('sun');t.fit(f.player,{type:'wet',compound:'medium'});f.player.vx=500;t.update(f.player,1);near(t.summary(f.player).average,0);
 t.fit(f.player,{type:'dry',compound:'durable'});f.player.damage.tyres.frontLeft=3;near(t.summary(f.player).remaining.frontLeft,0);t.fit(f.player,{type:'wet',compound:'medium'});assert.equal(f.player.damage.tyres.frontLeft,0);assert.equal(f.player.damage.engineHits,1);assert.equal(f.player.damage.lights.frontLeft,false,'tyre change must not repair motor or lights');
}
{
 const f=fixture();f.weather('sunToRain');assert.equal(f.tyres.weather,'sun');f.progress(.499);assert.equal(f.tyres.weather,'sun');f.progress(.5);assert.equal(f.tyres.weather,'rain');f.progress(.1);assert.equal(f.tyres.weather,'rain','forecast must not rewind after reposition');
 f.weather('rainToSun');assert.equal(f.tyres.weather,'rain');f.progress(.5);assert.equal(f.tyres.weather,'sun');f.ai.tyres.remaining.frontLeft=.1;assert.ok(f.tyres.recommend(f.ai),'AI plans its tyre changes');
}
{
 let time=0,fitted=0;const player={category:'carros',index:0,x:940,z:0,t:.94,progress:.94,v:0,vx:0,vz:0},cars=[player],sc={category:'carros_apio'},pit={entryT:.94,exitT:.04,span:.1,length:100};
 const control=createControl({cars,player:()=>player,safetyCar:()=>sc,now:()=>time,length:()=>1000,worldPerMeter:()=>1,carLength:()=>28,laneSpacing:()=>16,pit:()=>pit,isNight:()=>false,at:t=>({x:(t%1+1)%1*1000,z:0,angle:Math.PI/2}),nearest:x=>({t:(x/1000%1+1)%1}),onAsphalt:()=>true,positionPit:(c,f)=>{c.x=(.94+.1*f)%1*1000},placeOnTrack:()=>{},recover:()=>true,lapUpdate:(c,n)=>{c.t=n.t},onTyreChange:(c,spec)=>{fitted++;assert.deepEqual(spec,{type:'wet',compound:'durable'})},onPitExit:()=>{}});
 assert.ok(control.requestTyreChange(player,{type:'wet',compound:'durable'}));const tick=()=>{time+=.05;control.beforeStep(.05);control.afterStep(.05)};
 tick();while(player.pitState.f<.45)tick();for(let i=0;i<159;i++)tick();assert.equal(fitted,0,'must stop for the entire 8 seconds');for(let i=0;i<2;i++)tick();assert.equal(fitted,1);assert.equal(control.snapshot().penalties,0,'normal service is not a punishment');assert.equal(player.tyreServiceRequest,null);for(let i=0;i<100&&player.inPit;i++)tick();assert.equal(player.inPit,false);
}
{
 let time=0,fitted=0;const wrap=t=>(t%1+1)%1,make=(index,t)=>({category:'carros',index,x:t*1000,z:0,t,progress:t,v:0,vx:0,vz:0}),p=make(0,.28),leader=make(1,.3),incident=make(2,.2),cars=[p,leader,incident],sc={category:'carros_apio'},pit={entryT:.94,exitT:.04,span:.1,length:100};leader.v=leader.vx=10;
 const control=createControl({cars,player:()=>p,safetyCar:()=>sc,now:()=>time,length:()=>1000,worldPerMeter:()=>1,carLength:()=>28,laneSpacing:()=>16,pit:()=>pit,isNight:()=>false,at:t=>({x:wrap(t)*1000,z:0,angle:Math.PI/2}),nearest:x=>({t:wrap(x/1000)}),onAsphalt:()=>true,positionPit:(c,f)=>{c.x=wrap(.94+.1*f)*1000;if(c===sc)c.t=wrap(.94+.1*f)},placeOnTrack:(c,t)=>{c.x=wrap(t)*1000;c.t=wrap(t)},recover:c=>{c.v=1;return true},lapUpdate:(c,n)=>{c.t=n.t},onTyreChange:()=>fitted++,onPitExit:()=>{}});
 const tick=n=>{for(let i=0;i<n;i++){time+=.05;control.beforeStep(.05);control.afterStep(.05)}};
 incident.damage={engineBroken:true};control.recordCollision(incident,leader,20);tick(145);
 control.clearIncident(incident);incident.inPit=true;
 for(const [i,c] of [leader,p].entries()){const travel=sc.controlTravel-(i+1)*.035;Object.assign(c,{x:wrap(travel)*1000,t:wrap(travel),controlTravel:travel,controlLastT:wrap(travel),v:0,vx:0,vz:0,queueLocked:false})}
 tick(1);assert.equal(control.snapshot().queue.length,2,'form the Safety Car queue before testing a penalty');
 p.x=wrap(sc.controlTravel+.02)*1000;tick(1);assert.ok(control.snapshot().warningSeconds>14.9);tick(302);assert.equal(control.snapshot().penalties,1);
 control.requestTyreChange(p,{type:'wet',compound:'durable'});p.x=940;p.t=.94;tick(1);while(p.pitState.f<.45)tick(1);
 tick(199);assert.equal(control.snapshot().penalties,1);assert.equal(fitted,0);tick(2);assert.equal(control.snapshot().penalties,0);assert.equal(fitted,0,'penalty must finish before tyre service starts');tick(158);assert.equal(fitted,0,'must not overlap 10 second penalty and 8 second tyre change');tick(2);assert.equal(fitted,1);assert.ok(p.pitState.served);
}
{
 let time=0;const make=(index,t)=>({category:'carros',index,x:t*1000,z:0,t,progress:t,v:0,vx:0,vz:0}),p=make(0,.6),a=make(1,.94),b=make(2,.94),cars=[p,a,b],sc={},fits=[];
 const control=createControl({cars,player:()=>p,safetyCar:()=>sc,now:()=>time,length:()=>1000,worldPerMeter:()=>1,carLength:()=>28,laneSpacing:()=>16,pit:()=>({entryT:.94,exitT:.04,span:.1,length:100}),isNight:()=>false,at:t=>({x:(t%1+1)%1*1000,z:0}),nearest:x=>({t:(x/1000%1+1)%1}),onAsphalt:()=>true,positionPit:(c,f)=>{c.x=(.94+.1*f)%1*1000},placeOnTrack:()=>{},recover:()=>true,lapUpdate:(c,n)=>{c.t=n.t},onTyreChange:c=>fits.push({car:c.index,time}),onPitExit:()=>{}});
 control.requestTyreChange(a,{type:'dry',compound:'fast'});control.requestTyreChange(b,{type:'wet',compound:'durable'});
 for(let i=0;i<1000&&fits.length<2;i++){time+=.05;control.beforeStep(.05);control.afterStep(.05);if(a.inPit&&b.inPit)assert.ok(Math.abs(a.pitState.f-b.pitState.f)>=.35-1e-7,'pit lane queue keeps cars separated')}
 assert.deepEqual(fits.map(x=>x.car),[1,2]);assert.ok(fits[1].time-fits[0].time>=8,'AI shares the service bay without overlapping stops');assert.equal(control.snapshot().penalties,0);
}
console.log('Pneus: aderência, desgaste, vida 33/50/80%, bônus 90/70/50%, clima, IA, fila dos boxes, troca de 8 s e punição sequencial OK.');
