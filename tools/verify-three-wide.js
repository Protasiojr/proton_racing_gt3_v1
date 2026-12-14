(()=>{
const d=window.__raceDebug,assert=(ok,message)=>{if(!ok)throw Error(message)},dt=1/120;
const width=d.BODY_HALF_WIDTH*2,length=d.BODY_HALF_LENGTH*2,lanes=d.PASSING_LANES;
let surfaceMisses=0,overlaps=0;for(let i=0;i<1600;i++){const row=lanes.map(lane=>d.at(i/1600,lane));for(const car of row)if(!d.onAsphalt(car))surfaceMisses++;for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)if(d.collisionContact(row[a],row[b]))overlaps++}
assert(overlaps===0,'Três carros lado a lado ainda colidem');assert(surfaceMisses===0,'Uma das três faixas sai do asfalto');
const parked=t=>d.cars.forEach((c,i)=>{c.inPit=i>=3;const u=(t+i*.13)%1;Object.assign(c,d.at(u),{t:u,progress:u,v:0,vx:0,vz:0,off:false,laneUntil:0,targetLane:0})});
const t=d.nearest(650-836,725-470.5).t;parked(t);
const ai=d.cars[1],blocker=d.cars[2];Object.assign(ai,d.at(t,lanes[0]),{t,progress:t,v:45,targetLane:lanes[0],laneUntil:0});Object.assign(blocker,d.at(t+.006,lanes[0]),{t:t+.006,progress:t+.006,v:20});Object.assign(d.player,d.at(.6),{t:.6,progress:.6});
const selected=d.choosePassingLane(ai,t);assert(selected===0,'Adversário não escolhe a faixa central livre');
parked(t);Object.assign(d.player,d.at(t,0),{t,progress:t,v:95,vx:0,vz:0});d.player.vx=Math.sin(d.player.angle)*95;d.player.vz=Math.cos(d.player.angle)*95;
for(let i=1;i<=2;i++){const u=t+.006,lane=i===1?lanes[0]:lanes[2],c=d.cars[i];Object.assign(c,d.at(u,lane),{t:u,progress:u,v:30,targetLane:lane,laneUntil:0,vx:0,vz:0});c.vx=Math.sin(c.angle)*30;c.vz=Math.cos(c.angle)*30}
let peakOverlap=0,offSteps=0;const contactsBefore=d.snapshot().contacts;for(let step=0;step<360;step++){const c=d.player,n=d.nearest(c.x,c.z),goal=d.at(n.t+(18+c.v*.3)/d.length),heading=Math.atan2(goal.x-c.x,goal.z-c.z),error=Math.atan2(Math.sin(heading-c.angle),Math.cos(heading-c.angle));d.keys.w=true;d.keys.a=error>.015;d.keys.d=error<-.015;d.step(dt);if(c.off)offSteps++;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)peakOverlap=Math.max(peakOverlap,d.collisionContact(d.cars[i],d.cars[j])?.depth||0)}
for(const key in d.keys)d.keys[key]=false;const positions=d.cars.slice(0,3).map(c=>({id:c.index,progress:c.progress,off:c.off}));assert(positions[0].progress>positions[1].progress&&positions[0].progress>positions[2].progress,'Não foi possível passar entre os dois adversários');assert(peakOverlap===0,'Sobreposição durante a ultrapassagem');assert(offSteps===0,'Ultrapassagem precisou sair da pista');assert(d.snapshot().contacts===contactsBefore,'Ultrapassagem pelo meio teve contato indevido');
return {bodyWidth:width,bodyLength:length,threeCarSpan:lanes[2]-lanes[0]+width,lateralGap:lanes[2]-width,positionsTested:4800,surfaceMisses,overlaps,aiSelectedLane:selected,passingBetweenTwoCars:true,passingContacts:d.snapshot().contacts-contactsBefore,offSteps,positions};
})()
