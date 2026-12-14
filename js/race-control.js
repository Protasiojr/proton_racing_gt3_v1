(function(root){
'use strict';
const wrap=t=>(t%1+1)%1;
const delta=(a,b)=>{let d=a-b;if(d>.5)d--;if(d<-.5)d++;return d};
function createRaceControl(api){
 const settings={limitKmh:80,safetyCruiseKmh:80,safetyWaitKmh:35,safetyWaitSeconds:20,safetyPitExitKmh:80,safetyExitAcceleration:18,safetyStagingMeters:60,returnSeconds:15,stopSeconds:10,stoppedSeconds:1,recoverySeconds:10,recallNoticeLaps:.15};
 let state;
 const now=()=>api.now(),length=()=>api.length(),gap=()=>api.carLength()+7;
 const speed=c=>Math.max(Math.abs(c.v),Math.hypot(c.vx,c.vz));
 const kmh=c=>speed(c)/api.worldPerMeter()*3.6;
 const active=()=>state.phase!=='idle';
 const sc=()=>api.safetyCar();
 const safetyStandbyF=()=>Math.max(.45,1-settings.safetyStagingMeters*api.worldPerMeter()/api.pit().length);
 const racing=()=>api.cars.filter(c=>!c.inPit&&!state.incidents.has(c));
 function reset(){
  state={phase:'idle',since:0,clearSince:null,trackStartTravel:null,trackEnteredAt:null,queueHasFormed:false,order:[],ahead:[],joining:new Set(),incidents:new Map(),waveBy:new Map(),warning:null,penalties:0,passed:new Set(),notice:'',noticeUntil:0,greenUntil:0};
  for(const c of api.cars){c.forcedLimiter=false;c.inPit=false;c.pitRequest=false;c.tyreServiceRequest=null;c.crashAt=-Infinity;c.stoppedFor=0;c.controlTravel=0;c.controlLastT=c.t||0;c.queueLocked=false;c.pitState=null}
  const car=sc();if(car){car.active=false;car.stayOnTrack=false;car.inPit=false;car.v=car.vx=car.vz=0;car.pitF=safetyStandbyF();api.positionPit(car,car.pitF)}
 }
 function notice(text,seconds=4){state.notice=text;state.noticeUntil=now()+seconds}
 function trackTravel(c){const t=c.inPit?c.t:api.nearest(c.x,c.z).t;c.controlTravel+=delta(t,c.controlLastT);c.controlLastT=t;return c.controlTravel}
 function recordCollision(a,b,closingSpeed){
  if(closingSpeed/api.worldPerMeter()*3.6<12)return;
  for(const c of [a,b])if(c.category==='carros'&&!c.inPit)c.crashAt=now();
 }
 function deploy(incident){
  if(state.phase==='idle'){
   const order=[...api.cars].filter(c=>!c.inPit&&!c.retired).sort((a,b)=>b.progress-a.progress),leader=order[0];
   if(!leader)return;
   for(const c of api.cars){const t=c.inPit?c.t:api.nearest(c.x,c.z).t;c.controlTravel=leader.t-wrap(leader.t-t);c.controlLastT=t;c.queueLocked=false}
   state.order=order;state.ahead=order.slice(0,order.indexOf(api.player()));state.passed.clear();
   state.waveBy.clear();
   state.joining=new Set(api.cars.filter(c=>!c.retired));
   for(const c of order)if(leader.progress-c.progress>=1)state.waveBy.set(c,{passed:false,passTravel:null});
   state.phase='deploying';state.since=now();state.clearSince=null;state.queueHasFormed=false;
   Object.assign(sc(),{active:true,stayOnTrack:true,inPit:true,pitF:safetyStandbyF(),v:0,vx:0,vz:0,headlights:api.isNight()});api.positionPit(sc(),sc().pitF);
   notice('SAFETY CAR ACIONADO · Carro em chamas parado na pista',6);
   state.trackStartTravel=null;state.trackEnteredAt=null;
  }
  if(incident&&!state.incidents.has(incident))state.incidents.set(incident,now());
  for(const c of api.cars){c.forcedLimiter=!state.joining.has(c);limit(c)}
 }
 function holdAfterImpact(c){return !c.inPit&&now()-c.crashAt<2.5&&kmh(c)<3}
 function isStopped(c){return state.incidents.has(c)||holdAfterImpact(c)}
 function recoverIncidents(){
  for(const [c,since] of state.incidents){
   if(kmh(c)>5||(!api.onAsphalt(c)&&!c.damage?.engineBroken)){state.incidents.delete(c);c.crashAt=-Infinity;c.stoppedFor=0;continue}
   if(now()-since>=settings.recoverySeconds&&api.recover(c)){state.incidents.delete(c);c.crashAt=-Infinity;c.stoppedFor=0;c.queueLocked=false;state.order=state.order.filter(x=>x!==c);if(!c.retired){state.order.push(c);state.joining.add(c);c.forcedLimiter=false}state.waveBy.delete(c);state.ahead=state.ahead.filter(x=>x!==c);state.warning?.targets.delete(c);notice(c.retired?'MOTOR QUEBRADO · Veículo recolhido para fora da pista':c===api.player()?'VEÍCULO RECUPERADO · Retorne à fila':'Pista liberada pela equipe de apoio')}
  }
 }
 function approachSpeed(c,target,dt,acceleration=12){const old=c.v,maxChange=acceleration*api.worldPerMeter()*dt;c.v+=Math.max(-maxChange,Math.min(maxChange,target-c.v));c.v=Math.max(0,c.v);c.braking=c.v<old-.01;c.brakeIntensity=c.braking?1:0;return c.v}
 function raceLeader(){
  return state.order.filter(c=>!c.retired&&!c.inPit&&!isStopped(c)&&!state.waveBy.has(c))
   .reduce((first,c)=>!first||c.progress>first.progress?c:first,null);
 }
 function moveSafety(dt){
  const car=sc(),pit=api.pit();if(!car.active)return;
  if(['deploying','returning'].includes(state.phase)){
   const deploying=state.phase==='deploying';car.inPit=true;const v=approachSpeed(car,(deploying?settings.safetyPitExitKmh:45)/3.6*api.worldPerMeter(),dt,deploying?settings.safetyExitAcceleration:12);
   const end=state.phase==='deploying'?1:.45;car.pitF=Math.min(end,car.pitF+v*dt/pit.length);api.positionPit(car,car.pitF);
   if(car.pitF>=end){
    if(state.phase==='deploying'){
     car.inPit=false;car.t=wrap(pit.exitT);const leader=raceLeader()||api.player();
     car.controlTravel=leader.controlTravel+wrap(car.t-leader.t);
     state.returnTravel=car.controlTravel+(wrap(pit.entryT-car.t)||1);
     for(const c of state.waveBy.keys())c.controlTravel=car.controlTravel-wrap(car.t-c.t);
     car.v=settings.safetyCruiseKmh/3.6*api.worldPerMeter();state.trackStartTravel=car.controlTravel;state.trackEnteredAt=now();state.phase='active';
    }else{car.active=false;car.inPit=false;car.v=0;car.pitF=safetyStandbyF();api.positionPit(car,car.pitF);state.phase='restart';notice('SAFETY CAR NOS BOXES · Aguarde a bandeira verde',5)}
   }car.vx=Math.sin(car.angle)*car.v;car.vz=Math.cos(car.angle)*car.v;return;
  }
  if(!['active','inThisLap'].includes(state.phase))return;
  const remaining=state.returnTravel-car.controlTravel;
  if(state.phase==='active'&&remaining<=settings.recallNoticeLaps+dt*settings.safetyCruiseKmh/3.6*api.worldPerMeter()/length()){
   state.phase='inThisLap';car.stayOnTrack=false;notice('SAFETY CAR RECOLHE NESTA VOLTA · Flashes apagados',7);
  }
  const waiting=state.phase==='active'&&!queueCars().length&&now()-state.trackEnteredAt<settings.safetyWaitSeconds;
  const target=(waiting?settings.safetyWaitKmh:settings.safetyCruiseKmh)/3.6*api.worldPerMeter();
  const advance=approachSpeed(car,target,dt)*dt/length();
  car.controlTravel=Math.min(state.returnTravel,car.controlTravel+advance);car.t=wrap(car.controlTravel);Object.assign(car,api.at(car.t));car.vx=Math.sin(car.angle)*car.v;car.vz=Math.cos(car.angle)*car.v;
  if(state.phase==='inThisLap'&&car.controlTravel>=state.returnTravel){state.phase='returning';car.inPit=true;car.pitF=0;car.stayOnTrack=false;state.restartLeader=queueCars()[0]||raceLeader();state.restartLastT=state.restartLeader?.t;state.restartCrossed=false;api.positionPit(car,0)}
 }
 function waveByUpdates(){
  const car=sc();if(!car.active||car.inPit)return;
  for(const [c,wave] of state.waveBy){
   if(c.inPit||state.incidents.has(c))continue;
   if(!wave.passed&&c.controlTravel>car.controlTravel){wave.passed=true;wave.passTravel=c.controlTravel;notice(c===api.player()?'AUTORIZADO · Complete a volta e retorne ao fim da fila':'Retardatário autorizado a recuperar a volta',5)}
   const behind=wrap(car.controlTravel-c.controlTravel),front=queueCars().at(-1),target=(front?wrap(car.controlTravel-front.controlTravel):0)+gap()/length();
   if(wave.passed&&c.controlTravel-wave.passTravel>.8&&behind>Math.max(0,target-gap()/length()*.5)&&behind<target+gap()/length()*2){
    c.controlTravel=car.controlTravel-behind;c.controlLastT=wrap(c.controlTravel);c.queueLocked=false;
    const leader=api.cars.filter(c=>!c.retired).reduce((a,b)=>a.progress>b.progress?a:b,c);
    if(leader.progress-c.progress>=1){wave.passed=false;wave.passTravel=null;if(c===api.player())notice('Ainda há volta de atraso. Nova ultrapassagem do Safety Car autorizada.',6);continue}
    state.order=state.order.filter(other=>other!==c);state.order.push(c);
    state.waveBy.delete(c);state.ahead=state.ahead.filter(x=>x!==c);state.warning?.targets.delete(c);if(c===api.player())notice('VOLTA RECUPERADA · Retorne à sua posição na fila',6);
   }
  }
 }
 function queueCars(){return state.order.filter(c=>!c.inPit&&!c.retired&&!state.incidents.has(c)&&!state.waveBy.has(c)&&!state.joining.has(c))}
 function queueFormed(){
  const car=sc(),queue=queueCars();if(!car.active||car.inPit||!queue.length)return false;
  if([...state.joining].some(c=>!c.inPit&&!c.retired&&!state.incidents.has(c)&&!state.waveBy.has(c)))return false;
  let front=car;
  for(const c of queue){const distance=(front.controlTravel-c.controlTravel)*length();if(distance<=0||distance>gap()*6)return false;front=c}
  return queue.includes(api.player());
 }
 function updateAhead(){const order=state.order.filter(c=>!c.inPit&&!c.retired&&!state.incidents.has(c)&&!state.waveBy.has(c)),index=order.indexOf(api.player());state.ahead=index<0?[]:order.slice(0,index)}
 function collectCars(){
  const car=sc();if(!car.active||car.inPit)return;
  const candidates=[...state.joining].filter(c=>!c.inPit&&!c.retired&&!isStopped(c)&&!state.waveBy.has(c)).sort((a,b)=>wrap(car.t-a.t)-wrap(car.t-b.t));
  const leader=queueCars()[0]||raceLeader();
  for(const c of candidates){
   const behind=wrap(car.t-c.t),queue=queueCars(),front=queue.filter(other=>wrap(car.t-other.t)<behind).at(-1)||car,distance=wrap(front.t-c.t)*length();
   if(!queue.length&&c!==leader)continue;
   if(queue.length&&behind<wrap(car.t-queue[0].t))continue;
   if(distance<api.carLength()*.25||distance>gap()*4)continue;
   state.joining.delete(c);c.forcedLimiter=true;c.queueLocked=true;c.controlTravel=front.controlTravel-distance/length();c.controlLastT=c.t;
   state.order=state.order.filter(other=>other!==c);const index=state.order.findIndex(other=>queue.includes(other)&&wrap(car.t-other.t)>behind);state.order.splice(index<0?state.order.length:index,0,c);limit(c);
   if(c===api.player())notice('FILA DO SAFETY CAR · Pit Lane Limiter ativado: 80 km/h',5);
  }
  updateAhead();if(queueFormed())state.queueHasFormed=true;
 }
 function predecessor(c){const queue=queueCars(),index=queue.indexOf(c);return index>0?queue[index-1]:index===0&&sc().active&&!sc().inPit?sc():null}
 function aiPlan(c){
  if(c.inPit||isStopped(c))return {stop:true,lane:0,maxSpeed:0};
  if(!active())return null;
  const limit=settings.limitKmh/3.6*api.worldPerMeter();
  if(state.waveBy.has(c)&&sc().active&&!sc().inPit)return {lane:-api.laneSpacing(),maxSpeed:Infinity,waveBy:true};
  if(state.joining.has(c))return {lane:0,maxSpeed:Infinity,joining:true};
  const front=predecessor(c);if(!front)return {lane:0,maxSpeed:Math.min(limit,45/3.6*api.worldPerMeter())};
  let distance=(front.controlTravel-c.controlTravel)*length();if(distance<-gap()*2)distance+=length();
  if(distance>=0&&distance<gap()*6)c.queueLocked=true;
  return {lane:0,maxSpeed:limit,minSpeed:limit,front,queueSpeed:true};
 }
 function limit(c){if(!c.forcedLimiter&&!c.hazards&&!c.inPit)return;const max=settings.limitKmh/3.6*api.worldPerMeter();c.v=Math.max(-max,Math.min(max,c.v));const v=Math.hypot(c.vx,c.vz);if(v>max){c.vx*=max/v;c.vz*=max/v}}
 function guardQueue(){
  for(const c of api.cars){if(c===api.player()||c.inPit||!c.queueLocked||state.waveBy.has(c)||isStopped(c))continue;const front=predecessor(c);if(!front)continue;
   const maximum=front.controlTravel-gap()/length(),excess=c.controlTravel-maximum;
   if(excess>0&&excess<gap()*3/length()){api.placeOnTrack(c,maximum,0);c.controlTravel=maximum;c.controlLastT=wrap(maximum);c.v=Math.min(c.v,front.v);c.vx=Math.sin(c.angle)*c.v;c.vz=Math.cos(c.angle)*c.v}
  }
 }
 function checkOvertakes(){
  const p=api.player();
  if(active()&&!state.queueHasFormed&&!state.warning)return;
  if(active()&&state.queueHasFormed&&!p.inPit&&!(state.waveBy.has(p)&&sc().active&&!sc().inPit)){
   const joining=state.joining.has(p),targets=state.ahead.filter(c=>!c.inPit&&!state.incidents.has(c)&&!state.waveBy.has(c));
   if(!joining&&sc().active&&!sc().inPit)targets.push(sc());
   const stolen=targets.filter(c=>p.controlTravel>c.controlTravel+api.carLength()*.25/length()&&!state.passed.has(c));
   if(stolen.length&&!state.warning)state.warning={since:now(),targets:new Set(stolen)};
   if(state.warning)for(const c of stolen)state.warning.targets.add(c);
  }
  if(!state.warning)return;
  const targets=[...state.warning.targets].filter(c=>c===sc()?c.active&&!c.inPit:!c.retired&&!state.incidents.has(c));
  if(targets.every(c=>p.controlTravel<c.controlTravel-api.carLength()*.25/length())){state.warning=null;notice('POSIÇÃO DEVOLVIDA · Sem punição');return}
  if(now()-state.warning.since>=settings.returnSeconds){for(const c of state.warning.targets)state.passed.add(c);state.warning=null;state.penalties++;notice('PUNIÇÃO · Parada de 10 segundos nos boxes',8)}
 }
 function requestPit(){const c=api.player();if(!state.penalties||c.inPit||c.retired||c.damage?.engineBroken)return false;c.pitRequest=true;notice('BOXES SOLICITADOS · Siga até a entrada sinalizada',6);return true}
 function requestTyreChange(c,spec){if(c.inPit||c.retired||c.damage?.engineBroken)return false;c.tyreServiceRequest={type:spec.type,compound:spec.compound};c.pitRequest=true;if(c===api.player())notice('TROCA SOLICITADA · Dirija até a entrada dos boxes',6);return true}
 function pitExitClear(c,eta=0){const pit=api.pit(),traffic=[...api.cars];if(sc().active&&!sc().inPit)traffic.push(sc());return traffic.every(other=>{if(other===c||other.inPit)return true;const t=api.nearest(other.x,other.z).t,behind=wrap(pit.exitT-t)*length(),ahead=wrap(t-pit.exitT)*length();return behind>Math.max(0,other.v)*eta+gap()*1.6&&ahead>gap()*1.6})}
 function rejoinQueue(c){
  // A pit stop may legally change the order. Keep the order of cars that stayed on track.
  c.controlTravel+=delta(c.t,c.controlLastT);c.controlLastT=c.t;
  state.order=state.order.filter(other=>other!==c);
  const index=state.order.findIndex(other=>!other.inPit&&!state.incidents.has(other)&&other.controlTravel<c.controlTravel);
  state.order.splice(index<0?state.order.length:index,0,c);
  state.joining.add(c);c.forcedLimiter=false;
  updateAhead();
 }
 function updatePit(c,dt){
  if(c.retired||c.damage?.engineBroken){c.pitRequest=false;c.tyreServiceRequest=null;return}
  if(!c.inPit&&!c.pitRequest)return;
  const pit=api.pit(),individual=!!pit.forCar,route=individual?pit.forCar(c):pit,stopF=route.stopF??.45,mergeF=route.mergeF??.8,spacing=gap()/route.length;
  if(c.pitRequest&&!c.inPit&&Math.abs(delta(c.t,pit.entryT))<Math.max(.003,speed(c)*dt/length()*2)){
   if(!individual&&api.cars.some(other=>other!==c&&other.inPit&&other.pitState&&other.pitState.f<spacing))return;
   const penalty=c===api.player()&&state.penalties>0?settings.stopSeconds:0,tyreSpec=c.tyreServiceRequest?{...c.tyreServiceRequest}:null;
   if(!penalty&&!tyreSpec){c.pitRequest=false;return}
   c.inPit=true;c.pitRequest=false;c.pitState={f:0,stopF,mergeF,boxId:route.slot?.id,team:route.slot?.team,remaining:penalty||8,penaltyRemaining:penalty,tyreRemaining:tyreSpec?8:0,tyreSpec,tyresServed:false,served:false,mergeCleared:false,entryTravel:c.controlTravel,entryProgress:c.progress};c.queueLocked=false;
  }
  if(!c.inPit||!c.pitState)return;
  const stop=c.pitState,previous=stop.f;
  if(stop.served&&!stop.mergeCleared&&stop.f>=mergeF){const eta=route.length*(1-mergeF)/(60/3.6*api.worldPerMeter());if(pitExitClear(c,eta))stop.mergeCleared=true}
  if(stop.f>=stopF&&!stop.served){
   c.v=c.vx=c.vz=0;c.braking=true;c.brakeIntensity=1;let budget=dt;
   if(stop.penaltyRemaining>0){const spent=Math.min(budget,stop.penaltyRemaining);stop.penaltyRemaining=Math.max(0,stop.penaltyRemaining-spent);budget-=spent;if(stop.penaltyRemaining===0){state.penalties--;if(c===api.player())notice('PUNIÇÃO CUMPRIDA',5)}}
   if(stop.penaltyRemaining===0&&stop.tyreRemaining>0){const spent=Math.min(budget,stop.tyreRemaining);stop.tyreRemaining=Math.max(0,stop.tyreRemaining-spent);if(stop.tyreRemaining===0&&!stop.tyresServed){api.onTyreChange?.(c,stop.tyreSpec);stop.tyresServed=true;c.tyreServiceRequest=null;if(c===api.player())notice('PNEUS TROCADOS · Aguarde saída segura dos boxes',6)}}
   stop.remaining=stop.penaltyRemaining||stop.tyreRemaining;stop.served=stop.remaining===0;
  }
  else if(stop.f<1){let cap=stop.served?(stop.mergeCleared?1:mergeF):stopF;if(!individual)for(const other of api.cars)if(other!==c&&other.inPit&&other.pitState&&other.pitState.f>stop.f+.000001)cap=Math.min(cap,Math.max(stop.f,other.pitState.f-spacing));const serviceApproach=individual&&Math.abs(stop.f-stopF)*route.length<api.carLength()*1.3,velocity=(serviceApproach?12:60)/3.6*api.worldPerMeter();stop.f=Math.min(cap,stop.f+velocity*dt/route.length);c.v=stop.f>=cap&&cap<1?0:velocity;c.braking=c.v===0}
  api.positionPit(c,stop.f);c.vx=Math.sin(c.angle)*c.v;c.vz=Math.cos(c.angle)*c.v;
  if(stop.f!==previous){const t=wrap(pit.entryT+pit.span*stop.f);c.off=false;api.lapUpdate(c,{t,dist:0})}
  if(stop.f>=1){const exit=api.at(pit.exitT);if(pitExitClear(c)){c.inPit=false;c.pitState=null;Object.assign(c,exit);c.t=wrap(pit.exitT);c.queueLocked=false;if(active())rejoinQueue(c);else c.controlLastT=c.t;api.onPitExit(c)}else{c.v=c.vx=c.vz=0;c.braking=true}}
 }
 function beforeStep(dt){recoverIncidents();moveSafety(dt);for(const c of [...api.cars].sort((a,b)=>(b.pitState?.f||0)-(a.pitState?.f||0)))updatePit(c,dt)}
 function afterStep(dt){
  for(const c of api.cars){
   trackTravel(c);limit(c);
   // Em um engavetamento, só a pane que causa o incêndio gera um incidente.
   // Os carros bloqueados com tração podem seguir assim que houver espaço.
   if(!c.damage?.engineBroken||c.inPit||c.retired||kmh(c)>=3){c.stoppedFor=0;continue}
   if(state.incidents.has(c))continue;
   const onTrack=api.onAsphalt(c);
   if(c.stoppedOnTrack!==onTrack){c.stoppedOnTrack=onTrack;c.stoppedFor=0}
   c.stoppedFor+=dt;
   if(onTrack){
    if(c.stoppedFor>=settings.stoppedSeconds)deploy(c);
   }else if(c.stoppedFor>=settings.recoverySeconds&&api.recover(c))clearIncident(c);
  }
  if(active()){
   waveByUpdates();checkOvertakes();collectCars();guardQueue();
   if(state.incidents.size===0){if(state.clearSince===null)state.clearSince=now()}else state.clearSince=null;
   if(state.phase==='returning'||state.phase==='restart'){const leader=state.restartLeader;if(leader&&state.restartLastT>.8&&leader.t<.2)state.restartCrossed=true;if(leader)state.restartLastT=leader.t;if(state.phase==='restart'&&!state.incidents.size&&(!leader||leader.retired||leader.inPit||state.restartCrossed)){state.phase='idle';state.waveBy.clear();state.joining.clear();state.greenUntil=now()+6;for(const c of api.cars){c.forcedLimiter=false;c.queueLocked=false}notice('BANDEIRA VERDE · Corrida liberada',6)}}
  }else checkOvertakes();
 }
 function canFinish(c){return c!==api.player()||(!state.penalties&&!c.inPit&&!c.retired&&!c.damage?.engineBroken&&!state.warning)}
 function recoveryAge(c){
  if(state.incidents.has(c))return now()-state.incidents.get(c);
  return c.damage?.engineBroken&&c.off&&c.stoppedFor>0?c.stoppedFor:null;
 }
 function clearIncident(c){state.incidents.delete(c);c.crashAt=-Infinity;c.stoppedFor=0;c.queueLocked=false}
 function hud(){
  const p=api.player(),wave=state.waveBy.get(p),warning=state.warning;
  let title='',message='',timer='',tone='yellow';
  if(active()){title='SAFETY CAR · LIMITE 80 KM/H';const front=predecessor(p);message=front&&front!==sc()?'Fila única: siga o carro '+String(front.numberValue).padStart(2,'0')+'. Ultrapassagens proibidas.':'Siga o Safety Car em fila única. Ultrapassagens proibidas.';if(state.phase==='deploying')message='Safety Car saindo dos boxes. Reduza e forme fila única.';if(state.phase==='inThisLap'||state.phase==='returning')message='Flashes apagados: Safety Car recolhe aos boxes. Aguarde a bandeira verde.';if(state.phase==='restart')message='Safety Car nos boxes. Aguarde a passagem do líder pela linha de chegada.'}
  if(state.joining.has(p)&&active()&&!p.inPit){title='ALCANCE A FILA DO SAFETY CAR';message=state.phase==='deploying'?'Safety Car saindo dos boxes. Velocidade liberada até entrar na fila.':'Velocidade liberada para alcançar o fim da fila. O limitador de 80 km/h será ativado automaticamente ao se posicionar atrás.';if(['inThisLap','returning'].includes(state.phase)){title='SAFETY CAR RECOLHE AOS BOXES';message='Flashes apagados: Safety Car recolhe aos boxes. Velocidade liberada até alcançar a fila; aguarde a bandeira verde.'}if(state.phase==='restart'){title='RELARGADA · ALCANCE A FILA';message='Safety Car nos boxes. Alcance a fila e aguarde a bandeira verde.'}tone='blue'}
  if(state.phase==='active'&&!queueCars().length&&!p.inPit){
   const first=raceLeader();
   title='SAFETY CAR · AGUARDANDO O LÍDER';
   message=first===p?'Velocidade liberada até alcançar o Safety Car. Assuma a primeira posição da fila.':'Velocidade liberada até a formação da fila atrás do líder.';
  }
  if(wave&&sc().active&&!sc().inPit&&state.phase==='active'){title='ULTRAPASSAGEM AUTORIZADA';message=wave.passed?'Complete a volta e retorne à fila. Velocidade liberada até se posicionar atrás.':'Você tem volta de atraso: passe o Safety Car e recupere a volta. Velocidade liberada até retornar à fila.';tone='blue'}
  if(warning){title='DEVOLVA A POSIÇÃO';message='Ultrapassagem não autorizada. Reduza e devolva todas as posições ganhas.';timer=Math.max(0,settings.returnSeconds-(now()-warning.since)).toFixed(1)+' s';tone='red'}
  if(state.penalties&&!warning){title='PUNIÇÃO · PARADA DE 10 s';message=p.pitRequest?'Boxes solicitados. Siga até a entrada sinalizada.':'Pressione B ou toque em “Cumprir punição” para entrar nos boxes.';tone='red'}
  if(p.tyreServiceRequest&&!p.inPit&&!warning&&!state.penalties){title='TROCA DE PNEUS SOLICITADA';message='Siga até a entrada dos boxes para trocar os pneus.';tone='blue'}
  if(p.inPit&&p.pitState){const stop=p.pitState,penalty=stop.penaltyRemaining>0;title=penalty?'BOXES · PUNIÇÃO':stop.tyreSpec?'BOXES · TROCA DE PNEUS':'BOXES · PUNIÇÃO';message=stop.served?'Serviço concluído. Saindo do boxe e aguardando retorno seguro à pista.':stop.f<(stop.stopF??.45)?'Dirigindo até o seu boxe.':penalty?'Carro imobilizado para cumprir a punição.':'Trocando os quatro pneus.';timer=stop.f>=(stop.stopF??.45)&&!stop.served?stop.remaining.toFixed(1)+' s':'';tone=penalty?'red':'blue'}
  if(p.retired||p.damage?.engineBroken){title='MOTOR QUEBRADO · ABANDONO';message=p.retired?'Veículo recolhido. Reinicie para disputar uma nova corrida.':'Seu carro não pode continuar. Aguarde o recolhimento ou reinicie a corrida.';timer='';tone='red'}
  if(!title&&state.greenUntil>now()){title='BANDEIRA VERDE';message='Corrida liberada.';tone='green'}
  return {title,message,timer,tone,notice:state.noticeUntil>now()?state.notice:'',canRequestPit:state.penalties>0&&!p.inPit&&!p.pitRequest&&!p.retired&&!p.damage?.engineBroken};
 }
 function snapshot(){return {phase:state.phase,incidents:state.incidents.size,waveBy:[...state.waveBy.keys()].map(c=>c.index),queue:queueCars().map(c=>c.index),penalties:state.penalties,warningSeconds:state.warning?Math.max(0,settings.returnSeconds-now()+state.warning.since):null,safety:{active:sc()?.active,stayOnTrack:sc()?.stayOnTrack,inPit:sc()?.inPit,t:sc()?.t,laps:state.trackStartTravel===null?0:sc().controlTravel-state.trackStartTravel},pit:api.player().pitState?{...api.player().pitState}:null}}
 reset();
 return {reset,recordCollision,beforeStep,afterStep,aiPlan,limit,isStopped,isNeutralized:active,requestPit,requestTyreChange,canFinish,recoveryAge,clearIncident,hud,snapshot};
}
if(typeof module!=='undefined'&&module.exports)module.exports=createRaceControl;else root.createRaceControl=createRaceControl;
})(globalThis);
