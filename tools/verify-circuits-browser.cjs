const fs=require('fs'),path=require('path');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
const exercise=async()=>{
 const d=window.__raceDebug,assert=(ok,msg)=>{if(!ok)throw Error(msg)},tracks=[];
 const ids=Array.from(document.querySelectorAll('[id]'),el=>el.id);
 assert(new Set(ids).size===ids.length,'Duplicate HTML IDs');
 const name=d.snapshot().track;
 assert(name==='protonPark' && !document.querySelector('[data-track-select]') && document.querySelectorAll('[data-track-preview]').length===1,'Proton Park único');
 const slots=new Set(d.cars.map(c=>c.x+','+c.z)),orders=new Set(),teams=new Set();
 const last={x:d.player.x,z:d.player.z};
 const pilots=d.cars.slice();
 for(let i=0;i<6;i++){
  if(i)d.reset();
  const order=[...d.cars].sort((a,b)=>b.progress-a.progress);
  assert(order.length===24&&order.at(-1)===d.player&&d.player.x===last.x&&d.player.z===last.z,'Jogador na última vaga');
  assert(d.cars.every((c,j)=>c===pilots[j]),'Identidade dos pilotos preservada');
  assert(new Set(order.map(c=>c.x+','+c.z)).size===24&&order.every(c=>slots.has(c.x+','+c.z)),'24 vagas distintas do grid');
  assert(document.querySelector('#leaderboardList li:last-child.is-player')&&document.getElementById('place').textContent==='24º / 24','Classificação inicial');
  orders.add(order.map(c=>c.index).join(','));
  teams.add(order.map(c=>c.sprite.material.map.uuid).join(','));
 }
 assert(orders.size>1&&teams.size>1,'Variação de pilotos e equipes na largada');
  let contacts=0,off=0;
  for(const c of d.cars){
   if(!d.onAsphalt(c))off++;
   for(const other of d.cars)if(c.index<other.index&&d.collisionContact(c,other))contacts++;
  }
  const lap={t:0,progress:0,gate:1,lap:0};
  for(let i=1;i<=1600;i++)d.lapUpdate(lap,{t:i/1600%1,dist:0});
  const place=document.getElementById('place').textContent;
  tracks.push({name,contacts,off,lap:lap.lap,place,length:d.length,grids:orders.size,teamOrders:teams.size});
 const change=(id,val)=>{const el=document.getElementById(id);el.value=val;el.dispatchEvent(new Event('change'))};
 change('weatherSelect','cloudy');change('timeSelect','night');change('carSelect','blue');change('carNumber','07');
 d.start();
 assert(d.tyreSystem.weather==='cloudy'&&d.player.numberValue===7,'Race settings');
 for(const c of d.cars){
  const s=d.pitLane.forCar(c).slot,m=s.numberMarker;
  assert(m.userData.number===c.numberValue&&m.position.x===s.position.x&&m.position.z===s.position.z,'Pit marker');
 }
 for(let i=0;i<200&&d.snapshot().mode!=='race';i++)await new Promise(r=>setTimeout(r,100));
 assert(d.snapshot().mode==='race','Countdown');
 d.cars.slice(1).forEach(c=>c.inPit=true);
 const player=d.player;
 Object.assign(player,{x:0,z:0,v:0,vx:0,vz:0});
 assert(!d.onAsphalt(player),'Recovery fixture must be off track');
 player.damage.engineBroken=true;
 for(let i=0;i<1300;i++)d.step(1/120);
 const recovery={retired:player.retired,off:player.off,neutralized:d.raceControl.isNeutralized()};
 return {tracks,recovery};
};
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
if(!script.includes(hook))throw Error('Missing browser hook');
script=script.replace(hook,`{
 const result=await evaluate(${JSON.stringify('('+exercise.toString()+')()')});
 if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
 console.log('CIRCUITS',JSON.stringify(result.result.value));
 const {tracks,recovery}=result.result.value;
 if(!recovery.retired||recovery.neutralized)throw Error('Off-track engine recovery');
 if(tracks.some(t=>t.contacts||t.off||t.lap!==1||t.place!=='24º / 24'))throw Error('Grid or lap');
 if(errors.length)throw Error(JSON.stringify(errors));return;
}`);
eval(script);
