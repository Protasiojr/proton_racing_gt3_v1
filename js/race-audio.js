(function(root){
'use strict';
const tau=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x));
const samples=[
 ['gt','GT3 · Normal'],['turbo','GT3 · Turbo'],['fault','GT3 · Falhando'],
 ['faultTurbo','GT3 · Turbo falhando'],['fire','Motor em chamas'],
 ['low','Batida leve'],['medium','Batida média'],['high','Batida forte'],
 ['brake','Frenagem'],['flat','Pneu furado'],['rim','Aro no asfalto'],['glass','Farol quebrando'],
 ['drone','Drone · Hélices e bipe'],['tractor','Trator · Motor, ré e braço'],
 ['truck','Guincho · Motor, ré e braço'],['van','Ambulância · Motor e sirene'],['safety','Safety Car']
];
function gearFor(c,unit){
 return Math.abs(c.v)<.8?0:c.v<0?-1:Math.min(7,1+Math.floor(c.v/unit*3.6/45));
}

// Amostras originais em memória. O ruído usa uma sequência própria para não interferir no sorteio da corrida.
function makeBank(ctx){
 const rate=ctx.sampleRate,bank={};
 let seed=9014;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
 function make(name,duration,generate){
  const b=ctx.createBuffer(1,Math.round(rate*duration),rate),out=b.getChannelData(0);
  for(let i=0;i<out.length;i++)out[i]=generate(i/rate,i/out.length);
  bank[name]=b;
 }
 make('air',2,()=>noise());
 // Estalos de gotas e cauda grave, com ecos irregulares do trovão.
 let tap=0,bass=0,rumble=0;
 make('rain',3,()=>{
  if(noise()>.992)tap=.25+.45*Math.abs(noise());
  tap*=Math.exp(-440/rate);
  return noise()*(.12+tap);
 });
 make('thunder',4.6,(t,u)=>{
  bass+=Math.min(1,490/rate)*(noise()-bass);
  rumble+=Math.min(1,850/rate)*(bass-rumble);
  const echoes=.58+.27*Math.sin(11*t)+.15*Math.sin(23*t);
  const roll=rumble*15*echoes*(1-u)**2;
  const crack=noise()*.45*Math.exp(-19*t)+bass*2.8*Math.exp(-5*t);
  return Math.tanh(roll+crack)*Math.min(1,t*220)*(1-u);
 });
 // Seis pulsos de escape em duas rotações. As duas bancadas têm ressonâncias e intensidades diferentes.
 const strengths=[1,.83,.94,.87,.98,.81];
 make('boxer',1,(t,u)=>{
  const cycle=u*120,phase=cycle%1,n=Math.floor(cycle);
  const pulse=Math.exp(-phase*5.5)*strengths[n%6];
  const growl=.24*Math.sin(tau*cycle)+.14*Math.sin(tau*(cycle*2+.09))+.1*Math.sin(tau*cycle/2);
  const pipe=Math.sin(tau*(phase*3.7+.22*phase*phase))+ .55*Math.sin(tau*phase*(n%2?6.1:7.4));
  return Math.tanh(1.3*growl+pulse*(pipe+noise()*.56))-.045;
 });
 for(const [name,hz] of [['tractor',31],['truck',46],['van',74]]){
  make(name,1,(t,u)=>{
   const wave=u*hz,phase=wave%1;
   return .38*Math.sin(tau*wave)+.16*Math.sin(tau*2*wave)+
    Math.exp(-phase*7)*(.5*Math.sin(tau*phase*5)+noise()*.48);
  });
 }
 make('rotor',1,t=>[151,158,162,167].reduce((v,h)=>v+(.12*Math.sin(tau*h*t)+.06*Math.sin(tau*2*h*t)+.044*Math.sin(tau*4*h*t)),0)+noise()*.085);
 make('flat',.1,(t,u)=>Math.exp(-u*8)*(.76*Math.sin(tau*94*t)+noise()*.4));
 make('fire',2,(t,u)=>noise()*(.26+.14*Math.sin(t*37)+.09*Math.sin(t*63))+.32*Math.sin(tau*56*t+Math.sin(tau*7*t)));
 function burst(name,duration,bass,metal){
  let low=0;
  make(name,duration,(t,u)=>{
   low+=.12*(noise()-low);
   const hit=Math.sin(tau*bass*t*(1-.42*u))*.65+low*1.5;
   const ring=.19*Math.sin(tau*metal*t)+.14*Math.sin(tau*metal*1.61*t);
   return Math.tanh(hit*Math.exp(-u*9)+ring*Math.exp(-u*5)+noise()*.47*Math.exp(-u*6))*(1-u);
  });
 }
 burst('low',.25,145,483);burst('medium',.49,105,328);burst('high',.82,76,245);
 burst('shift',.11,120,310);burst('miss',.085,85,185);
 make('hiss',.65,(t,u)=>noise()*Math.exp(-u*4)*(1-u));
 const shards=Array.from({length:35},()=>[Math.abs(noise())**2*.32,2400+Math.abs(noise())*6700,.09+Math.abs(noise())*.1]);
 make('glass',.53,(t,u)=>{
  let v=noise()*.68*Math.exp(-t*60);
  for(const [start,hz,amp] of shards)if(t>start)v+=amp*Math.sin((t-start)*tau*hz)*Math.exp(-40*(t-start));
  return v*(1-u);
 });
 return bank;
}

function createRaceAudio(){
 let ctx,master,compressor,bank,volume=.6,muted=false,turbo=false,live=false;
 let preview=null,clock=0,round=0,failed=false;
 const voices=new Map(),shots=new Set(),cooldown=new Map();
 const now=()=>ctx.currentTime;
 function smooth(param,value,seconds=.035){
  param.setTargetAtTime(value,now(),seconds);
 }
 function gainTo(output,value=0){
  const node=ctx.createGain();node.gain.value=value;node.connect(output);return node;
 }
 function unlock(){
  if(failed)return false;
  try{
   if(!ctx){
    const Audio=root.AudioContext||root.webkitAudioContext;
    if(!Audio)throw Error('Web Audio indisponível');
    ctx=new Audio({latencyHint:'interactive'});
    master=gainTo(ctx.destination,muted?0:volume);
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-15;compressor.knee.value=14;compressor.ratio.value=5;
    compressor.attack.value=.003;compressor.release.value=.18;compressor.connect(master);
    bank=makeBank(ctx);
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   return true;
  }catch(err){failed=true;console.warn('Áudio indisponível',err);return false}
 }
 function configure(settings){
  volume=clamp(settings.volume);muted=settings.muted;turbo=settings.turbo;
  if(ctx&&master)smooth(master.gain,muted?0:volume,.012);
  if(muted||!volume)stop();
 }
 function output(gain,pan){
  const node=ctx.createStereoPanner();node.pan.value=pan;node.connect(compressor);
  return {pan:node.pan,bus:gainTo(node,gain)};
 }
 function play(name,gain,pan=0,rate=1){
  if(gain<.002||shots.size>=24)return;
  const src=ctx.createBufferSource(),{bus}=output(gain,pan);
  src.buffer=bank[name];src.playbackRate.value=rate;src.connect(bus);
  shots.add(src);src.onended=()=>shots.delete(src);src.start();
 }
 function voice(key,gain,pan){
  let v=voices.get(key);
  if(!v){
   v={...output(0,pan),layers:new Map(),age:0,lastShift:-1,nextMiss:0};
   voices.set(key,v);
  }
  v.round=round;v.gain=gain;v.balance=pan;
  smooth(v.bus.gain,gain);smooth(v.pan,pan,.05);return v;
 }
 // Osciladores recebem frequência em Hz. Amostras recebem razão de reprodução.
 function layer(v,key,source,pitch,level,cutoff=0,q=.8){
  let unit=v.layers.get(key);
  if(!unit){
   if(level<=0)return;
   const loop=!!bank[source],node=loop?ctx.createBufferSource():ctx.createOscillator();
   if(loop){node.buffer=bank[source];node.loop=true}else node.type=source;
   const gain=gainTo(v.bus),freq=loop?node.playbackRate:node.frequency;
   freq.value=pitch;
   let filter;
   if(cutoff){
    filter=ctx.createBiquadFilter();filter.type=cutoff<0?'bandpass':'lowpass';
    filter.frequency.value=Math.abs(cutoff);filter.Q.value=q;
    node.connect(filter);filter.connect(gain);
   }else node.connect(gain);
   node.start();unit={node,freq,gain:gain.gain,filter};v.layers.set(key,unit);
  }
  smooth(unit.freq,pitch,.028);smooth(unit.gain,level,.016);
  if(unit.filter)smooth(unit.filter.frequency,Math.abs(cutoff));
 }
 function release(v){
  smooth(v.bus.gain,0,.012);
  for(const {node} of v.layers.values())node.stop(now()+.075);
 }
 function stop(){
  for(const v of voices.values())release(v);
  voices.clear();cooldown.clear();
  for(const shot of shots)shot.stop();
  shots.clear();preview=null;live=false;clock=0;
 }
 function engine(v,kmh,gear,load,hits,boost,dt){
  if(v.gear!==undefined&&gear!==v.gear&&gear>0&&v.gear>0&&clock-v.lastShift>.18){
   v.lastShift=clock;play('shift',v.gain*.48,v.balance);
   if(boost)play('hiss',v.gain*.24,v.balance,1.65);
   if(hits)play('miss',v.gain*.52,v.balance,.75);
  }
  v.gear=gear;
  if(hits&&clock>=v.nextMiss){
   v.nextMiss=clock+.23+(hits===1?.38:.09)+.17*Math.sin(clock*23);
   v.missEnd=clock+.058*hits;play('miss',v.gain*.38,v.balance);
  }
  const shift=clock-v.lastShift<(hits ? .22 : .095),miss=clock<v.missEnd;
  const phase=gear===7?clamp((kmh-270)/340):clamp((kmh-45*Math.max(0,gear-1))/45);
  const rev=gear>1?4350+phase*4250:1040+phase*6870;
  const rpm=Math.max(850,(rev+load*350+Math.sin(clock*19)*32)*(miss?.73:shift?.87:1));
  const cut=miss ? .09 : shift ? .32 : 1;
  layer(v,'exhaust','boxer',rpm/2400,(.57+load*.36)*cut,800+rpm*.29+load*1900);
  layer(v,'intake','air',.8+rpm/12000,(.08+load*.24)*cut,-(235+rpm*.106),1.3);
  layer(v,'whine','sine',rpm*.156,.019*load*cut);
  v.spool=(v.spool||0)+((boost?load*clamp((rpm-1700)/4200):0)-(v.spool||0))*(1-Math.exp(-dt*5));
  layer(v,'turbo','sine',780+v.spool*1830,v.spool*.047*cut);
  layer(v,'pressure','air',1,v.spool*.26*cut,-(1300+v.spool*1850),2.3);
 }
 function tyres(v,speed,brake,flat,scrape){
  const motion=clamp(speed/14);
  layer(v,'squeal','triangle',670+speed*3+Math.sin(clock*29)*23,brake*motion*.16);
  layer(v,'skid','air',1,brake*motion*.53,-1550,1.15);
  layer(v,'slap','flat',Math.max(.1,speed/21),flat*clamp(speed/3)*.73,670);
  layer(v,'rim','air',1,scrape*.65,-3200+Math.sin(clock*38)*380,1.7);
  layer(v,'metal','triangle',1090+speed*4+Math.sin(clock*36)*62,scrape*.098);
 }
 function fire(v){
  layer(v,'roar','fire',1,.72,730);
  layer(v,'crackle','air',1,.19*(1+.5*Math.sin(clock*26)),-2300);
  if(clock>=v.nextMiss){play('miss',.26*v.gain,v.balance,1.6);v.nextMiss=clock+.22+.14*Math.sin(clock*43)}
 }
 function droneSound(v,age,moving){
  layer(v,'blades','rotor',(moving?1.31:1)+.035*Math.sin(clock*9),1);
  const cycle=age%2.35;
  layer(v,'beep','sine',1830,(cycle<.13||(cycle>.25&&cycle<.38)) ? .145 : 0);
 }
 function support(v,type,age){
  const van=type==='van',reverse=!van&&age>=1.5&&age<4.7,lift=!van&&age>=4.7&&age<8.2;
  const heavy=type==='tractor';
  layer(v,'diesel',type,(van?1.34:reverse?1.18:lift?1.32:1)+.035*Math.sin(age*6),.93,van?1500:780);
  if(van){
   const pitch=870+310*Math.sin(age*4.4);
   layer(v,'siren','sine',pitch,.25);layer(v,'overtone','sine',pitch*2,.044);
  }else{
   layer(v,'reverse','sine',heavy?910:1190,reverse&&(age-1.5)%(heavy?.91:.75)<.35?.29:0);
   const pump=(heavy?350:510)+Math.sin(age*4.2)*65;
   layer(v,'pump','triangle',pump,lift?.19:0);
   layer(v,'fluid','air',1,lift?.52:0,-pump*3,1.6);
  }
 }

 function position(source,player,unit,range){
  const dx=(source.x-player.x)/unit,dz=(source.z-player.z)/unit,d=Math.hypot(dx,dz);
  return {d,pan:Math.tanh(dx/28)*.87,gain:clamp(1-d/range)**2};
 }
 function impact(a,b,level,speed,glass,puncture,player,unit){
  if(!live||preview||!ctx||muted||!volume||speed<12)return;
  const key=Math.min(a.index,b.index)+'/'+Math.max(a.index,b.index);
  if(clock-(cooldown.get(key)??-1)<.24)return;
  const point={x:(a.x+b.x)/2,z:(a.z+b.z)/2},pos=position(point,player,unit,100);
  const gain=(a===player||b===player)?1:pos.gain*.53;
  if(gain<.02)return;
  cooldown.set(key,clock);
  play(level||'low',gain*({high:1.32,medium:1,low:.79}[level]||.48*clamp(speed/50)),pos.pan,.94+.09*Math.sin(clock*34));
  if(glass)play('glass',gain*.8,pos.pan);
  if(puncture)play('hiss',gain*.72,pos.pan,.84);
 }
 function carSound(c,unit,load,gain,pan,dt){
  const speed=Math.abs(c.v)/unit,d=c.damage,key='car'+c.index;
  if(d?.engineBroken)fire(voice(key+'-fire',gain,pan));
  else engine(voice(key,gain,pan),speed*3.6,gearFor(c,unit),load,d?.engineHits||0,turbo,dt);
  const flat=d&&Object.values(d.tyres).some(n=>n>=2),brake=c.braking&&!c.inPit?c.brakeIntensity||0:0;
  if(speed>.5&&(flat||brake)){
   const scrape=flat&&!c.off&&!c.inPit?clamp(speed/8):0;
   tyres(voice(key+'-tyres',gain,pan),speed,brake,flat?1:0,scrape);
  }
 }
 function raceMix(data,dt){
  const {player:p,cars,safety,drones,unit,throttle}=data;
  if(data.storm){
   const {rain,water,thunder,pan}=data.storm;
   const ambience=voice('rain',.38+.28*rain,0);
   layer(ambience,'drops','rain',1,.85,7100);
   layer(ambience,'wind','air',.72,.42,680+180*Math.sin(clock*.9));
   layer(ambience,'spray','air',1.16,clamp(Math.abs(p.v)/unit/44)*(.12+.42*water),-2900);
   if(thunder)play('thunder',.91,pan,.85+Math.random()*.24);
  }
  if(!p.retired)carSound(p,unit,p.inPit?clamp(p.v/unit/20):throttle?.98:.12,.81,0,dt);
  const nearby=[];
  let incident=null;
  for(const c of cars){
   if(c.retired)continue;
   const pos=position(c,p,unit,76);
   if(c!==p&&pos.gain>.015)nearby.push({c,...pos});
   const age=data.recoveryAge(c);
   if(age!==null&&!c.inPit&&pos.d<100&&(!incident||pos.d<incident.d)){
    incident={...pos,c,age};
   }
  }
  nearby.sort((a,b)=>a.d-b.d);
  for(const {c,gain,pan} of nearby.slice(0,3)){
   carSound(c,unit,c.braking?.1:clamp(Math.abs(c.v)/unit/42),.31*gain,pan,dt);
  }
  if(safety?.active){
   const pos=position(safety,p,unit,110);
   if(pos.gain>.01)carSound(safety,unit,safety.braking?.1:.61,.48*pos.gain,pos.pan,dt);
  }
  for(const d of drones){
   if(!d.segment)continue;
   const pos=position(d,p,unit,85);
   if(pos.gain>.01){
    const v=voice(d.id,.43*pos.gain,pos.pan);v.age+=dt;
    droneSound(v,v.age,d.state!=='waiting');
   }
  }
  // A operação de apoio é sonora e fica ancorada no incidente mais próximo.
  if(incident){
   const {c,age,d,pan}=incident,gain=.52*clamp(1-d/100)**2;
   const type=c.damage?.engineBroken||c.damage?.lastImpact?.level==='high'?'truck':'tractor';
   support(voice(type+c.index,gain,pan),type,age);
   if(type==='truck'&&age<5) support(voice('van'+c.index,gain*.68*clamp(5-age),pan),'van',age);
  }
 }
 function demo(id,dt){
  const v=voice('demo',.8,0);
  if(['gt','turbo','fault','faultTurbo','safety'].includes(id)){
   const speed=Math.min(id==='safety'?80:172,clock*44);
   engine(v,speed,gearFor({v:speed/3.6},1),clock<3.9?.95:.16,id.startsWith('fault')?2:0,id==='safety'?turbo:id.toLowerCase().includes('turbo'),dt);
  }else if(id==='fire')fire(v);
  else if(id==='drone')droneSound(v,clock,true);
  else if(['van','tractor','truck'].includes(id))support(v,id,clock*1.65);
  else if(['flat','brake','rim'].includes(id)){
   tyres(v,Math.max(0,40-10*clock),id==='brake'?1:0,id==='flat'?1:0,id==='rim'?1:0);
  }
 }
 function listen(id){
  stop();
  if(muted||!volume||!unlock())return false;
  preview=id;
  if(['low','medium','high','glass'].includes(id))play(id,.95);
  if(id==='flat')play('hiss',.55);
  return true;
 }
 function update(dt,data){
  if(!ctx||failed||muted||!volume)return;
  if(preview&&data.mode!=='menu')stop();
  const active=data.mode==='race'||data.mode==='countdown';
  if(!active&&!preview){if(live)stop();return}
  if(ctx.state!=='running')return;
  live=active;round++;clock+=dt;
  if(preview){
   const duration=['low','medium','high','glass'].includes(preview)?1.2:5.2;
   if(clock>=duration){stop();return}
   demo(preview,dt);
  }else raceMix(data,dt);
  for(const [key,v] of voices)if(v.round!==round){release(v);voices.delete(key)}
 }
 return {samples,unlock,configure,listen,impact,update,stop,
  get preview(){return preview}};
}
root.createRaceAudio=createRaceAudio;
root.raceGear=gearFor;
})(globalThis);
