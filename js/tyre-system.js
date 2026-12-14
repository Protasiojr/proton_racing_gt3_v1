(function(root){
'use strict';
const TYPES={dry:{label:'Seco',sunGrip:.95,rainGrip:.2,sunWear:1,rainWear:2},wet:{label:'Molhado',sunGrip:.5,rainGrip:.65,sunWear:3,rainWear:1}};
const COMPOUNDS={fast:{label:'Rápido',life:.33,bonus:.9},medium:{label:'Médio',life:.5,bonus:.7},durable:{label:'Durável',life:.8,bonus:.5}};
const WHEELS=['frontLeft','frontRight','rearLeft','rearRight'];
function createTyreSystem(api){
 let plan='sun',weather='sun',raceProgress=0;
 const normalize=spec=>({type:TYPES[spec?.type]?spec.type:'dry',compound:COMPOUNDS[spec?.compound]?spec.compound:'medium'});
 function configureWeather(value){plan=['sun','cloudy','rain','sunToRain','rainToSun'].includes(value)?value:'sun';weather=plan==='cloudy'?'cloudy':plan==='rain'||plan==='rainToSun'?'rain':'sun';raceProgress=0}
 function updateWeather(){raceProgress=Math.max(raceProgress,api.progress());const next=plan==='sunToRain'&&raceProgress>=.5?'rain':plan==='rainToSun'&&raceProgress>=.5?'sun':plan==='cloudy'?'cloudy':plan==='rain'||plan==='rainToSun'?'rain':'sun';const changed=next!==weather;weather=next;return changed}
 function preview(spec,condition=weather){const choice=normalize(spec),type=TYPES[choice.type],compound=COMPOUNDS[choice.compound],rain=condition==='rain',surface=api.surface?.(condition),
 grip=(rain?type.rainGrip:type.sunGrip)*(surface?.factor??1),
 wear=Number(((rain?type.rainWear:type.sunWear)*(surface?.wear??1)).toFixed(2));return {...choice,typeLabel:type.label,compoundLabel:compound.label,grip,wear,life:compound.life,coverage:compound.life/wear,bonus:compound.bonus}}
 function fit(c,spec){if(c.category!=='carros')return false;const choice=normalize(spec),stint=(c.tyres?.stint||0)+1;c.tyres={...choice,remaining:Object.fromEntries(WHEELS.map(key=>[key,1])),distance:0,stint};if(c.damage)for(const key of WHEELS)c.damage.tyres[key]=0;c.damageSparkCarry={};return true}
 function reset(){configureWeather(api.weatherPlan());for(const c of api.cars){if(c.category!=='carros')continue;c.tyres=null;fit(c,c===api.player()?api.playerSelection():{type:weather==='rain'?'wet':'dry',compound:['fast','medium','durable'][(c.index-1)%3]})}}
 function condition(c,key){if(c.damage?.tyres[key]>=2)return 0;return c.tyres?.remaining[key]??1}
 function summary(c){if(!c.tyres)return null;const spec=preview(c.tyres),remaining=Object.fromEntries(WHEELS.map(key=>[key,condition(c,key)])),average=WHEELS.reduce((n,key)=>n+remaining[key],0)/4,minimum=Math.min(...Object.values(remaining));return {...spec,remaining,average,minimum,weather,stint:c.tyres.stint,exhausted:minimum<=.001}}
 function dynamics(c){const info=summary(c);if(!info)return {grip:.95,traction:1,performance:1};const wearGrip=1-.8*(1-info.average)**2,grip=info.grip*wearGrip;return {grip,traction:Math.max(.04,grip/.95),performance:1+info.bonus*(.65+.35*info.average)}}
 function update(c,dt){if(!c.tyres||c.retired||c.damage?.engineBroken)return;const distance=Math.hypot(c.vx,c.vz)*dt;if(!distance)return;const info=preview(c.tyres),wear=distance/(api.raceDistance()*info.life)*info.wear;c.tyres.distance+=distance;for(const key of WHEELS)c.tyres.remaining[key]=Math.max(0,c.tyres.remaining[key]-wear)}
 function recommend(c){if(!c.tyres||c.retired||c.inPit||c.pitRequest||c.damage?.engineBroken)return null;const info=summary(c),correct=weather==='rain'?'wet':'dry';if(info.minimum>.15&&c.tyres.type===correct)return null;const remaining=Math.max(.01,1-c.progress/api.laps());return {type:correct,compound:remaining<=.28?'fast':remaining<=.43?'medium':'durable'}}
 reset();return {reset,configureWeather,updateWeather,preview,fit,update,condition,summary,dynamics,recommend,normalize,types:TYPES,compounds:COMPOUNDS,wheels:WHEELS,get weather(){return weather},get plan(){return plan},get progress(){return raceProgress}};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createTyreSystem;else root.createTyreSystem=createTyreSystem;
})(globalThis);
