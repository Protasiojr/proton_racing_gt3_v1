const fs=require('fs'),path=require('path');
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
const exercise=async()=>{
 const d=window.__raceDebug,r=d.raceControl,sc=d.safetyCar,assert=(ok,label)=>{if(!ok)throw Error(label)};
 assert(d.cars.length===24&&sc.category==='carros_apio','SC outside competition grid');
 assert(sc.flashLights.length===4&&sc.roofLights.length===2,'service lighting');
 document.getElementById('timeSelect').value='night';d.start();for(let i=0;i<150&&d.snapshot().mode!=='race';i++)await new Promise(resolve=>setTimeout(resolve,100));assert(d.snapshot().mode==='race','countdown finishes before exercising physics');
 const [a,b]=d.cars.slice(1,3),p=d.at(.02),half=d.BODY_HALF_LENGTH;
 Object.assign(d.player,d.at(.3),{t:.3,progress:.3,v:0,vx:0,vz:0});
 Object.assign(a,p,{x:p.x-Math.sin(p.angle)*half*.8,z:p.z-Math.cos(p.angle)*half*.8,t:.02,progress:.02,v:20*d.worldPerMeter,vx:Math.sin(p.angle)*20*d.worldPerMeter,vz:Math.cos(p.angle)*20*d.worldPerMeter});
 Object.assign(b,p,{x:p.x+Math.sin(p.angle)*half*.8,z:p.z+Math.cos(p.angle)*half*.8,angle:p.angle+Math.PI,t:.02,progress:.02,v:20*d.worldPerMeter,vx:-Math.sin(p.angle)*20*d.worldPerMeter,vz:-Math.cos(p.angle)*20*d.worldPerMeter});
 d.resolveCollisions([a,b]);
 for(let i=0;i<150;i++)d.step(1/120);
 assert(!r.isNeutralized(),'collision without engine failure keeps the track green');
 Object.assign(b.damage,{engineHits:3,engineBroken:true,engineFailureKmh:210});
 Object.assign(b,d.at(.15),{t:.15,progress:.15,v:0,vx:0,vz:0});
 for(let i=0;i<160;i++)d.step(1/120);
 assert(r.isNeutralized(),'immobilizing collision deploys SC: '+JSON.stringify({race:d.snapshot().mode,control:r.snapshot(),a:{v:a.v,crashAt:a.crashAt,stopped:a.stoppedFor,off:a.off},b:{v:b.v,crashAt:b.crashAt,stopped:b.stoppedFor,off:b.off}}));
 assert(!d.player.forcedLimiter,'car ahead remains unrestricted during deployment');
 for(let i=0;i<2800;i++){d.step(1/120);if(sc.active&&!sc.inPit){const t=(sc.t+.06)%1;Object.assign(d.player,d.at(t),{t,controlTravel:sc.controlTravel+.06,controlLastT:t,v:0,vx:0,vz:0})}}
 assert(sc.active&&!sc.inPit,'Safety Car actually merges onto track');
 assert(!d.player.forcedLimiter&&r.snapshot().warningSeconds===null,'being ahead at entry is free, without an illegal pass warning');
 d.player.v=d.player.vx=100*d.worldPerMeter;r.limit(d.player);assert(d.player.v===100*d.worldPerMeter,'free approach exceeds 80 km/h');
 for(const c of d.cars){r.clearIncident(c);if(c!==d.player)c.inPit=true}
 for(let i=0;i<60;i++){const t=(sc.t+.25)%1;Object.assign(d.player,d.at(t),{t,controlTravel:sc.controlTravel+.25,controlLastT:t,v:0,vx:0,vz:0});r.beforeStep(.1);r.afterStep(.1);assert(sc.v/d.worldPerMeter*3.6>=34.99&&sc.v/d.worldPerMeter*3.6<=80.01,'Safety Car waits without chasing')}
 assert(sc.v/d.worldPerMeter*3.6<=80.01,'Safety Car does not chase the field');
 const behind=(sc.t-.01+1)%1;Object.assign(d.player,d.at(behind),{t:behind,controlTravel:sc.controlTravel-.01,controlLastT:behind,v:100*d.worldPerMeter,vx:0,vz:0});r.afterStep(1/120);assert(d.player.forcedLimiter&&d.player.v/d.worldPerMeter*3.6<=80.01,'joining from behind activates limiter');
 const ai=d.cars[3],aiT=(sc.t-.02+1)%1;Object.assign(ai,d.at(aiT),{t:aiT,controlTravel:sc.controlTravel-.02,controlLastT:aiT,inPit:false,v:0,vx:0,vz:0});r.afterStep(1/120);assert(ai.forcedLimiter&&r.aiPlan(ai).lane===0,'AI also joins single file');
 r.beforeStep(3);r.afterStep(3);assert(Math.abs(sc.v/d.worldPerMeter*3.6-80)<.01,'formed queue settles at 80 km/h');
 d.pose(sc);assert(sc.headlights&&sc.frontLights.every(l=>l.glow.visible),'Safety Car night headlights');sc.braking=false;d.pose(sc);const tail=sc.lights[0].core.material.opacity;sc.braking=true;d.pose(sc);assert(Math.abs(sc.lights[0].core.material.opacity/tail-3)<.001,'Safety Car brake brightness');
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'h'}));assert(d.player.forcedLimiter,'manual H cannot cancel Safety Car limiter');
 assert(d.cars.filter(c=>c.forcedLimiter).every(c=>Math.abs(c.v)/d.worldPerMeter*3.6<=80.01),'80 km/h enforced for collected competitors');
 assert(r.aiPlan(d.cars.find(c=>c!==d.player&&!r.isStopped(c))).lane===0,'single file plan');
 const seen={red:false,blue:false,flash:false,dark:false};
 for(let i=0;i<120&&!Object.values(seen).every(Boolean);i++){d.pose(sc);seen.red ||=sc.roofLights[0].lamp.visible;seen.blue ||=sc.roofLights[1].lamp.visible;seen.flash ||=sc.flashLights.every(l=>l.lamp.visible);seen.dark ||=sc.flashLights.every(l=>!l.lamp.visible);await new Promise(resolve=>setTimeout(resolve,50))}
 assert(Object.values(seen).every(Boolean),'alternating roof and intermittent four flashes: '+JSON.stringify(seen));
 sc.stayOnTrack=false;d.pose(sc);assert(sc.flashLights.every(l=>!l.lamp.visible),'recall switches flashes off');sc.stayOnTrack=true;
 // Keep the final capture close to the Safety Car while preserving a legal position behind it.
 const view=d.at(sc.t-.004);Object.assign(d.player,view);d.player.controlLastT=d.nearest(d.player.x,d.player.z).t;d.player.controlTravel=sc.controlTravel-.004;d.player.t=d.player.controlLastT;
 await new Promise(resolve=>setTimeout(resolve,100));
 return {drivableCollisionIgnored:true,engineFailureDeploys:true,safetyOnTrack:true,competitors:24,freeApproach:true,automaticLimiter:true,waitForLeader:true,limit80:true,roofAlternates:true,fourFlashes:true,flashRecall:true};
};
const exercisePit=()=>{
 const d=window.__raceDebug,r=d.raceControl,p=d.player,sc=d.safetyCar,assert=(ok,label)=>{if(!ok)throw Error(label)};
 // Hold an illegal position ahead of the Safety Car for the entire return deadline.
 const initial=r.snapshot().penalties;
 for(let i=0;i<2000&&r.snapshot().penalties===initial;i++){
  const t=(sc.t+.01)%1;Object.assign(p,d.at(t),{v:0,vx:0,vz:0,t});p.controlTravel=sc.controlTravel+.01;p.controlLastT=t;d.step(1/120);
 }
 assert(r.snapshot().penalties===initial+1,'illegal pass produces penalty in live game');
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'b'}));assert(p.pitRequest,'B requests penalty stop');
 const pit=d.pitLane;Object.assign(p,d.at(pit.entryT),{t:pit.entryT,v:0,vx:0,vz:0});d.step(1/120);assert(p.inPit,'pit entry hands off controls');d.keys.w=true;
 const route=d.pitLane.forCar?.(p);
 const stopF=route ? route.stopF : .45;
 assert(p.pitState.stopF===stopF,'assigned pit stop');
 // Allow for the 60 km/h lane and the slow manoeuvre near the stall.
 const metres=(route||d.pitLane).length/d.worldPerMeter;
 const travelTicks=fraction=>Math.ceil(120*(metres*fraction/(60/3.6)+10));
 const entryTicks=travelTicks(stopF),exitTicks=travelTicks(1-stopF);
 for(let i=0;i<entryTicks&&p.pitState.f<stopF;i++)d.step(1/120);
 if(route)assert(Math.hypot(p.x-route.slot.position.x,p.z-route.slot.position.z)<.1,'inside assigned box');
 assert(p.pitState.f===stopF,'reaches penalty stall');assert(p.v===0&&Math.hypot(p.vx,p.vz)===0,'stopped in stall');
 const remaining=p.pitState.remaining,elapsed=d.snapshot().elapsed;
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'p'}));d.step(1);assert(d.snapshot().elapsed===elapsed&&p.pitState.remaining===remaining,'pause freezes penalty timer');window.dispatchEvent(new KeyboardEvent('keydown',{key:'p'}));d.keys.w=true;
 for(let i=0;i<1190;i++)d.step(1/120);
 assert(!p.pitState.served&&p.pitState.remaining>0,'cannot serve penalty before ten seconds');assert(p.v===0&&Math.hypot(p.vx,p.vz)===0,'throttle cannot bypass stop');
 for(let i=0;i<20;i++)d.step(1/120);
 assert(p.pitState.served&&r.snapshot().penalties===initial,'full stop served');
 for(let i=0;i<exitTicks&&p.inPit;i++)d.step(1/120);
 assert(!p.inPit,'safe rejoin completes pit procedure');d.keys.w=false;
 return {penaltyIssued:true,keyboardB:true,autoPitEntry:true,fullTenSeconds:true,pauseFreezesTimer:true,throttleBlocked:true,rejoinsTrack:true};
};
const exerciseRecall=()=>{
 const d=window.__raceDebug,r=d.raceControl,sc=d.safetyCar,leader=d.cars[1],assert=(ok,label)=>{if(!ok)throw Error(label)};
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'p'}));assert(d.snapshot().mode==='pause','freeze live physics for controlled recall');
 for(const c of d.cars){r.clearIncident(c);c.inPit=c!==leader}assert(r.snapshot().phase==='active','start recall check before first entry');
 let signalled=false;
 for(let i=0;i<5000&&sc.active;i++){
  r.beforeStep(.25);
  if(!sc.inPit){const travel=sc.controlTravel-.01;Object.assign(leader,d.at(travel),{t:(travel%1+1)%1,controlTravel:travel,controlLastT:(travel%1+1)%1,v:sc.v,vx:0,vz:0})}
  r.afterStep(.25);const s=r.snapshot();assert(s.safety.laps<=1,'maximum lap');if(s.phase==='inThisLap'&&!sc.stayOnTrack&&!sc.inPit)signalled=true;
 }
 const s=r.snapshot();assert(s.phase==='restart'&&!sc.active&&sc.inPit===false,'SC completes return to boxes');assert(signalled&&Math.abs(s.safety.laps-(1-d.pitLane.span))<1e-6,'signals before first entry');assert(sc.flashLights.every(l=>{d.pose(sc);return !l.lamp.visible}),'recall flashes stay off');assert(leader.forcedLimiter,'collected leader holds limiter before green');
 Object.assign(leader,d.at(.99),{t:.99});r.afterStep(.01);Object.assign(leader,d.at(.005),{t:.005});r.afterStep(.01);
 assert(!r.isNeutralized()&&d.cars.every(c=>!c.forcedLimiter),'leader crossing releases race');
 return {maximumOneLap:true,firstAvailablePitEntry:true,flashesOff:true,greenReleasesLimiter:true,laps:s.safety.laps};
};
if(!script.includes(hook))throw Error('Verification hook missing');
script=script.replace(hook,`{const result=await evaluate(${JSON.stringify('('+exercise.toString()+')()')});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));console.log('SAFETY',JSON.stringify(result.result.value));const screenshot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.TEMP,'gt3-safety-car.png'),Buffer.from(screenshot.data,'base64'));const pit=await evaluate(${JSON.stringify('('+exercisePit.toString()+')()')});if(pit.exceptionDetails)throw Error(JSON.stringify(pit.exceptionDetails));console.log('PIT',JSON.stringify(pit.result.value));const recall=await evaluate(${JSON.stringify('('+exerciseRecall.toString()+')()')});if(recall.exceptionDetails)throw Error(JSON.stringify(recall.exceptionDetails));console.log('RECALL',JSON.stringify(recall.result.value));console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('Browser errors');return}`);
eval(script);
