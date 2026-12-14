const fs=require('fs'),path=require('path');
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
const checkMenu=async()=>{
 const d=window.__raceDebug,$=id=>document.getElementById(id),assert=(ok,label)=>{if(!ok)throw Error(label)};
 const images=[...document.querySelectorAll('[data-tyre-image]')];await Promise.all(images.map(i=>i.decode()));assert(images.every(i=>i.src.startsWith('data:image/png')&&i.naturalWidth>0),'offline tyre image');
 for(const [compound,value] of [['fast',33],['medium',50],['durable',80]]){$('tyreCompoundSelect').value=compound;$('tyreCompoundSelect').dispatchEvent(new Event('change'));assert($('tyreLifeBar').value===value,'durability bar '+compound)}
 $('weatherSelect').value='rain';$('weatherSelect').dispatchEvent(new Event('change'));$('tyreTypeSelect').value='dry';$('tyreTypeSelect').dispatchEvent(new Event('change'));assert($('tyreMenuPreview').textContent.includes('20%')&&$('tyreMenuPreview').textContent.includes('2×'),'dry in rain preview');
 $('tyreTypeSelect').value='wet';$('tyreTypeSelect').dispatchEvent(new Event('change'));assert($('tyreMenuPreview').textContent.includes('65%'),'wet grip preview');
 $('weatherSelect').value='sunToRain';$('weatherSelect').dispatchEvent(new Event('change'));$('tyreTypeSelect').value='dry';$('tyreCompoundSelect').value='fast';$('tyreCompoundSelect').dispatchEvent(new Event('change'));document.querySelector('.tyre-card').scrollIntoView({block:'center'});
 return {asset:true,sixCombinations:true,nominalLifeBars:true,weatherPreview:true};
};
const checkRace=async()=>{
 const d=window.__raceDebug,t=d.tyreSystem,p=d.player,$=id=>document.getElementById(id),assert=(ok,label)=>{if(!ok)throw Error(label)};
 d.start();for(let i=0;i<150&&d.snapshot().mode!=='race';i++)await new Promise(r=>setTimeout(r,100));assert(d.snapshot().mode==='race','race starts');for(const c of d.cars)if(c!==p){c.inPit=true;c.v=c.vx=c.vz=0}
 const accelerations={},speeds={};for(const [compound,bonus] of [['fast',.9],['medium',.7],['durable',.5]]){t.fit(p,{type:'dry',compound});Object.assign(p,d.at(.3),{t:.3,progress:.3,v:0,vx:0,vz:0});d.keys.w=true;d.step(1/120);accelerations[compound]=p.v/d.worldPerMeter;assert(Math.abs(accelerations[compound]-19*(1+bonus)/120)<1e-6,'acceleration bonus');t.fit(p,{type:'dry',compound});Object.assign(p,d.at(.3),{t:.3,v:2000*d.worldPerMeter,vx:0,vz:0});d.step(1/120);speeds[compound]=p.v/d.worldPerMeter;assert(Math.abs(speeds[compound]-95*(1+bonus))<1e-6,'maximum speed bonus')}
 d.keys.w=false;t.fit(p,{type:'dry',compound:'fast'});Object.assign(p,d.at(.3),{t:.3,progress:.3,v:0,vx:0,vz:0});const life=t.summary(p).average;for(let i=0;i<100;i++)d.step(1/120);assert(t.summary(p).average===life,'idle does not wear tyres');
 p.progress=1.5;d.step(1/120);assert(t.weather==='rain','forecast changes at race midpoint');assert(t.preview(p.tyres).grip===.2&&t.preview(p.tyres).wear===2,'rain grip and wear applied');p.tyres.remaining.frontLeft=.2;await new Promise(r=>setTimeout(r,150));assert($('tyreWear-frontLeft').value===20,'per-wheel HUD');assert(!$('rainLayer').classList.contains('hidden'),'rain visible');
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'t'}));assert(d.snapshot().mode==='pause'&&!$('tyrePitDialog').classList.contains('hidden'),'planning pauses race');$('pitTyreType').value='wet';$('pitTyreCompound').value='durable';$('pitTyreType').dispatchEvent(new Event('change'));assert(p.tyres.type==='dry','planning does not mount new tyres immediately');
 return {accelerationBonus:true,speedBonus:true,stationaryWear:false,weatherTransition:true,perWheelHud:true,planningPause:true};
};
const checkService=async()=>{
 const d=window.__raceDebug,p=d.player,$=id=>document.getElementById(id),assert=(ok,label)=>{if(!ok)throw Error(label)},tick=n=>{for(let i=0;i<n;i++)d.step(1/120)};
 $('confirmTyrePitBtn').click();assert(d.snapshot().mode==='race'&&p.pitRequest&&p.tyreServiceRequest.type==='wet','confirm queues service and resumes race');assert(p.tyres.type==='dry','old tyres until service');p.damage.tyres.frontLeft=3;p.damage.lights.frontLeft=false;p.damage.engineHits=1;
 Object.assign(p,d.at(d.pitLane.entryT),{t:d.pitLane.entryT,v:0,vx:0,vz:0});tick(1);assert(p.inPit,'pit handover');d.keys.w=true;
 const route=d.pitLane.forCar?.(p);
 const stopF=route ? route.stopF : .45;
 assert(p.pitState.stopF===stopF,'assigned pit stop');
 // Allow for the 60 km/h lane and the slow manoeuvre near the stall.
 const metres=(route||d.pitLane).length/d.worldPerMeter;
 const travelTicks=fraction=>Math.ceil(120*(metres*fraction/(60/3.6)+10));
 const entryTicks=travelTicks(stopF),exitTicks=travelTicks(1-stopF);
 for(let i=0;i<entryTicks&&p.pitState.f<stopF;i++)tick(1);if(route)assert(Math.hypot(p.x-route.slot.position.x,p.z-route.slot.position.z)<.1,'inside assigned box');
 assert(p.pitState.f===stopF,'reaches stall');tick(948);assert(p.tyres.type==='dry'&&!p.pitState.served,'8 second stop cannot be shortened');assert(p.v===0,'throttle blocked during service');tick(20);assert(p.tyres.type==='wet'&&p.tyres.compound==='durable','chosen combination mounted');assert(d.tyreSystem.summary(p).average>.99,'fresh tyres');assert(Object.values(p.damage.tyres).every(n=>n===0),'punctures fixed by replacement');assert(p.damage.lights.frontLeft===false&&p.damage.engineHits===1,'tyre change does not repair motor or lamps');
 for(let i=0;i<exitTicks&&p.inPit;i++)tick(1);assert(!p.inPit,'safe rejoin '+JSON.stringify(p.pitState));d.keys.w=false;await new Promise(r=>setTimeout(r,150));assert($('mountedTyres').textContent.includes('Molhado')&&$('mountedTyres').textContent.includes('Durável'),'HUD shows mounted specification');
 return {service8Seconds:true,chosenTyresMounted:true,freshSet:true,punctureRepaired:true,otherDamagePreserved:true,safeRejoin:true};
};
if(!script.includes(hook))throw Error('Verification hook missing');
script=script.replace(hook,`{const run=async(fn)=>{const r=await evaluate(fn);if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));console.log('TYRES',JSON.stringify(r.result.value))};const capture=async(name)=>{const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(process.env.TEMP,'gt3-tyres-'+name+'.png'),Buffer.from(r.data,'base64'))};await run(${JSON.stringify('('+checkMenu.toString()+')()')});await capture('menu');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await evaluate('new Promise(r=>setTimeout(r,150)).then(()=>document.querySelector(".tyre-card").scrollIntoView({block:"center"}))');await capture('menu-mobile');await call('Emulation.clearDeviceMetricsOverride');await run(${JSON.stringify('('+checkRace.toString()+')()')});await capture('dialog');await run(${JSON.stringify('('+checkService.toString()+')()')});await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await evaluate('new Promise(r=>setTimeout(r,200))');await capture('hud-mobile');console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('Browser errors');return}`);
eval(script);
