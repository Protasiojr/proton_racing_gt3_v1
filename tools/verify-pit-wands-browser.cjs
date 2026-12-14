const fs=require('fs'),path=require('path');
let script=fs.readFileSync(path.join(__dirname,'verify-individual-pits-browser.cjs'),'utf8');
const hook='let time=0;';
const checks=`
for(const slot of pit.slots){
 const wand=slot.wand,shadow=slot.wandShadow;
 const entry=slot.entryWand,entryShadow=slot.entryWandShadow;
 assert(wand&&shadow&&entry&&entryShadow,'Both raised bars and ground shadows exist');
 assert(entry.position.x<slot.position.x&&entry.position.x<wand.position.x-5,'Entry bar must not overlap the exit signal');
 assert(entry.userData.svgLineId===slot.entryBar.id,'Entry bar comes from the first pink SVG guide');
 assert(Math.abs(entry.geometry.parameters.height-slot.entryBar.height*1.92)<.0001,'Length matches pink guide');
 assert(Math.abs(entry.position.x-(slot.entryBar.x-1672/2)*1.92)<.0001,'Centered over pink guide');
 assert(Math.abs(entry.position.z-(slot.entryBar.y-941/2)*1.92)<.0001,'Guide endpoints define the center');
 assert(entry.material.map!==wand.material.map,'Blank asset is separate from the signal');
 assert(entry.position.y===wand.position.y&&entryShadow.position.y<1,'Raised entry bar with ground shadow');
 assert(!entry.material.depthWrite&&entry.renderOrder>60,'Cars render below entry bar');
 assert(wand.position.x>slot.position.x,'Signal remains after the bracket');
 assert(wand.userData.svgLineId===slot.exitBar.id,'Signal uses the second pink SVG guide');
 assert(Math.abs(wand.position.x-(slot.exitBar.x-1672/2)*1.92)<.0001,'Signal centered over the second pink guide');
 assert(Math.abs(wand.position.z-(slot.exitBar.y-941/2)*1.92)<.0001,'Signal centered between guide endpoints');
 assert(Math.abs(wand.geometry.parameters.height-slot.exitBar.height*1.92)<.0001,'Signal length matches second pink guide');
 assert(Math.abs(wand.geometry.parameters.height-entry.geometry.parameters.height)<.0001,'Bars form a matching pair');
 assert(wand.position.y>10,'Overhead clearance preserved');
 assert(shadow.position.y<1&&shadow.position.x>wand.position.x&&shadow.material.opacity>0,'Offset ground shadow');
 assert(!wand.material.depthWrite&&wand.renderOrder>60,'Car can pass below the overhead wand');
}
console.log('PIT_WANDS',JSON.stringify({overheadWands:pit.slots.length*2,groundShadows:pit.slots.length*2}));
{
 const car=d.player,plan=pit.forCar(car),slot=plan.slot;
 const saved={x:car.x,z:car.z,angle:car.angle,inPit:car.inPit,pitState:car.pitState};
 const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const off=slot.wand.material.map,blank=slot.entryWand.material.map;
 d.positionPit(car,plan.stopF);
 car.inPit=true;car.pitState={boxId:slot.id,stopF:plan.stopF,f:plan.stopF,served:false,remaining:8,penaltyRemaining:0,tyreRemaining:8};
 await frame();
 const red=slot.wand.material.map;
 assert(red!==off&&slot.entryWand.material.map===blank,'Red signal during service, blank entry unchanged');
 car.pitState.served=true;await frame();
 assert(slot.wand.material.map!==red&&slot.wand.material.map!==off,'Green on release');
 assert(Math.hypot(slot.wandShadow.position.x-slot.wand.position.x,slot.wandShadow.position.z-slot.wand.position.z)>2,'Signal casts an offset ground shadow');
 Object.assign(car,saved);await frame();
 assert(slot.wand.material.map===off,'Idle signal resets');
}
let time=0;`;
if(!script.includes(hook))throw Error('Individual pit fixture changed');
script=script.replace(hook,checks).replace('gt3-individual-pits.png','gt3-pit-wands.png');
eval(script);
