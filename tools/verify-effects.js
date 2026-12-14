(async()=>{
 const d=window.__raceDebug,assert=(ok,label)=>{if(!ok)throw Error(label)},dt=1/120;
 const body=(x,z,angle=0,speed=0)=>({x,z,angle,v:speed,vx:Math.sin(angle)*speed,vz:Math.cos(angle)*speed,off:false,braking:false});
 const maxOverlap=bodies=>{let max=0;for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)max=Math.max(max,d.collisionContact(bodies[i],bodies[j])?.depth||0);return max};
 assert(maxOverlap(d.cars)===0,'Grid começa com carros sobrepostos');
 const width=d.BODY_HALF_WIDTH*2,length=d.BODY_HALF_LENGTH*2;
 const lateral=[body(0,0),body(width*.65,0)];assert(d.collisionContact(...lateral)?.depth>width*.3,'Lateral não detectada');d.resolveCollisions(lateral);assert(Math.abs(lateral[0].x-lateral[1].x)>=width,'Lateral ainda sobreposta');
 const bumper=[body(0,0),body(0,length*.7)];assert(d.collisionContact(...bumper)?.depth>length*.25,'Para-choques não detectados');d.resolveCollisions(bumper);assert(Math.abs(bumper[0].z-bumper[1].z)>=length,'Para-choques sobrepostos');
 const angled=[body(0,0,.7),body(8,8,-.4)];d.resolveCollisions(angled);assert(maxOverlap(angled)<.001,'Contato oblíquo não resolvido');
 const pile=Array.from({length:5},(_,i)=>body(0,i*9));d.resolveCollisions(pile);assert(maxOverlap(pile)<.001,'Engavetamento ainda sobreposto');
 const identical=[body(0,0),body(0,0)];d.resolveCollisions(identical);assert(maxOverlap(identical)===0,'Centros coincidentes não resolvidos');
 let observedDepth=0;
 for(const type of ['rear','headOn']){
   const bodies=type==='rear'?[body(0,-40,0,100),body(0,0,0,14)]:[body(0,-28,0,100),body(0,28,Math.PI,100)];
   for(let i=0;i<480;i++){bodies.forEach(c=>d.integrate(c,dt));d.resolveCollisions(bodies);observedDepth=Math.max(observedDepth,maxOverlap(bodies));assert(bodies[0].z<bodies[1].z,'Carro atravessou o outro em '+type)}
 }
 assert(observedDepth<.001,'Sobreposição após colisão rápida');
 const start=d.snapshot();assert(start.mode==='race','Teste precisa de corrida ativa');
 const guide=()=>{const c=d.player,n=d.nearest(c.x,c.z),target=d.at(n.t+Math.min(45,18+c.v*.3)/d.length),want=Math.atan2(target.x-c.x,target.z-c.z),err=Math.atan2(Math.sin(want-c.angle),Math.cos(want-c.angle));d.keys.a=err>.025;d.keys.d=err<-.025;d.keys.w=true;d.keys[" "]=false};
 let liveDepth=0;for(let i=0;i<45*120;i++){guide();d.step(dt);liveDepth=Math.max(liveDepth,maxOverlap(d.cars))}
 assert(liveDepth<.01,'Carros sobrepostos na corrida');
 const race=d.cars.map(c=>({id:c.index,progress:c.progress,speed:c.v,off:c.off}));assert(race.slice(1).every(c=>c.progress>.01),'Adversários ficaram presos na largada');
 for(const key in d.keys)d.keys[key]=false;
 d.reset();d.start();
 for(let i=0;i<200&&d.snapshot().mode!=='race';i++)await new Promise(r=>setTimeout(r,100));
 assert(d.snapshot().mode==='race','Início da prova para teste de efeitos');
 const t=.012,p=d.at(t);
 d.cars.slice(1).forEach(c=>c.inPit=true);
 Object.assign(d.player,p,{t,progress:t,v:50,vx:Math.sin(p.angle)*50,vz:Math.cos(p.angle)*50,skidWheels:[null,null]});
 const beforeMarks=d.effects.skidCount;d.keys[" "]=true;for(let i=0;i<60;i++)d.step(dt);d.pose(d.player);const brake=d.snapshot(),freshMarks=d.effects.skidCount-beforeMarks;
 assert(freshMarks>0,'Frenagem não deixou marcas');assert(d.player.braking,'Frenagem não ativada');
 for(const light of d.player.lights){assert(light.core.visible&&light.glow.visible,'Luz de freio apagada');const dx=light.core.position.x-d.player.x,dz=light.core.position.z-d.player.z;assert(dx*Math.sin(d.player.angle)+dz*Math.cos(d.player.angle)<-10*(d.CAR_SCALE||1),'Luz de freio na dianteira')}
 d.keys[" "]=false;d.step(dt);d.pose(d.player);assert(d.player.lights.every(l=>!l.core.visible),'Luz não apaga ao soltar o freio');
 const roadDust=d.snapshot().effects.dustEmitted;for(let i=0;i<20;i++)d.updateVehicleEffects(d.player,dt);assert(d.snapshot().effects.dustEmitted===roadDust,'Poeira emitida no asfalto');
 Object.assign(d.player,{x:-800,z:-430,angle:0,v:30,vx:0,vz:30,skidWheels:[null,null]});const beforeDust=d.snapshot().effects.dustEmitted,marks=d.snapshot().effects.skidSegments;
 for(let i=0;i<40;i++)d.step(dt);const dust=d.snapshot().effects;
 assert(dust.dustEmitted>beforeDust&&dust.dustActive>0,'Saída da pista não levanta poeira');assert(dust.skidSegments===marks,'Marcas de pneus emitidas na grama');
 d.updateParticles(3);assert(d.snapshot().effects.dustActive===0,'Poeira nunca desaparece');
 d.reset();const clean=d.snapshot();assert(clean.effects.skidSegments===0&&clean.effects.dustActive===0,'Reinício não limpa efeitos');assert(maxOverlap(d.cars)===0,'Reinício sobrepõe carros');
 return {collisionScenarios:['lateral','rearBumper','angled','fiveCarPileup','coincidentCenters','highSpeedRearImpact','headOn'],maxPenetration:observedDepth,livePenetration:liveDepth,race,brakeMarks:freshMarks,rearBrakeLights:true,dustEmitted:dust.dustEmitted-beforeDust,dustExpires:true,resetClears:true};
})()
