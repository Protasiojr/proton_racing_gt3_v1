(()=>{'use strict';
const $=id=>document.getElementById(id),W=1672,H=941;
const GAME_SETTINGS_KEY='proton-racing-gt3-settings-v1';
function loadGameSettings(){try{const value=JSON.parse(localStorage.getItem(GAME_SETTINGS_KEY)||'{}');return value&&typeof value==='object'?value:{}}catch{return {}}}
let savedGameSettings=loadGameSettings();
const audio=createRaceAudio();
const sound={volume:Number.isFinite(savedGameSettings.sfxVolume)?THREE.MathUtils.clamp(savedGameSettings.sfxVolume,0,1):.6,
 muted:savedGameSettings.sfxMuted===true,turbo:savedGameSettings.sfxTurbo===true};
function syncSound(){
 audio.configure(sound);
 const off=sound.muted||!sound.volume;
 if(off)$('sfxPlay').textContent='Ouvir';
 $('soundBtn').firstElementChild.className=off?'bi bi-volume-mute-fill':'bi bi-volume-up-fill';
 $('soundToggle').textContent=off?'Som desligado':'Som ligado';
 for(const id of ['soundToggle','soundBtn']){
  $(id).setAttribute('aria-pressed',String(!off));
  $(id).title=(off?'Ligar':'Silenciar')+' efeitos sonoros (M)';
  $(id).setAttribute('aria-label',$(id).title);
 }
 $('sfxVolume').value=Math.round(sound.volume*100);
 $('sfxValue').textContent=$('sfxVolume').value+'%';
 $('sfxEngine').value=sound.turbo?'turbo':'gt';
}
function enableAudio(){
 if(sound.volume&&!sound.muted&&!audio.unlock())$('sfxHint').textContent='O navegador não conseguiu iniciar o áudio.';
}
function toggleSound(){
 sound.muted=!!sound.volume&&!sound.muted;
 if(!sound.volume)sound.volume=.6;
 syncSound();enableAudio();saveGameSettings();
}
function stopSound(){
 audio.stop();$('sfxPlay').textContent='Ouvir';
}
function updateSound(dt){
 if(document.hidden||!raceControl)return;
 audio.update(dt,{mode,storm,player,cars,safety:safetyCar,recoveryAge:raceControl.recoveryAge,drones:raceDrones?.drones||[],unit:worldPerMeter,
  throttle:!!(keys.w||keys.arrowup||keys.s||keys.arrowdown)&&!player.braking});
 const label=audio.preview?'Parar':'Ouvir';
 if($('sfxPlay').textContent!==label)$('sfxPlay').textContent=label;
}

function saveGameSettings(){try{localStorage.setItem(GAME_SETTINGS_KEY,JSON.stringify({sfxVolume:sound.volume,sfxMuted:sound.muted,sfxTurbo:sound.turbo,car:$('carSelect').value,number:$('carNumber').value.trim(),nickname:$('playerNickname').value.trim().slice(0,20),tyreType:$('tyreTypeSelect').value,tyreCompound:$('tyreCompoundSelect').value,weather:$('weatherSelect').value,track:selectedTrack,laps:$('lapSelect').value,time:$('timeSelect').value}))}catch{}}
const duskLampColor=new THREE.Color(0xffd09a),nightLampColor=new THREE.Color(0xd7e5ff),environmentLampColor=new THREE.Color();
let raceLaps=3;
const INTERLAGOS_ROUTE_URL=ASSETS['pista/track-aligned.json'];
const PROTON_PARK_ROUTE_URL=ASSETS['pista/proton-park-route.json'];
// Compensa a nova origem da camada do SVG v4, preservando o alinhamento da rota.
const PROTON_MAP_CROP={x:-118.763,y:-580.2589,width:36500,height:23000};
const PIT_TEAM_FILLS={'#cccccc':'white','#d4aa00':'darkyellow','#008000':'green','#3771c8':'blue','#aa0000':'red','#d45500':'orange','#8800aa':'purple','#00ccff':'cyan','#d400aa':'pink','#333333':'black','#0066ff':'redbull','#88aa00':'monster'};
const COMPETITOR_COLORS=['white','green','blue','red','black','orange','purple','cyan','pink','monster','redbull','darkyellow'],CARS_PER_COLOR=2,TOTAL_RACERS=COMPETITOR_COLORS.length*CARS_PER_COLOR;
const MINIMAP_COLORS={white:'#f4f4f4',green:'#55be35',blue:'#2878ed',red:'#ed3434',black:'#171a20',orange:'#ff8a24',purple:'#a35bd9',cyan:'#39dce5',pink:'#f279bd',monster:'#83ba23',redbull:'#192c64',darkyellow:'#ba940c'};
const SUPPORT_VEHICLES=[
 {id:'safety',category:'carros_apio',name:'Safety Car',file:'Porsche GT3 RS - Safety Car com Giroflex.png',role:'Controle e neutralização da corrida'},
 {id:'tow',category:'carros_apio',name:'Caminhão de reboque',file:'Caminhao Reboque Muck - Topdown.png',role:'Remoção de veículos'},
 {id:'medical',category:'carros_apio',name:'Van médica',file:'Van Medica - Topdown.png',role:'Atendimento médico'},
 {id:'medicalWhite',category:'carros_apio',name:'Van médica branca',file:'Van Medica Branca - Topdown.png',role:'Atendimento médico'}
];
for(const v of SUPPORT_VEHICLES){const key='apoio/'+v.file;if(!ASSETS[key])ASSETS[key]='./assets/veiculos_apoio/'+v.file}
const REDBULL_MODEL='modelos/porsche-redbull.glb',REDBULL_PREVIEW='modelos/porsche-redbull-preview.png';
ASSETS[REDBULL_MODEL]??='./assets/carros/porsche-redbull-uv/porsche-911-gt3-redbull.glb';
ASSETS[REDBULL_PREVIEW]??='./assets/carros/porsche-redbull-uv/porsche-redbull-preview.png';
let playerCarModel;
const selectedTeam=()=> $('carSelect').value==='redbull3d'?'redbull':$('carSelect').value;
const TYRE_IMAGE='pneus/Pneu Proton GT3 Aro Dourado - Topdown.png';if(!ASSETS[TYRE_IMAGE])ASSETS[TYRE_IMAGE]='./assets/'+TYRE_IMAGE;
const PIT_WAND='pitstop/bastao-pitstop-preto-vertical.png';
ASSETS[PIT_WAND]??='./assets/'+PIT_WAND;
const PIT_ENTRY_WAND='pitstop/bastao-pitstop-preto-sem-luzes-vertical.png';
ASSETS[PIT_ENTRY_WAND]??='./assets/'+PIT_ENTRY_WAND;
let wandMaps,entryWandMaps;
const CONE_IMAGES=['pista/cone-laranja-branco-isometrico.png','pista/cone-preto-amarelo-isometrico.png'];for(const name of CONE_IMAGES)if(!ASSETS[name])ASSETS[name]='./assets/'+name;
const DRONE_IMAGES={white:'drones/drone-branco-helices-alta-velocidade.gif',black:'drones/drone-preto-helices-alta-velocidade.gif'};for(const name of Object.values(DRONE_IMAGES))if(!ASSETS[name])ASSETS[name]='./assets/'+name;
let raceDrones,droneLayer,droneVisuals=[];
let protonKerbMask,coneGroups=[],trackWalls=null;
let coneShadowTexture;
const coneLighting={direction:new THREE.Vector2(-2,-3).normalize(),color:new THREE.Color(1,1,1),direct:.65,shadowOpacity:.32,shadowLength:1,night:0};
const TRACK_MAP_SCALE={modular:1,interlagos:1,protonPark:1.92};
let raceControl,damageSystem,tyreSystem,safetyCar,pitLane,pitMeshes=[],tyreDialogAutoResume=false,minimapZoom=1,minimapHover=null;
const litCars=()=>safetyCar?[...cars,safetyCar]:cars;
const keys={},textures={},cars=[];let renderer,scene,camera,player,map,surfaceMask,shadowTexture,baseMesh,mode='loading',elapsed=0,countdown=0,best=Infinity,lapStart=0,overview=false,selectedTrack='protonPark',activeMapScale=1,trackMaps={},trackRoutes={},coneTextures=[],trackCones=[];
// Keep the cars, track width, and passing lanes in the same enlarged proportion.
const SIZE_SCALE=1.728,CAR_SCALE=.64*SIZE_SCALE,BODY_HALF_WIDTH=5.25*CAR_SCALE,BODY_HALF_LENGTH=12.7*CAR_SCALE,NUMBER_SIZE=2.4*SIZE_SCALE,ROOF_OFFSET=2.5*SIZE_SCALE;
const LANE_SPACING=9.4*SIZE_SCALE,PASSING_LANES=[-LANE_SPACING,0,LANE_SPACING],BODY_DIAMETER=2*Math.hypot(BODY_HALF_WIDTH,BODY_HALF_LENGTH);
let rainEffects,storm;
let effects,brakeGlowTexture,brakeCoreTexture,headlightBeamTexture,brokenLampTexture,contacts=0,trackLightSprites=[];
const PIT_LIMIT_KMH=80;
let night=false,lightClock=0,environmentTime=0,raceTimeOfDay='day';
function enforcePitLimiter(c){if(raceControl){raceControl.limit(c);return}if(c!==player||!c.hazards)return;const limit=PIT_LIMIT_KMH/3.6*worldPerMeter;c.v=THREE.MathUtils.clamp(c.v,-limit,limit);const speed=Math.hypot(c.vx,c.vz);if(speed>limit){c.vx*=limit/speed;c.vz*=limit/speed}}
function toggleHeadlights(){if(!player||!['race','pause','countdown'].includes(mode))return;player.headlights=!player.headlights;pose(player);hud()}
function toggleHazards(){if(!player||player.forcedLimiter||!['race','pause','countdown'].includes(mode))return;player.hazards=!player.hazards;enforcePitLimiter(player);pose(player);hud()}
function setNight(value){night=value;for(const c of litCars())c.headlights=night}
function updatePitLighting(){if(baseMesh)for(const mesh of pitMeshes)if(mesh.userData.baseColor)mesh.material.color.copy(mesh.userData.baseColor).multiply(baseMesh.material.color)}
function rebuildTrackLights(){for(const item of trackLightSprites){scene.remove(item.pool);scene.remove(item.source);item.pool.material.dispose();item.source.material.dispose()}trackLightSprites=[];if(!scene||!brakeGlowTexture)return;const count=selectedTrack==='protonPark'?24:18,scale=activeMapScale,offset=(selectedTrack==='protonPark'?52:68)*scale,poolOffset=(selectedTrack==='protonPark'?18:28)*scale;for(let i=0;i<count;i++){const side=i%2?1:-1,t=(i+.35)/count,p=at(t,side*offset),poolPoint=at(t,side*poolOffset),pool=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color:0xffd9a4,opacity:0,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending})),source=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color:0xfff3d2,opacity:0,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));pool.scale.set(150*scale,150*scale,1);pool.position.set(poolPoint.x,.8,poolPoint.z);pool.renderOrder=3;source.scale.set(10*scale,10*scale,1);source.position.set(p.x,1.1,p.z);source.renderOrder=4;scene.add(pool);scene.add(source);trackLightSprites.push({pool,source})}}
function updateTrackLighting(dusk,nightAmount){const level=dusk*.12+nightAmount*.24;environmentLampColor.copy(duskLampColor).lerp(nightLampColor,nightAmount);for(const item of trackLightSprites){item.pool.visible=item.source.visible=level>.001;item.pool.material.opacity=level;item.source.material.opacity=Math.min(.62,level*2.1);item.pool.material.color.copy(environmentLampColor);item.source.material.color.setHex(nightAmount>.5?0xeaf2ff:0xffedc6)}}
function updateEnvironment(dt){environmentTime+=dt;const transition=raceTimeOfDay==='night'?1:raceTimeOfDay==='dusk'?THREE.MathUtils.clamp(environmentTime/60,0,1):0;if(raceTimeOfDay==='dusk'&&environmentTime>=60&&!night)setNight(true);const dusk=raceTimeOfDay==='dusk'?1-transition:0,nightTint=transition,duskColor=raceTimeOfDay==='day'&&trackWalls?[1,1,1]:[1,.78,.60],nightColor=[.50,.58,.72],tint=[0,1,2].map(i=>duskColor[i]+(nightColor[i]-duskColor[i])*nightTint),rain=tyreSystem?.weather==='rain',rainTint=rain?[.76,.83,.9]:tyreSystem?.weather==='cloudy'?[.82,.87,.94]:[1,1,1];
 const contrast=1-(100-trackConditions(tyreSystem?.weather||'sun').visibility)*.0025;
 renderer.domElement.style.filter=contrast===1?'':'contrast('+contrast+')';baseMesh.material.color.setRGB(tint[0]*rainTint[0],tint[1]*rainTint[1],tint[2]*rainTint[2]);scene.background.setRGB(.11*tint[0],.15*tint[1],.13*tint[2]);for(const c of litCars()){const carTint=[1-(1-.76)*nightTint,1-(1-.82)*nightTint,1-(1-.94)*nightTint];c.sprite.material.color.setRGB(carTint[0]*(rain?.9:1),carTint[1]*(rain?.94:1),carTint[2])}updateTrackLighting(dusk,nightTint);
 // Rotate the sun towards the horizon as dusk progresses.
 const azimuth=Math.atan2(-3,-2)-(trackWalls&&raceTimeOfDay==='dusk' ? .65+.85*transition : 0);
 coneLighting.direction.set(Math.cos(azimuth),Math.sin(azimuth));
 updateConeLighting(dusk,nightTint,rain);
 trackWalls?.lighting(coneLighting.direction,baseMesh.material.color,dusk,nightTint,rain);
}
// Pixel coordinates follow the photographed track anti-clockwise: Senna S first.
const MODULAR_POINTS=[[245,198],[520,198],[520,400],[600,480],[660,480],[800,480],[800,172],[1235,172],[1340,172],[1432,200],[1510,270],[1535,320],[1510,370],[1432,440],[1340,468],[1235,468],[1165,468],[1165,330],[1000,330],[1000,685],[1430,685],[1430,820],[690,820],[690,600],[245,600]];
const TRACK_CURVE_POINTS=[[245,198],[520,198],[520,400],[600,480],[800,480],[800,172],[1165,468],[1165,330],[1000,330],[1000,685],[1430,685],[1430,820],[690,820],[690,600],[245,600]],TRACK_LONG_STRAIGHT={from:[800,172],to:[1235,172],segments:3},TRACK_SHORT_STRAIGHTS=[{from:[520,198],to:[520,400]},{from:[1165,468],to:[1165,330]}],TRACK_RETURN={center:[1435,320],size:400,rotation:Math.PI/2};
let points=MODULAR_POINTS,curve,length,worldPerMeter,samples,routeStart=0,protonParkLayout;const N=1600;
function routePoint(t){return curve.getPointAt((t+routeStart+1)%1)}
function setRoute(routePoints,scale=activeMapScale){points=routePoints;curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3((x-W/2)*scale,0,(z-H/2)*scale)),true,'centripetal');curve.arcLengthDivisions=4000;length=curve.getLength();worldPerMeter=length/4309;routeStart=0;
 if(selectedTrack==='protonPark'&&protonParkLayout){const f=protonParkLayout.finish,x=(f.x-W/2)*scale,z=(f.y-H/2)*scale;for(let i=0;i<4000;i++){let lo=i/4000,hi=(i+1)/4000;const a=curve.getPointAt(lo),b=curve.getPointAt(hi);if(a.x<=x&&b.x>=x&&Math.abs(a.z-z)<f.halfWidth*scale){for(let j=0;j<24;j++){const mid=(lo+hi)/2;if(curve.getPointAt(mid).x<x)lo=mid;else hi=mid}routeStart=(lo+hi)/2;break}}}
 samples=Array.from({length:N},(_,i)=>routePoint(i/N))}
setRoute(MODULAR_POINTS);
function createTrackMap(pieces){const [rightCurve,leftCurve,straight,returnPiece]=pieces,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');
 const grassTile=document.createElement('canvas');grassTile.width=256;grassTile.height=192;const grassCtx=grassTile.getContext('2d');grassCtx.drawImage(leftCurve,0,0,1280,180,0,0,256,64);grassCtx.drawImage(rightCurve,0,0,1280,180,0,64,256,64);grassCtx.drawImage(returnPiece,0,0,1280,180,0,128,256,64);ctx.fillStyle='#4e7d36';ctx.fillRect(0,0,W,H);ctx.globalAlpha=.88;ctx.fillStyle=ctx.createPattern(grassTile,'repeat');ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;
 const asphaltTile=document.createElement('canvas');asphaltTile.width=256;asphaltTile.height=76;asphaltTile.getContext('2d').drawImage(straight,130,260,1020,300,0,0,256,76);const asphaltPattern=ctx.createPattern(asphaltTile,'repeat');
 const drawBlock=(img,x,y,size,angle=0,straightBlock=false)=>{ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=.92;const shift=straightBlock?size*.183:0;ctx.drawImage(img,-size/2,-size/2+shift,size,size);ctx.restore();ctx.globalAlpha=1};
 for(let i=0;i<TRACK_CURVE_POINTS.length;i++){const [x,y]=TRACK_CURVE_POINTS[i],index=points.findIndex(p=>p[0]===x&&p[1]===y),prev=points[(index-1+points.length)%points.length],next=points[(index+1)%points.length],incoming=Math.atan2(y-prev[1],x-prev[0]),cross=(x-prev[0])*(next[1]-y)-(y-prev[1])*(next[0]-x),img=cross>0?rightCurve:leftCurve;drawBlock(img,x,y,214,incoming-Math.PI/2)}
 const [rx,ry]=TRACK_RETURN.center;drawBlock(returnPiece,rx,ry,TRACK_RETURN.size,TRACK_RETURN.rotation);
 const long=TRACK_LONG_STRAIGHT,dx=long.to[0]-long.from[0],dy=long.to[1]-long.from[1],angle=Math.atan2(dy,dx);for(let i=0;i<long.segments;i++){const t=(i+.5)/long.segments;drawBlock(straight,long.from[0]+dx*t,long.from[1]+dy*t,190,angle,true)}
 for(const segment of TRACK_SHORT_STRAIGHTS){const sx=(segment.from[0]+segment.to[0])/2,sy=(segment.from[1]+segment.to[1])/2;drawBlock(straight,sx,sy,176,Math.atan2(segment.to[1]-segment.from[1],segment.to[0]-segment.from[0]),true)}
 const route=()=>{ctx.beginPath();samples.forEach((p,i)=>i?ctx.lineTo(p.x/activeMapScale+W/2,p.z/activeMapScale+H/2):ctx.moveTo(p.x/activeMapScale+W/2,p.z/activeMapScale+H/2));ctx.closePath()};ctx.lineCap='round';ctx.lineJoin='round';route();ctx.setLineDash([]);ctx.lineWidth=112*SIZE_SCALE;ctx.strokeStyle='#e9e7df';ctx.stroke();ctx.lineWidth=106*SIZE_SCALE;ctx.setLineDash([25*SIZE_SCALE,25*SIZE_SCALE]);ctx.lineDashOffset=0;ctx.strokeStyle='#c92f34';ctx.stroke();ctx.lineDashOffset=25*SIZE_SCALE;ctx.strokeStyle='#f1eee5';ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=84*SIZE_SCALE;ctx.strokeStyle=asphaltPattern;ctx.stroke();ctx.globalAlpha=.18;ctx.lineWidth=78*SIZE_SCALE;ctx.strokeStyle='#25292a';ctx.stroke();ctx.globalAlpha=1;
 ctx.save();ctx.translate(245,280);ctx.fillStyle='#f4f4ee';ctx.fillRect(-50,-5,100,10);for(let i=0;i<10;i+=2){ctx.fillStyle='#262a2c';ctx.fillRect(-50+i*10,-5,10,10);ctx.fillRect(-50+(i+1)*10,-5,10,10)}ctx.restore();return canvas}
function readProtonParkLayout(svg){
 // Map the SVG markings through their ancestor transforms and the same crop as the texture.
 const project=(node,x,y)=>{for(let el=node;el&&el!==svg;el=el.parentElement){const transforms=[...(el.getAttribute('transform')||'').matchAll(/(translate|scale|rotate|matrix)\(([^)]+)\)/g)].reverse();for(const [,type,args] of transforms){const a=args.trim().split(/[\s,]+/).map(Number);if(type==='translate'){x+=a[0];y+=a[1]||0}else if(type==='scale'){x*=a[0];y*=a[1]??a[0]}else if(type==='rotate'){const r=a[0]*Math.PI/180,cx=a[1]||0,cy=a[2]||0,dx=x-cx,dy=y-cy;x=cx+dx*Math.cos(r)-dy*Math.sin(r);y=cy+dx*Math.sin(r)+dy*Math.cos(r)}else{const px=x;x=a[0]*x+a[2]*y+a[4];y=a[1]*px+a[3]*y+a[5]}}}return {x:(x-PROTON_MAP_CROP.x)/PROTON_MAP_CROP.width*W,y:(y-PROTON_MAP_CROP.y)/PROTON_MAP_CROP.height*H}};
 const squares=[...svg.querySelectorAll('rect')].filter(el=>+el.getAttribute('width')<100&&Math.abs(+el.getAttribute('width')-+el.getAttribute('height'))<.01&&/fill:#(?:000000|ffffff);/.test(el.getAttribute('style')||''));
 if(!squares.length)throw Error('Faixa quadriculada do Proton Park não encontrada');
 const corners=squares.flatMap(el=>{const x=+el.getAttribute('x'),y=+el.getAttribute('y'),w=+el.getAttribute('width'),h=+el.getAttribute('height');return [project(el,x,y),project(el,x+w,y+h)]});
 const minX=Math.min(...corners.map(p=>p.x)),maxX=Math.max(...corners.map(p=>p.x)),minY=Math.min(...corners.map(p=>p.y)),maxY=Math.max(...corners.map(p=>p.y));
 const grid=[...svg.querySelectorAll('path')].flatMap(el=>{const m=(el.getAttribute('d')||'').match(/^m\s+([-\d.]+),([-\d.]+)\s+h\s+([-\d.]+)\s+v\s+([-\d.]+)\s+h\s+([-\d.]+)\s*$/);if(!m||+m[3]<=0||+m[4]<=0||Math.abs(+m[3]+ +m[5])>.01)return [];const p=project(el,+m[1]+ +m[3],+m[2]+ +m[4]/2);return [{...p,id:el.id}]});
 grid.sort((a,b)=>b.x-a.x);
 if(grid.length<TOTAL_RACERS)throw Error('Colchetes insuficientes no grid do Proton Park');
 const samplePath=(node,count=12)=>{const length=node.getTotalLength();return Array.from({length:count+1},(_,i)=>{const p=node.getPointAtLength(length*i/count);return project(node,p.x,p.y)})};
 const bounds=points=>{const x1=Math.min(...points.map(p=>p.x)),x2=Math.max(...points.map(p=>p.x)),y1=Math.min(...points.map(p=>p.y)),y2=Math.max(...points.map(p=>p.y));return {x:(x1+x2)/2,y:(y1+y2)/2,x1,x2,y1,y2,width:x2-x1,height:y2-y1}};
 const colored=[...svg.querySelectorAll('rect')].flatMap(node=>{const fill=(node.getAttribute('style')||'').match(/(?:^|;)fill:(#[a-f\d]{6});/i)?.[1]?.toLowerCase(),team=PIT_TEAM_FILLS[fill],w=+node.getAttribute('width'),h=+node.getAttribute('height');if(!team||w<300||w>450||h<400||h>550)return [];const x=+node.getAttribute('x'),y=+node.getAttribute('y');return [{id:node.id,team,fill,...bounds([project(node,x,y),project(node,x+w,y+h)])}]});
 const slots=[...svg.querySelectorAll('g')].flatMap(group=>{const paths=[...group.children];if(paths.length!==4||!paths.every(p=>p.localName==='path'&&/stroke:#ffffff;/.test(p.getAttribute('style')||'')&&/\sv\s/.test(p.getAttribute('d')||'')))return [];const box=bounds(paths.flatMap(p=>samplePath(p,4))),color=colored.find(r=>box.x>r.x1&&box.x<r.x2&&box.y>r.y1&&box.y<r.y2);return color?[{...box,exitX:color.x2,backY:color.y1,id:group.id,team:color.team,fill:color.fill}]:[]}).sort((a,b)=>a.x-b.x);
 // Paired narrow pink guides identify the actual bars, separately from stall borders.
 const barPairs=[...svg.querySelectorAll('g')].flatMap(group=>{
  const paths=[...group.children];
  if(paths.length!==2||!paths.every(p=>p.localName==='path'&&/stroke:#ff00ff;/.test(p.getAttribute('style')||'')&&parseFloat(p.style.strokeWidth)===10))return [];
  const marks=paths.map(p=>({...bounds(samplePath(p,1)),id:p.id,node:p})).sort((a,b)=>a.x-b.x);
  return [{marks,x:(marks[0].x+marks[1].x)/2}];
 }).sort((a,b)=>a.x-b.x);
 if(barPairs.length!==slots.length)throw Error('Confira os 24 pares de linhas rosa dos boxes');
 slots.forEach((slot,i)=>{
  const pair=barPairs[i];
  if(pair.marks[0].x>=slot.x1||pair.marks[1].x<=slot.x2)throw Error('Linhas rosa fora do colchete do boxe');
  for(const [index,key] of [[0,'entryBar'],[1,'exitBar']]){
   const {node,...mark}=pair.marks[index];
   slot[key]=mark;
   // The raster map must not leave a colored fringe around the raised asset.
   node.style.stroke='none';
  }
 });
 const road=svg.querySelector('#path189'),divider=[...svg.querySelectorAll('path')].find(p=>/stroke:#2a7fff;/.test(p.getAttribute('style')||'')&&/stroke-dasharray:(?!none)/.test(p.getAttribute('style')||''));
 if(!road||!divider||slots.length!==TOTAL_RACERS||COMPETITOR_COLORS.some(team=>slots.filter(s=>s.team===team).length!==CARS_PER_COLOR))throw Error('Boxes do Proton Park: confira o traçado, a faixa e os 24 colchetes coloridos');
 const roadPoints=samplePath(road,80),dividerPoints=samplePath(divider,1);
 return {walls:readWallPaths(svg,project,slots),finish:{x:(minX+maxX)/2,y:(minY+maxY)/2,halfWidth:(maxY-minY)/2},grid,pit:{road:roadPoints,divider:dividerPoints,slots}};
}
async function createProtonParkMap(svgText){
 const width=Math.min(8192,renderer.capabilities.maxTextureSize),height=Math.round(width*H/W);
 // Render the vector crop directly at the texture resolution, avoiding an oversized intermediate image.
 const doc=new DOMParser().parseFromString(svgText,'image/svg+xml'),svg=doc.documentElement;
 protonParkLayout=readProtonParkLayout(svg);
 svg.setAttribute('viewBox',[PROTON_MAP_CROP.x,PROTON_MAP_CROP.y,PROTON_MAP_CROP.width,PROTON_MAP_CROP.height].join(' '));svg.setAttribute('width',width);svg.setAttribute('height',height);svg.setAttribute('preserveAspectRatio','none');
 const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Falha ao renderizar Proton Park'));image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))});
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(img,0,0,width,height);
 // Preserve the SVG transforms and both painted kerb outlines, excluding track markings.
 const kerbs=svg.cloneNode(true);for(const el of [...kerbs.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,text,image')]){const style=el.getAttribute('style')||'';if(el.tagName==='path'&&/stroke-width:60;/.test(style)&&/stroke:#(?:ffffff|dc0000);/.test(style))el.setAttribute('style','fill:none;stroke:#ffffff;stroke-width:60;stroke-linecap:square;stroke-linejoin:miter');else el.remove()}
 kerbs.setAttribute('width',W*2);kerbs.setAttribute('height',H*2);const kerbImage=new Image();kerbImage.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(kerbs));await kerbImage.decode();const maskCanvas=document.createElement('canvas');maskCanvas.width=W*2;maskCanvas.height=H*2;const maskCtx=maskCanvas.getContext('2d');maskCtx.drawImage(kerbImage,0,0);const rgba=maskCtx.getImageData(0,0,W*2,H*2).data;protonKerbMask=new Uint8Array(W*H*4);for(let i=0;i<protonKerbMask.length;i++)protonKerbMask[i]=rgba[i*4+3]>20?1:0;return canvas;
}
function at(t,lane=0){t=(t%1+1)%1;const p=routePoint(t),v=curve.getTangentAt((t+routeStart)%1);return {x:p.x-v.z*lane,z:p.z+v.x*lane,angle:Math.atan2(v.x,v.z)}}
function nearest(x,z){let d=Infinity,index=0;for(let i=0;i<N;i++){let q=(x-samples[i].x)**2+(z-samples[i].z)**2;if(q<d){d=q;index=i}}return {t:index/N,dist:Math.sqrt(d),p:samples[index]}}
function rebuildTrackCones(){
 for(const cone of trackCones)for(const part of [cone.sprite,cone.shadow,cone.contactShadow]){scene.remove(part);part.material.dispose()}trackCones=[];coneGroups=[];if(!scene||coneTextures.length!==2||!curve)return;
 const raster=document.createElement('canvas');raster.width=W*2;raster.height=H*2;const ctx=raster.getContext('2d');ctx.drawImage(map,0,0,raster.width,raster.height);const pixels=selectedTrack==='protonPark'?null:ctx.getImageData(0,0,raster.width,raster.height).data;
 const kerbAt=(x,z)=>{const px=Math.round((x/activeMapScale+W/2)*2),py=Math.round((z/activeMapScale+H/2)*2);if(px<0||py<0||px>=W*2||py>=H*2)return false;const i=py*W*2+px;if(selectedTrack==='protonPark')return !!protonKerbMask[i];const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2];return r>130&&r>g*1.6&&r>b*1.5||Math.min(r,g,b)>215};
 const coneWidth=13*CAR_SCALE*.3,coneHeight=19*CAR_SCALE*.3;
 // Locate the actual painted edge along the inward normal, instead of assuming a track width.
 const placement=(t,sign)=>{const base=at(t),nx=Math.cos(base.angle)*sign,nz=-Math.sin(base.angle)*sign,step=.25*activeMapScale;let edge=null;
  for(let offset=2*activeMapScale;offset<100*activeMapScale;offset+=step){if(kerbAt(base.x+nx*offset,base.z+nz*offset)){edge=offset;while(offset<100*activeMapScale&&kerbAt(base.x+nx*offset,base.z+nz*offset)){edge=offset;offset+=step}break}}
  if(edge===null)return null;
  const extent=Math.abs(nx)*coneWidth/2+Math.abs(nz)*coneHeight/2;
  for(let offset=edge+extent+.3*activeMapScale;offset<edge+extent+12*activeMapScale;offset+=step){const x=base.x+nx*offset,z=base.z+nz*offset;let clear=true;for(let dx=-coneWidth/2;dx<=coneWidth/2+.01;dx+=coneWidth/8)for(let dz=-coneHeight/2;dz<=coneHeight/2+.01;dz+=coneHeight/10)if(kerbAt(x+dx,z+dz))clear=false;if(clear&&!asphaltAt(x,z))return {x,z,t,edge,offset}}
  return null;
 };
 // Smooth the sampled heading so tiny spline changes do not split a single curve.
 const headings=Array.from({length:N},(_,i)=>{const a=routePoint((i-6+N)/N),b=routePoint((i+6)/N);return Math.atan2(b.x-a.x,b.z-a.z)}),turns=headings.map((angle,i)=>Math.atan2(Math.sin(headings[(i+1)%N]-angle),Math.cos(headings[(i+1)%N]-angle))),signs=turns.map(v=>Math.abs(v)<.0003?0:Math.sign(v));
 for(let i=0;i<N;i++)if(!signs[i]){let before=0,after=0;for(let d=1;d<=6;d++)if(signs[(i-d+N)%N]){before=signs[(i-d+N)%N];break}for(let d=1;d<=6;d++)if(signs[(i+d)%N]){after=signs[(i+d)%N];break}if(before===after)signs[i]=before}
 let start=signs.findIndex((value,i)=>value!==signs[(i+N-1)%N]);if(start<0)start=0;const runs=[];let run=null;
 for(let step=0;step<N;step++){const i=(start+step)%N,sign=signs[i];if(!sign){if(run)runs.push(run);run=null;continue}if(!run||run.sign!==sign){if(run)runs.push(run);run={sign,indices:[],turn:0}}run.indices.push(i);run.turn+=Math.abs(turns[i])}if(run)runs.push(run);
 for(const bend of runs){const arcLength=bend.indices.length*length/N/activeMapScale;if(bend.turn<.4||arcLength<25)continue;const radius=arcLength/bend.turn,tight=radius<120,count=tight?3:5,candidates=[];
  for(let j=0;j<bend.indices.length;j+=2){const p=placement(bend.indices[j]/N,bend.sign);if(p)candidates.push(p)}if(candidates.length<count)continue;
  const group={type:tight?'closed':'long',count,radius,sign:bend.sign,cones:[]};
  for(let n=0;n<count;n++){const p=candidates[Math.floor((n+.5)/count*candidates.length)],sprite=new THREE.Sprite(createConeMaterial(coneTextures[tight?0:1]));sprite.scale.set(coneWidth,coneHeight,1);sprite.position.set(p.x,1.35,p.z);sprite.renderOrder=12;scene.add(sprite);const cone={sprite,x:p.x,z:p.z,vx:0,vz:0,spin:0,angle:0,homeX:p.x,homeZ:p.z,collidable:true,knocked:false,lean:0,tipSpeed:0,fallAngle:0,radius:1.5*CAR_SCALE,t:p.t,edge:p.edge,offset:p.offset};addConeShadows(cone);poseCone(cone);trackCones.push(cone);group.cones.push(cone)}coneGroups.push(group);
 }
}
function createConeMaterial(texture){
 const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
 const uniforms={coneLight:{value:new THREE.Vector2()},coneDirect:{value:coneLighting.direct}};material.userData.coneLight=uniforms;
 material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);shader.fragmentShader='uniform vec2 coneLight; uniform float coneDirect;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec3 coneNormal=normalize(vec3((vUv.x-.5)*1.6,(vUv.y-.5)*.8,.75)); vec3 coneSource=normalize(vec3(coneLight,.8)); diffuseColor.rgb*=mix(1.0,.60+.50*max(dot(coneNormal,coneSource),0.0),coneDirect);')};
 material.customProgramCacheKey=()=> 'cone-directional-light-v1';return material;
}
function addConeShadows(cone){
 if(!coneShadowTexture){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,5,64,64,62);gradient.addColorStop(0,'rgba(255,255,255,.9)');gradient.addColorStop(.4,'rgba(255,255,255,.65)');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);coneShadowTexture=new THREE.CanvasTexture(canvas)}
 for(const key of ['shadow','contactShadow']){const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:coneShadowTexture,color:0x000000,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));sprite.renderOrder=key==='shadow'?2:3;scene.add(sprite);cone[key]=sprite}
}
function updateConeLighting(dusk,nightAmount,rain){
 coneLighting.color.setRGB((1-.24*nightAmount)*(rain?.9:1),(1-.18*nightAmount)*(rain?.94:1)*(1-.08*dusk),1-.06*nightAmount-.14*dusk);
 coneLighting.direct=(rain?.32:.65)*(1-nightAmount*.6);coneLighting.shadowOpacity=(rain?.16:.32)*(1-nightAmount*.6);coneLighting.shadowLength=1+dusk*.7;coneLighting.night=nightAmount;
 for(const cone of trackCones)poseCone(cone);
}
function poseCone(cone){
 const fallen=Math.sin(cone.lean||0),upright=13*CAR_SCALE*.3,height=19*CAR_SCALE*.3;
 cone.sprite.scale.set(upright*(1+fallen*.35),height*(1-fallen*.48),1);
 cone.sprite.material.rotation=cone.angle+(cone.fallAngle||0)*fallen;
 cone.sprite.position.set(cone.x,cone.knocked?.42:1.35,cone.z);
 if(!cone.shadow)return;
 // Cones, vehicles and track barriers share the same daytime light direction.
 let lx=coneLighting.direction.x,lz=coneLighting.direction.y,localLight=0;
 if(coneLighting.night>.01){let nearestLight=null,distance=Infinity;for(const item of trackLightSprites){const dx=item.source.position.x-cone.x,dz=item.source.position.z-cone.z,d=dx*dx+dz*dz;if(d<distance){distance=d;nearestLight=item.source}}
  if(nearestLight&&distance>1&&distance<(180*activeMapScale)**2){const d=Math.sqrt(distance),weight=coneLighting.night;lx=lx*(1-weight)+(nearestLight.position.x-cone.x)/d*weight;lz=lz*(1-weight)+(nearestLight.position.z-cone.z)/d*weight;localLight=weight*Math.max(0,1-d/(180*activeMapScale))}
 }
 const directionLength=Math.hypot(lx,lz)||1;lx/=directionLength;lz/=directionLength;
 const rotation=cone.sprite.material.rotation,cos=Math.cos(rotation),sin=Math.sin(rotation),uniforms=cone.sprite.material.userData.coneLight;
 uniforms.coneLight.value.set(lx*cos-lz*sin,-lx*sin-lz*cos);uniforms.coneDirect.value=coneLighting.direct+localLight*.25;cone.sprite.material.color.copy(coneLighting.color);
 const baseZ=cone.z+height*.32*(1-fallen),offset=(height*.30*(1-fallen)+upright*.12)*coneLighting.shadowLength,length=(height*.95*(1-fallen)+upright*.8)*coneLighting.shadowLength;
 cone.shadow.position.set(cone.x-lx*offset,.20,baseZ-lz*offset);cone.shadow.scale.set(upright*(1.05+fallen*.25),length,1);cone.shadow.material.rotation=Math.atan2(lx,lz);cone.shadow.material.opacity=coneLighting.shadowOpacity+localLight*.08;
 cone.contactShadow.position.set(cone.x,.22,baseZ);cone.contactShadow.scale.set(upright*(.95+fallen*.3),height*(.24+fallen*.25),1);cone.contactShadow.material.rotation=fallen*rotation;cone.contactShadow.material.opacity=(.28-fallen*.06)*(1-coneLighting.night*.3);
}
function resetCones(){for(const cone of trackCones){Object.assign(cone,{x:cone.homeX,z:cone.homeZ,vx:0,vz:0,spin:0,angle:0,lean:0,tipSpeed:0,fallAngle:0,collidable:true,knocked:false});poseCone(cone)}}
function resolveConeCollisions(bodies){
 const coneMass=3.2,carMass=1300,restitution=.08;
 for(const cone of trackCones){if(!cone.collidable)continue;
  for(const c of bodies){if(c.inPit||c.retired)continue;
   const fx=Math.sin(c.angle),fz=Math.cos(c.angle),rx=fz,rz=-fx,dx=cone.x-c.x,dz=cone.z-c.z,along=dx*fx+dz*fz,lateral=dx*rx+dz*rz;
   if(Math.abs(along)>BODY_HALF_LENGTH+cone.radius||Math.abs(lateral)>BODY_HALF_WIDTH+cone.radius)continue;
   const ox=along-THREE.MathUtils.clamp(along,-BODY_HALF_LENGTH,BODY_HALF_LENGTH),oz=lateral-THREE.MathUtils.clamp(lateral,-BODY_HALF_WIDTH,BODY_HALF_WIDTH),dist=Math.hypot(ox,oz);
   if(dist>=cone.radius)continue;let nx,nz,depth=cone.radius-dist;
   if(dist>.0001){nx=(ox*fx+oz*rx)/dist;nz=(ox*fz+oz*rz)/dist}
   else if(BODY_HALF_LENGTH-Math.abs(along)<BODY_HALF_WIDTH-Math.abs(lateral)){const side=along>=0?1:-1;nx=fx*side;nz=fz*side;depth+=BODY_HALF_LENGTH-Math.abs(along)}
   else{const side=lateral>=0?1:-1;nx=rx*side;nz=rz*side;depth+=BODY_HALF_WIDTH-Math.abs(lateral)}
   // A light cone yields to the car; only approaching relative motion transfers energy.
   cone.x+=nx*(depth+.01);cone.z+=nz*(depth+.01);
   const rvx=c.vx-cone.vx,rvz=c.vz-cone.vz,closing=rvx*nx+rvz*nz;if(closing<=0)continue;
   const impulse=(1+restitution)*closing/(1/coneMass+1/carMass),tx=-nz,tz=nx;
   const tangent=THREE.MathUtils.clamp((rvx*tx+rvz*tz)/(1/coneMass+1/carMass),-impulse*.18,impulse*.18),ix=nx*impulse+tx*tangent,iz=nz*impulse+tz*tangent;
   cone.vx+=ix/coneMass;cone.vz+=iz/coneMass;c.vx-=ix/carMass;c.vz-=iz/carMass;
   cone.spin=THREE.MathUtils.clamp(cone.spin-tangent/(coneMass*cone.radius)*.6,-10,10);
   if(!cone.knocked&&closing>1.5*worldPerMeter){cone.knocked=true;cone.fallAngle=Math.atan2(-nx,-nz);cone.tipSpeed=THREE.MathUtils.clamp(closing/worldPerMeter*.5,2,9)}
   const projected=c.vx*fx+c.vz*fz;c.v=c===player?THREE.MathUtils.clamp(projected,-30*worldPerMeter,carSpeedCap(c)):THREE.MathUtils.clamp(projected,0,carSpeedCap(c));
  }
 }
}
function updateCones(dt){for(const cone of trackCones){
 const speed=Math.hypot(cone.vx,cone.vz);
 if(speed>0){const friction=asphaltAt(cone.x,cone.z)?.42:.85,speedMps=speed/worldPerMeter;
  const next=Math.max(0,speed-(friction*9.81+.035*speedMps*speedMps)*worldPerMeter*dt),ratio=next/speed;
  cone.x+=cone.vx*(1+ratio)*.5*dt;cone.z+=cone.vz*(1+ratio)*.5*dt;cone.vx*=ratio;cone.vz*=ratio;
 }
 if(cone.knocked&&cone.lean<Math.PI/2){cone.tipSpeed+=7*dt;cone.lean=Math.min(Math.PI/2,cone.lean+cone.tipSpeed*dt)}
 cone.angle+=cone.spin*dt;const spinDrag=(cone.knocked?5:9)*dt;cone.spin=Math.sign(cone.spin)*Math.max(0,Math.abs(cone.spin)-spinDrag);
 poseCone(cone);
}}
function load(name){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Imagem inválida: '+name));i.src=ASSETS[name]})}
function tex(img){const t=new THREE.Texture(img);t.encoding=THREE.sRGBEncoding;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t}
function buildSurfaceMask(img){
 const raster=document.createElement('canvas');raster.width=W;raster.height=H;const ctx=raster.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(img,0,0,W,H);const rgb=ctx.getImageData(0,0,W,H).data;
 function corridor(width){ctx.clearRect(0,0,W,H);ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#fff';ctx.beginPath();samples.forEach((p,i)=>i?ctx.lineTo(p.x/activeMapScale+W/2,p.z/activeMapScale+H/2):ctx.moveTo(p.x/activeMapScale+W/2,p.z/activeMapScale+H/2));ctx.closePath();ctx.stroke();return ctx.getImageData(0,0,W,H).data}
 const area=corridor(130*SIZE_SCALE),core=corridor(15*SIZE_SCALE),raw=new Uint8Array(W*H);surfaceMask=new Uint8Array(W*H);
 for(let i=0;i<raw.length;i++){if(!area[i*4+3])continue;const r=rgb[i*4],g=rgb[i*4+1],b=rgb[i*4+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);raw[i]=hi>=24&&hi<=212&&hi-lo<hi*.22+7?1:0}
 // Close thin lane markings and tyre/shadow gaps; keep grass and gravel separate.
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x;if(!area[i*4+3])continue;let count=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)count+=raw[i+dy*W+dx];surfaceMask[i]=core[i*4+3]>128||count>=7?1:0}
}
function wallImpact(c,speed,nx,nz){
 const kmh=speed/worldPerMeter*3.6;
 if(kmh<12)return;
 const distance=bodyRadius(c,nx,nz);
 const wall={category:'wall',index:-1,x:c.x+nx*distance,z:c.z+nz*distance,vx:0,vz:0,angle:c.angle};
 const level=damageSystem?.recordCollision(c,wall,speed,nx,nz);
 if(!level)audio.impact(c,wall,null,kmh,false,false,player,worldPerMeter);
 raceControl?.recordCollision(c,wall,speed);
 contacts++;
}
function rebuildWalls(){
 trackWalls?.dispose();trackWalls=null;
 if(selectedTrack!=='protonPark')return;
 const toWorld=p=>({x:(p.x-W/2)*activeMapScale,z:(p.y-H/2)*activeMapScale});
 const paths=protonParkLayout.walls.map(w=>({...w,radius:w.width*.5*activeMapScale*Math.max(W/PROTON_MAP_CROP.width,H/PROTON_MAP_CROP.height)}));
 trackWalls=createTrackWalls(THREE,scene,paths,toWorld,trackLightSprites,BODY_HALF_LENGTH,BODY_HALF_WIDTH,wallImpact);
}
function applyTrack(id){selectedTrack=id;activeMapScale=TRACK_MAP_SCALE[id]||1;setRoute(trackRoutes[id],activeMapScale);map=trackMaps[id];buildSurfaceMask(map);rebuildTrackCones();if(baseMesh){baseMesh.geometry.dispose();baseMesh.geometry=new THREE.PlaneGeometry(W*activeMapScale,H*activeMapScale);if(baseMesh.material.map)baseMesh.material.map.dispose();baseMesh.material.map=tex(map);baseMesh.material.needsUpdate=true}buildPitLane();rebuildTrackLights();rebuildWalls();document.querySelectorAll('[data-track-select]').forEach(card=>{const active=card.dataset.trackSelect===id;card.classList.toggle('selected',active);card.setAttribute('aria-pressed',String(active));card.querySelector('.selected-chip').classList.toggle('d-none',!active)});document.querySelectorAll('[data-track-preview]').forEach(canvas=>{const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(trackMaps[canvas.dataset.trackPreview],0,0,canvas.width,canvas.height)});const title={modular:'Circuito Modular GT',interlagos:'Interlagos',protonPark:'Proton Park'}[id];$('raceTrackName').textContent='GT3 · '+title;$('brandTrackName').textContent=title;$('trackFooterName').textContent=title.toUpperCase();$('menuTrackEyebrow').textContent=title.toUpperCase();$('menuLogoTrack').textContent=title.toUpperCase();$('eventChipLocation').textContent=id==='protonPark'?'PROTON PARK':'SÃO PAULO, BR';$('bootFallback').querySelector('img').src=map.toDataURL('image/jpeg',.86);if(player)reset()}
function asphaltAt(x,z){const px=Math.round(x/activeMapScale+W/2),py=Math.round(z/activeMapScale+H/2);return px>=0&&px<W&&py>=0&&py<H&&surfaceMask[py*W+px]===1}
function onAsphalt(c){const fx=Math.sin(c.angle),fz=Math.cos(c.angle),rx=fz,rz=-fx;let votes=0;for(const [f,r] of [[0,0],[5,0],[-5,0],[0,3],[0,-3]])votes+=asphaltAt(c.x+(fx*f+rx*r)*CAR_SCALE,c.z+(fz*f+rz*r)*CAR_SCALE)?1:0;return votes>=3}
async function initRaceDrones(){
 droneLayer=document.createElement('div');droneLayer.className='race-drone-layer';droneLayer.hidden=true;droneLayer.setAttribute('aria-hidden','true');$('game').append(droneLayer);
 raceDrones=createRaceDrones({enabled:()=>selectedTrack==='protonPark',running:()=>mode==='race',player:()=>player,at,worldPerMeter:()=>worldPerMeter,carScale:()=>CAR_SCALE});
 droneVisuals=raceDrones.drones.map(drone=>{const image=document.createElement('img'),shadow=document.createElement('div');image.className='race-drone';image.src=ASSETS[DRONE_IMAGES[drone.id]];image.alt='';image.draggable=false;image.dataset.drone=drone.id;shadow.className='race-drone-shadow';droneLayer.append(shadow,image);return {drone,image,shadow}});
 await Promise.all(droneVisuals.map(v=>v.image.decode()));
}
function renderRaceDrones(){
 if(!droneLayer)return;const visible=selectedTrack==='protonPark'&&['countdown','race','pause','finish'].includes(mode);droneLayer.hidden=!visible;if(!visible)return;
 const pixels=innerHeight/(camera.top-camera.bottom),screen=(x,z)=>({x:innerWidth/2+(x-camera.position.x)*pixels,y:innerHeight/2+(z-camera.position.z)*pixels});
 for(const {drone,image,shadow} of droneVisuals){const bob=Math.sin(drone.clock*2.3)*.55*CAR_SCALE,p=screen(drone.x,drone.z-7*CAR_SCALE-bob),s=screen(drone.x+3*CAR_SCALE,drone.z+4*CAR_SCALE),size=16*CAR_SCALE*pixels,inView=drone.segment&&p.x>-size&&p.x<innerWidth+size&&p.y>-size&&p.y<innerHeight+size;
  image.hidden=shadow.hidden=!inView;if(!inView)continue;image.style.width=size+'px';image.style.left=p.x+'px';image.style.top=p.y+'px';image.style.transform='translate(-50%,-50%) rotate('+(Math.PI-drone.angle)+'rad)';image.style.filter='brightness('+(night?.72:tyreSystem?.weather==='rain'?.88:1)+')';image.dataset.state=drone.state;
  shadow.style.width=size*.65+'px';shadow.style.height=size*.38+'px';shadow.style.left=s.x+'px';shadow.style.top=s.y+'px';shadow.style.opacity=night?'.12':'.28';
 }
}
function createWandMaps(image,blank=false){
 // Coordenadas normalizadas das lentes do PNG vertical.
 return (blank?['blank','shadow']:['off','red','green','shadow']).map(state=>{
  const canvas=document.createElement('canvas');
  canvas.width=192;canvas.height=1080;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0,image.width,image.height,-85,0,362,1080);
  if(state==='shadow'){
   ctx.globalCompositeOperation='source-in';ctx.fillStyle='black';ctx.fillRect(0,0,192,1080);
   ctx.globalCompositeOperation='source-over';ctx.filter='blur(6px)';
   const copy=ctx.getImageData(0,0,192,1080);
   const mask=document.createElement('canvas');mask.width=192;mask.height=1080;
   mask.getContext('2d').putImageData(copy,0,0);ctx.clearRect(0,0,192,1080);ctx.drawImage(mask,0,0);
  }else if(!blank){
   for(const [color,y,rgb] of [['red',86,'255,26,8'],['green',188,'10,255,68']]){
    ctx.fillStyle='#17191b';ctx.fillRect(78,y-49,36,98);
    ctx.fillStyle=color==='red'?'#42191a':'#113322';ctx.fillRect(84,y-40,24,80);
    if(state!==color)continue;
    const glow=ctx.createRadialGradient(96,y,5,96,y,94);
    glow.addColorStop(0,'rgba('+rgb+',1)');glow.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=glow;ctx.fillRect(2,y-94,188,188);
    ctx.shadowColor='rgb('+rgb+')';ctx.shadowBlur=22;ctx.fillStyle=ctx.shadowColor;
    ctx.fillRect(80,y-41,32,82);ctx.shadowBlur=0;
    ctx.fillStyle=color==='red'?'#ffae91':'#abffbd';ctx.fillRect(89,y-36,14,72);
   }
  }
  return tex(canvas);
 });
}
function installPitBar(slot,toWorld,entry){
 const mark=entry?slot.entryBar:slot.exitBar,maps=entry?entryWandMaps:wandMaps;
 const a=toWorld({x:mark.x,y:mark.y1}),b=toWorld({x:mark.x,y:mark.y2});
 const length=b.z-a.z,center=a.clone().lerp(b,.5);
 const create=(map,y,order,opacity)=>{
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(length*.32,length),new THREE.MeshBasicMaterial({
   map,transparent:true,opacity,depthWrite:false,depthTest:false,toneMapped:false
  }));
  mesh.rotation.x=-Math.PI/2;mesh.rotation.z=Math.PI;
  mesh.position.set(center.x,y,center.z);mesh.renderOrder=order;
  mesh.userData.wand=true;mesh.userData.svgLineId=mark.id;
  scene.add(mesh);pitMeshes.push(mesh);return mesh;
 };
 const shadow=create(maps[entry?1:3],.24,3,.52);
 const bar=create(maps[0],12*CAR_SCALE,88,1);
 shadow.position.x+=2.2;shadow.position.z+=1.54;
 if(entry){slot.entryWandShadow=shadow;slot.entryWand=bar}
 else {slot.wandShadow=shadow;slot.wand=bar}
}
function installPitWand(slot,toWorld){installPitBar(slot,toWorld,false)}
function installEntryBar(slot,toWorld){installPitBar(slot,toWorld,true)}
function updatePitNumbers(){
 if(selectedTrack!=='protonPark'||!pitLane?.forCar)return;
 for(const car of cars){
  const slot=pitLane.forCar(car).slot;
  if(!slot.numberMarker){
   const size=Math.min(slot.width,slot.height)*.62;
   const marker=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}));
   marker.rotation.x=-Math.PI/2;
   marker.position.set(slot.position.x,.3,slot.position.z);
   marker.renderOrder=4;
   scene.add(marker);pitMeshes.push(marker);slot.numberMarker=marker;
  }
  const marker=slot.numberMarker;
  if(marker.userData.carIndex===car.index&&marker.userData.number===car.numberValue)continue;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();ctx.arc(128,128,116,0,Math.PI*2);
  ctx.fillStyle='#101820';ctx.fill();ctx.lineWidth=8;ctx.strokeStyle='#fff';ctx.stroke();
  ctx.beginPath();ctx.arc(128,128,103,0,Math.PI*2);
  ctx.lineWidth=10;ctx.strokeStyle=MINIMAP_COLORS[slot.team];ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='900 112px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(String(car.numberValue).padStart(2,'0'),128,135);
  marker.material.map?.dispose();marker.material.map=tex(canvas);marker.material.needsUpdate=true;
  marker.userData.carIndex=car.index;marker.userData.number=car.numberValue;
 }
}
function updatePitWands(){
 if(!pitLane?.slots)return;
 for(const slot of pitLane.slots){
  const car=cars.find(c=>c.inPit&&c.pitState?.boxId===slot.id);
  const stop=car?.pitState;
  let signal=0;
  if(stop&&stop.f>=stop.stopF){
   if(!stop.served)signal=1;
   else if(car.x<=slot.wand.position.x+BODY_HALF_LENGTH)signal=2;
  }
  slot.wand.material.map=wandMaps[signal];
  const offset=3.5*coneLighting.shadowLength;
  for(const [bar,shadow] of [[slot.entryWand,slot.entryWandShadow],[slot.wand,slot.wandShadow]]){
   shadow.position.set(bar.position.x-coneLighting.direction.x*offset,.24,bar.position.z-coneLighting.direction.y*offset);
   shadow.material.opacity=coneLighting.shadowOpacity+.12;
  }

 }
}
function buildProtonPitLane(){
 const layout=protonParkLayout.pit,toWorld=p=>new THREE.Vector3((p.x-W/2)*activeMapScale,.18,(p.y-H/2)*activeMapScale),entrance=toWorld(layout.road[0]),exit=toWorld(layout.road.at(-1));
 const entryT=nearest(entrance.x,entrance.z).t,exitT=nearest(exit.x,exit.z).t,span=(exitT-entryT+1)%1,divider=layout.divider.map(toWorld),driveZ=divider[0].z+220/PROTON_MAP_CROP.height*H*activeMapScale;
 const start=new THREE.Vector3(divider[0].x, .18,driveZ),end=new THREE.Vector3(divider[1].x,.18,driveZ),entry=at(entryT),out=at(exitT),first=new THREE.Vector3(entry.x,.18,entry.z),last=new THREE.Vector3(out.x,.18,out.z);
 const makePath=points=>{const path=new THREE.CatmullRomCurve3(points,false,'centripetal');path.arcLengthDivisions=3000;return path},lanePoints=(a,b)=>{const count=Math.max(2,Math.ceil(a.distanceTo(b)/25)+1);return Array.from({length:count},(_,i)=>a.clone().lerp(b,i/(count-1)))},path=makePath([first,entrance,...lanePoints(start,end),exit,last]),routes=new Map();
 const fractionAt=(route,target)=>{let index=0,min=Infinity;for(let i=0;i<=2000;i++){const distance=route.getPointAt(i/2000).distanceToSquared(target);if(distance<min){min=distance;index=i}}let lo=Math.max(0,(index-1)/2000),hi=Math.min(1,(index+1)/2000);for(let i=0;i<24;i++){const a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;if(route.getPointAt(a).distanceToSquared(target)<route.getPointAt(b).distanceToSquared(target))hi=b;else lo=a}return (lo+hi)/2};
 const slots=layout.slots.map(slot=>({...slot,...{position:toWorld(slot),width:slot.width*activeMapScale,height:slot.height*activeMapScale}}));
 for(const slot of slots){installPitWand(slot,toWorld);installEntryBar(slot,toWorld)}
 pitLane={entryT,exitT,span,path,length:path.getLength(),width:20*CAR_SCALE,points:Array.from({length:121},(_,i)=>path.getPointAt(i/120)),slots,divider,driveZ,
  forCar(c){const team=COMPETITOR_COLORS.find(key=>textures[key]===c.sprite.material.map),teammates=cars.filter(other=>other.sprite.material.map===c.sprite.material.map).sort((a,b)=>a.index-b.index),rank=teammates.indexOf(c),slot=slots.filter(s=>s.team===team)[rank];if(!slot)throw Error('Boxe individual não encontrado para o carro '+c.numberValue);if(routes.has(slot.id))return routes.get(slot.id);
   const p=slot.position,lead=BODY_HALF_LENGTH*1.8,settle=Math.max(.5,(slot.width-2*BODY_HALF_LENGTH)*.25),route=makePath([first,entrance,...lanePoints(start,new THREE.Vector3(p.x-lead,.18,driveZ)),new THREE.Vector3(p.x-settle,.18,p.z),p,new THREE.Vector3(p.x+settle,.18,p.z),...lanePoints(new THREE.Vector3(p.x+lead,.18,driveZ),end),exit,last]);
   const plan={path:route,length:route.getLength(),stopF:fractionAt(route,p),mergeF:fractionAt(route,exit),slot};routes.set(slot.id,plan);return plan;
  }
 };
}
function buildPitLane(){
 for(const mesh of pitMeshes){scene.remove(mesh);mesh.geometry?.dispose();if(!mesh.userData.wand)mesh.material.map?.dispose();mesh.material.dispose()}pitMeshes=[];
 if(selectedTrack==='protonPark'){buildProtonPitLane();updatePitNumbers();return}
 const entryT=.94,span=.1,exitT=(entryT+span)%1,offset=selectedTrack==='modular'?102:62;
 const points=Array.from({length:121},(_,i)=>{const f=i/120,ramp=Math.min(1,f/.2,(1-f)/.2),p=at(entryT+span*f,offset*Math.max(0,ramp));return new THREE.Vector3(p.x,.18,p.z)}),path=new THREE.CatmullRomCurve3(points,false,'centripetal');path.arcLengthDivisions=1500;
 const strip=(width,color,y)=>{const vertices=[];for(let i=0;i<120;i++){const a=path.getPointAt(i/120),b=path.getPointAt((i+1)/120),va=path.getTangentAt(i/120),vb=path.getTangentAt((i+1)/120);for(const [p,v,s] of [[a,va,1],[a,va,-1],[b,vb,1],[b,vb,1],[a,va,-1],[b,vb,-1]])vertices.push(p.x-v.z*width/2*s,y,p.z+v.x*width/2*s)}const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));const material=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});material.color.convertSRGBToLinear();const mesh=new THREE.Mesh(geometry,material);mesh.userData.baseColor=material.color.clone();scene.add(mesh);pitMeshes.push(mesh)};
 const width=12*CAR_SCALE+10;strip(width+3,0xeeeece,.12);strip(width,0x42464a,.14);
 const label=document.createElement('canvas');label.width=256;label.height=64;const ctx=label.getContext('2d');ctx.fillStyle='#202a30';ctx.fillRect(0,0,256,64);ctx.fillStyle='#ffda50';ctx.font='bold 38px Arial';ctx.textAlign='center';ctx.fillText('BOXES',128,46);const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(label),depthTest:false}));const p=path.getPointAt(.45);sign.position.set(p.x,1,p.z+width);sign.scale.set(36,9,1);sign.renderOrder=1;scene.add(sign);pitMeshes.push(sign);
 pitLane={entryT,exitT,span,path,length:path.getLength(),width,points:Array.from({length:121},(_,i)=>path.getPointAt(i/120))};
}
function positionPit(c,f){const plan=c.category==='carros'&&pitLane.forCar?pitLane.forCar(c):pitLane,path=plan.path,p=path.getPointAt(f),v=path.getTangentAt(f);c.x=p.x;c.z=p.z;c.angle=Math.atan2(v.x,v.z);if(c.category==='carros_apio')c.t=(pitLane.entryT+pitLane.span*f)%1}
function placeOnTrack(c,t,lane=0){const p=at(t,lane),oldT=c.t;Object.assign(c,p);const wrapped=(t%1+1)%1;let d=wrapped-oldT;if(d>.5)d--;if(d<-.5)d++;c.progress+=d;c.t=wrapped}
function recoverCar(c){if(c.damage?.engineBroken){const f=.25+(c.index%12)/12*.5,p=pitLane.path.getPointAt(f),v=pitLane.path.getTangentAt(f),offset=pitLane.width+12+Math.floor(c.index/12)*16;c.x=p.x-v.z*offset;c.z=p.z+v.x*offset;c.angle=Math.atan2(v.x,v.z);c.v=c.vx=c.vz=0;c.retired=true;c.inPit=true;return true}const n=nearest(c.x,c.z);for(let i=1;i<=24;i++){const t=n.t-i*(2*BODY_HALF_LENGTH+8)/length,p=at(t);if(cars.every(other=>other===c||other.inPit||Math.hypot(other.x-p.x,other.z-p.z)>2*BODY_HALF_LENGTH+8)){placeOnTrack(c,t);c.v=c.vx=c.vz=0;c.off=false;return true}}return false}
function initRaceControl(){raceControl=createRaceControl({cars,player:()=>player,safetyCar:()=>safetyCar,now:()=>elapsed,length:()=>length,worldPerMeter:()=>worldPerMeter,isNight:()=>night,carLength:()=>BODY_HALF_LENGTH*2,laneSpacing:()=>LANE_SPACING,pit:()=>pitLane,at,nearest,onAsphalt,positionPit,placeOnTrack,recover:recoverCar,lapUpdate,onTyreChange:(c,spec)=>{tyreSystem.fit(c,spec);if(c===player){updateTyreHud();updateDamageHud()}},onPitExit:c=>{if(c===player&&c.lap>=raceLaps&&raceControl.canFinish(c))finishRace()}})}
function finishRace(){stopSound();mode='finish';hud();$('finishTitle').textContent='BANDEIRADA · '+$('place').textContent.split(' /')[0];$('finishCopy').textContent='Tempo '+format(elapsed)+' · Melhor volta '+format(best);$('finish').classList.remove('hidden')}
function updateRaceControlHud(){const status=raceControl?.hud(),panel=$('raceControlHud');panel.classList.toggle('hidden',!status||mode==='menu'||!status.title&&!status.notice);if(!status)return;panel.dataset.tone=status.tone;$('raceControlTitle').textContent=status.title;$('raceControlMessage').textContent=status.message;$('raceControlTimer').textContent=status.timer;$('raceControlNotice').textContent=status.notice;$('servePenaltyBtn').classList.toggle('hidden',!status.canRequestPit);$('servePenaltyBtn').disabled=mode!=='race'}
function carTex(img){const c=document.createElement('canvas');c.width=650;c.height=1405;const x=c.getContext('2d');
const outline=[[70,8],[570,8],[576,128],[598,245],[607,560],[610,650],[640,653],[640,731],[603,754],[610,1020],[603,1220],[572,1310],[510,1355],[415,1380],[235,1380],[140,1355],[78,1310],[47,1220],[40,1020],[47,754],[10,731],[10,653],[40,650],[43,560],[52,245],[74,128]];
x.beginPath();outline.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath();x.clip();x.drawImage(img,-220,-20);const small=document.createElement('canvas');small.width=256;small.height=512;small.getContext('2d').drawImage(c,0,0,256,512);const t=new THREE.CanvasTexture(small);t.encoding=THREE.sRGBEncoding;t.minFilter=THREE.LinearMipmapLinearFilter;return t}
function radialTexture(){const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.22,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new THREE.CanvasTexture(canvas)}
function createHeadlightBeamTexture(){const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;const ctx=canvas.getContext('2d');ctx.beginPath();ctx.moveTo(64,6);ctx.lineTo(122,252);ctx.quadraticCurveTo(64,238,6,252);ctx.closePath();ctx.clip();const beam=ctx.createLinearGradient(0,0,0,256);beam.addColorStop(0,'rgba(255,255,255,.72)');beam.addColorStop(.18,'rgba(255,255,255,.48)');beam.addColorStop(.72,'rgba(255,255,255,.14)');beam.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=beam;ctx.fillRect(0,0,128,256);const edge=ctx.createRadialGradient(64,0,2,64,100,118);edge.addColorStop(0,'rgba(255,255,255,.28)');edge.addColorStop(1,'rgba(255,255,255,0)');ctx.globalCompositeOperation='destination-in';ctx.fillStyle=edge;ctx.fillRect(0,0,128,256);const texture=new THREE.CanvasTexture(canvas);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;return texture}
function initDamageSystem(){damageSystem=createVehicleDamageSystem({cars,now:()=>elapsed,worldPerMeter:()=>worldPerMeter,scale:()=>CAR_SCALE,halfWidth:()=>BODY_HALF_WIDTH,halfLength:()=>BODY_HALF_LENGTH,onImpact:(a,b,level,kmh,glass,flat)=>audio.impact(a,b,level,kmh,glass,flat,player,worldPerMeter),onChange:c=>{updateCarBodyDamage(c);if(c===player)updateDamageHud()}})}
function updateDamageHud(){const status=damageSystem?.summary(player);if(!status)return;$('engineDamage').textContent=status.engine;$('tyreDamage').textContent=status.tyres;$('lampDamage').textContent=status.lights?'LUZES QUEBRADAS: '+status.lights:'LUZES ÍNTEGRAS';$('damageStatus').dataset.critical=String(status.critical);const impact=player.damage.lastImpact;$('damageNotice').textContent=status.retired?'VEÍCULO RECOLHIDO · Reinicie a corrida':status.critical?'Sem tração. Aguarde o recolhimento ou reinicie.':impact&&elapsed-impact.time<5?({low:'TOQUE · Luz danificada',medium:'BATIDA MÉDIA · Dano ao pneu',high:'BATIDA ALTA · Dano ao motor'})[impact.level]:''}
function selectedTyres(){return {type:$('tyreTypeSelect').value,compound:$('tyreCompoundSelect').value}}
// Uma amostra por sessão mantém a previsão estável durante o ajuste do carro.
const variation=Math.random(), forecasts=new Map();
function trackConditions(weather,period=$('timeSelect').value){
 const key=weather+period;
 if(forecasts.has(key))return forecasts.get(key);
 const rain=weather==='rain',cloud=weather==='cloudy',dark=period==='night',late=period==='dusk';
 const air=Math.round((rain?18:cloud?21:26)+variation*5-(dark?7:late?4:0));
 const asphalt=air+(rain?1:dark?2:late?5:cloud?7:16);
 const humidity=Math.round((rain?96:cloud?79:56)-variation*(rain?5:15)+(dark?3:0));
 const wind=Math.round((rain?17:cloud?10:4)+variation*12);
 const rainfall=rain?Math.round(3+variation*11):0;
 const visibility=Math.round((rain?78-rainfall*2:cloud?88:100)-(dark?30:late?12:0));
 const factor=rain?1:(cloud?.96:1)-Math.max(0,26-asphalt)*.006;
 const wear=rain?1:1+Math.max(0,asphalt-35)*.015-Math.max(0,30-asphalt)*.006;
 const label=rain?'Chuva':cloud?'Nublado':dark?'Céu limpo':'Sol';
 const clock=dark?'20:00':late?'18:00':'14:00';
 const state=rain?(rainfall>=10?'Encharcada':'Molhada'):(asphalt>=40?'Seca e quente':'Seca');
 const result={label,clock,state,air,asphalt,humidity,wind,rainfall,visibility,factor,wear};
 forecasts.set(key,result);
 return result;
}
function forecastCard(weather,title){
 const f=trackConditions(weather),p=tyreSystem.preview(selectedTyres(),weather);
 const metrics={'Pista':f.asphalt+' °C','Ar':f.air+' °C','Vento':f.wind+' km/h','Umidade':f.humidity+'%','Chuva':f.rainfall+' mm/h','Visibilidade':f.visibility+'%','Aderência':Math.round(p.grip*100)+'%','Desgaste':p.wear.toLocaleString('pt-BR')+'×'};
 return '<article><strong>'+title+' · '+f.label+' · '+f.state+'</strong><dl>'+Object.entries(metrics).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+p.typeLabel+' · '+p.compoundLabel+' · '+(p.coverage*raceLaps).toLocaleString('pt-BR',{maximumFractionDigits:2})+' voltas estimadas neste clima. '+(weather==='rain'?'Use pneus de chuva e reduza antes das poças.':'Use pneus de seco.')+'</article>';
}
function initTyreSystem(){tyreSystem=createTyreSystem({surface:trackConditions,cars,player:()=>player,playerSelection:selectedTyres,weatherPlan:()=>$('weatherSelect').value,raceDistance:()=>length*raceLaps,laps:()=>raceLaps,progress:()=>Math.max(0,...cars.filter(c=>!c.retired).map(c=>c.progress/raceLaps))})}
function configureRain(){
 const weather=tyreSystem.weather;
 rainEffects.configure(weather,trackConditions(weather),at,length);
 storm=null;
}
function tyreDynamics(c){
 const tyre=tyreSystem?.dynamics(c)||{grip:.95,traction:1,performance:1};
 const slip=rainEffects?.slip(c,worldPerMeter)||0;
 tyre.grip*=1-slip;
 tyre.traction*=1-slip;
 return tyre;
}
// Evite cortar a velocidade instantaneamente ao entrar na água.
function carSpeedCap(c){const tyre=tyreSystem.dynamics(c);return 95*worldPerMeter*tyre.performance*Math.sqrt(tyre.traction)}
function tyreDescription(spec,weather){const p=tyreSystem.preview(spec,weather);return 'Aderência '+Math.round(p.grip*100)+'% · Desgaste '+(p.wear===1?'normal':p.wear+'×')+' · Vida estimada '+(p.coverage*raceLaps).toLocaleString('pt-BR',{maximumFractionDigits:2})+' voltas · Velocidade e aceleração +'+Math.round(p.bonus*100)+'%'}
function updateTyreMenu(){if(!tyreSystem)return;const plan=$('weatherSelect').value,weather=plan==='cloudy'?plan:plan.startsWith('rain')?'rain':'sun',info=tyreSystem.preview(selectedTyres(),weather);const f=trackConditions(weather);
 $('forecast').innerHTML=forecastCard(weather,'Largada às '+f.clock)+(plan.includes('To')?forecastCard(weather==='sun'?'rain':'sun','Após 50%'):'');
 $('tyreLifeBar').value=info.life*100;$('tyreMenuLife').textContent=Math.round(info.life*100)+'% da corrida';$('tyreMenuPreview').textContent=f.label+' · '+f.asphalt+' °C na pista · '+tyreDescription(selectedTyres(),weather);$('pitTyrePreview').textContent=tyreDescription({type:$('pitTyreType').value,compound:$('pitTyreCompound').value},tyreSystem.weather)}
function updateTyreHud(){if(!tyreSystem||!player)return;const info=tyreSystem.summary(player);if(!info)return;$('mountedTyres').textContent=info.typeLabel+' · '+info.compoundLabel;const f=trackConditions(info.weather);
 const live=f.state+' · Pista '+f.asphalt+' °C · Ar '+f.air+' °C · Vento '+f.wind+' km/h · Umidade '+f.humidity+'% · Chuva '+f.rainfall+' mm/h · Visib. '+f.visibility+'%';
 if($('trackLive').textContent!==live)$('trackLive').textContent=live;
 $('weatherStatus').textContent=(rainEffects.slip(player,worldPerMeter)>.09?'AQUAPLANAGEM':f.label.toUpperCase())+' · ADERÊNCIA '+Math.round(tyreDynamics(player).grip*100)+'%';for(const [key,value] of Object.entries(info.remaining)){const bar=$('tyreWear-'+key),percent=Math.round(value*100);bar.value=percent;bar.dataset.level=percent<=15?'critical':percent<=35?'low':'good';$('tyrePercent-'+key).textContent=percent+'%'}const pending=player.tyreServiceRequest;$('tyreWearNotice').textContent=player.inPit&&player.pitState?.tyreSpec?(player.pitState.tyresServed?'Pneus trocados':player.pitState.penaltyRemaining?'Cumprindo punição':'Troca em andamento'):pending?'Próximo: '+tyreSystem.types[pending.type].label+' · '+tyreSystem.compounds[pending.compound].label:info.minimum<=0?'Pneu esgotado ou furado · Troque nos boxes':info.minimum<=.15?'Pneus no limite · Planeje a troca':info.wear!==1?'Desgaste '+info.wear.toLocaleString('pt-BR')+'× neste clima':'Desgaste normal';$('tyrePitBtn').disabled=!['race','pause'].includes(mode)||player.inPit||player.retired||player.damage?.engineBroken;$('tyrePitBtn').textContent=pending?'T · Alterar troca':'T · Trocar pneus';$('rainLayer').classList.toggle('hidden',info.weather!=='rain'||mode==='menu')}
function openTyreDialog(){if(!player||!['race','pause'].includes(mode)||player.inPit||player.retired||player.damage?.engineBroken)return;if(!$('tyrePitDialog').classList.contains('hidden')){closeTyreDialog();return}const spec=player.tyreServiceRequest||player.tyres;$('pitTyreType').value=spec.type;$('pitTyreCompound').value=spec.compound;tyreDialogAutoResume=mode==='race';if(tyreDialogAutoResume)pause();$('tyrePitDialog').classList.remove('hidden');updateTyreMenu();$('pitTyreType').focus()}
function closeTyreDialog(resume=true){if($('tyrePitDialog').classList.contains('hidden'))return;$('tyrePitDialog').classList.add('hidden');if(resume&&tyreDialogAutoResume&&mode==='pause')pause();tyreDialogAutoResume=false;if(resume)$('tyrePitBtn').focus()}
function initDamageEffects(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');ctx.fillStyle='#080b0e';ctx.beginPath();ctx.ellipse(32,32,23,29,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#444950';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(12,14);ctx.lineTo(42,43);ctx.lineTo(25,57);ctx.moveTo(42,43);ctx.lineTo(52,23);ctx.stroke();brokenLampTexture=new THREE.CanvasTexture(canvas);
 const max=1600,positions=new Float32Array(max*3),alpha=new Float32Array(max),sizes=new Float32Array(max),kinds=new Float32Array(max),geometry=new THREE.BufferGeometry();
 for(const [key,array,size] of [['position',positions,3],['alpha',alpha,1],['size',sizes,1],['kind',kinds,1]])geometry.setAttribute(key,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
 const material=new THREE.ShaderMaterial({uniforms:{puff:{value:brakeGlowTexture},pixelHeight:{value:innerHeight*renderer.getPixelRatio()}},vertexShader:'attribute float alpha; attribute float size; attribute float kind; uniform float pixelHeight; varying float vAlpha; varying float vKind; void main(){vAlpha=alpha;vKind=kind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=max(kind>2.5?3.0:1.0,size*projectionMatrix[1][1]*pixelHeight*.5);}',fragmentShader:'uniform sampler2D puff; varying float vAlpha; varying float vKind; void main(){float a=texture2D(puff,gl_PointCoord).a*vAlpha;vec3 color=vec3(.96,.97,1.0);if(vKind>.5&&vKind<1.5)color=vec3(.035,.03,.025);else if(vKind>1.5&&vKind<2.5)color=mix(vec3(1.0,.18,.01),vec3(1.0,.8,.12),1.0-length(gl_PointCoord-vec2(.5))*1.4);else if(vKind>2.5){float streak=1.0-smoothstep(.06,.20,abs(gl_PointCoord.x-gl_PointCoord.y));float fade=1.0-smoothstep(.32,.5,length(gl_PointCoord-vec2(.5)));float core=1.0-smoothstep(.0,.08,abs(gl_PointCoord.x-gl_PointCoord.y));color=mix(vec3(1.0,.55,.08),vec3(1.0,1.0,.8),core);a=streak*fade*vAlpha;}if(a<.005)discard;gl_FragColor=vec4(color,a);}',transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
 const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=90;scene.add(points);effects.damage={max,positions,alpha,sizes,kinds,geometry,material,points,particles:Array.from({length:max},()=>({life:0})),cursor:0,emitted:{white:0,black:0,fire:0,spark:0}};
}
function emitDamageParticle(c,kind,f,r){const pool=effects.damage,p=pool.particles[pool.cursor++%pool.max],fx=Math.sin(c.angle),fz=Math.cos(c.angle),spark=kind===3,fire=kind===2,life=spark?.25+Math.random()*.2:fire?.2+Math.random()*.3:1.3+Math.random();Object.assign(p,{x:c.x+(fx*f+fz*r)*CAR_SCALE,z:c.z+(fz*f-fx*r)*CAR_SCALE,vx:-fx*c.v*(spark?.3:.08)+(Math.random()-.5)*(spark?20:3),vz:-fz*c.v*(spark?.3:.08)+(Math.random()-.5)*(spark?20:3)-1.5,life,total:life,size:(spark?1.4+Math.random()*1.2:fire?2+Math.random()*3:3+Math.random()*4)*CAR_SCALE,kind});pool.emitted[['white','black','fire','spark'][kind]]++}
function updateDamageEffects(c,dt){const d=c.damage;if(!d||c.retired)return;if(d.engineHits){c.damageSmokeCarry+=dt*(d.engineBroken?20:12);while(c.damageSmokeCarry>=1){emitDamageParticle(c,d.engineBroken?1:0,-8,0);c.damageSmokeCarry--}if(d.engineBroken){c.damageFireCarry+=dt*35;while(c.damageFireCarry>=1){emitDamageParticle(c,2,-8+(Math.random()-.5)*2,(Math.random()-.5)*3);c.damageFireCarry--}}}if(Math.hypot(c.vx,c.vz)>.5*worldPerMeter&&!c.retired&&!c.inPit){for(const [key,wheel] of Object.entries(damageSystem.wheels)){if(d.tyres[key]<2)continue;c.damageSparkCarry[key]=(c.damageSparkCarry[key]||0)+dt*50;while(c.damageSparkCarry[key]>=1){emitDamageParticle(c,3,wheel.end*7.8,wheel.side*4.7);c.damageSparkCarry[key]--}}}}
function updateDamageParticles(dt){for(const p of effects.damage.particles){if(p.life<=0)continue;p.life=Math.max(0,p.life-dt);p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=Math.exp(-dt);p.vz*=Math.exp(-dt)}}
function uploadDamageEffects(){const pool=effects.damage;for(let i=0;i<pool.max;i++){const p=pool.particles[i],age=p.life>0?1-p.life/p.total:1;pool.positions[i*3]=p.x||0;pool.positions[i*3+1]=5;pool.positions[i*3+2]=p.z||0;pool.alpha[i]=p.life>0?Math.min(1,age*12)*(1-age)*(p.kind===1?.85:p.kind>=2?1:.65):0;pool.sizes[i]=p.life>0?p.size+(p.kind<2?age*15*CAR_SCALE:0):1;pool.kinds[i]=p.kind||0}for(const key of ['position','alpha','size','kind'])pool.geometry.attributes[key].needsUpdate=true;pool.material.uniforms.pixelHeight.value=innerHeight*renderer.getPixelRatio()}
function initEffects(){
 brakeGlowTexture=radialTexture();headlightBeamTexture=createHeadlightBeamTexture();const core=document.createElement('canvas');core.width=32;core.height=8;const ctx=core.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(1,1,30,6);brakeCoreTexture=new THREE.CanvasTexture(core);
 const maxSkids=3600,skidPositions=new Float32Array(maxSkids*18),skidGeometry=new THREE.BufferGeometry();skidGeometry.setAttribute('position',new THREE.BufferAttribute(skidPositions,3).setUsage(THREE.DynamicDrawUsage));skidGeometry.setDrawRange(0,0);
 // Marcas ficam no asfalto e respeitam a profundidade das malhas 3D acima dele.
 const marks=new THREE.Mesh(skidGeometry,new THREE.MeshBasicMaterial({color:0x000000,opacity:.4,transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide}));marks.frustumCulled=false;marks.renderOrder=1;scene.add(marks);
 const maxDust=800,dustPositions=new Float32Array(maxDust*3),dustAlpha=new Float32Array(maxDust),dustSizes=new Float32Array(maxDust),dustSmoke=new Float32Array(maxDust),dustGeometry=new THREE.BufferGeometry();
 dustGeometry.setAttribute('position',new THREE.BufferAttribute(dustPositions,3).setUsage(THREE.DynamicDrawUsage));dustGeometry.setAttribute('alpha',new THREE.BufferAttribute(dustAlpha,1).setUsage(THREE.DynamicDrawUsage));dustGeometry.setAttribute('size',new THREE.BufferAttribute(dustSizes,1).setUsage(THREE.DynamicDrawUsage));dustGeometry.setAttribute('smoke',new THREE.BufferAttribute(dustSmoke,1).setUsage(THREE.DynamicDrawUsage));
 const dustMaterial=new THREE.ShaderMaterial({uniforms:{puff:{value:brakeGlowTexture},pixelHeight:{value:innerHeight*renderer.getPixelRatio()}},vertexShader:'attribute float alpha; attribute float size; attribute float smoke; uniform float pixelHeight; varying float vAlpha; varying float vSmoke; void main(){vAlpha=alpha; vSmoke=smoke; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=max(1.0,size*projectionMatrix[1][1]*pixelHeight*.5);}',fragmentShader:'uniform sampler2D puff; varying float vAlpha; varying float vSmoke; void main(){float a=texture2D(puff,gl_PointCoord).a*vAlpha; if(a<.005)discard; vec3 color=mix(vec3(.69,.58,.42),vec3(.96,.97,1.0),vSmoke); gl_FragColor=vec4(color,a);}',transparent:true,depthTest:false,depthWrite:false});
 const dust=new THREE.Points(dustGeometry,dustMaterial);dust.frustumCulled=false;dust.renderOrder=4;scene.add(dust);
 effects={marks,dust,maxSkids,skidPositions,skidGeometry,skidCount:0,skidDirty:false,maxDust,dustPositions,dustAlpha,dustSizes,dustSmoke,dustGeometry,dustMaterial,particles:Array.from({length:maxDust},()=>({life:0})),dustCursor:0,dustEmitted:0};initDamageEffects();
}
function clearEffects(){for(const p of effects.damage.particles)p.life=0;for(const key of Object.keys(effects.damage.emitted))effects.damage.emitted[key]=0;effects.skidCount=0;effects.skidGeometry.setDrawRange(0,0);effects.dustEmitted=0;effects.dustAlpha.fill(0);effects.dustSmoke.fill(0);for(const p of effects.particles)p.life=0;effects.dustGeometry.attributes.alpha.needsUpdate=true;effects.dustGeometry.attributes.smoke.needsUpdate=true}
function growSkidBuffer(){const nextSize=effects.maxSkids*2,nextPositions=new Float32Array(nextSize*18);nextPositions.set(effects.skidPositions);effects.skidPositions=nextPositions;effects.maxSkids=nextSize;effects.skidGeometry.setAttribute('position',new THREE.BufferAttribute(nextPositions,3).setUsage(THREE.DynamicDrawUsage))}
function addSkid(a,b){const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.4*CAR_SCALE||len>8*CAR_SCALE)return;if(effects.skidCount>=effects.maxSkids)growSkidBuffer();const nx=-dz/len*.85*CAR_SCALE,nz=dx/len*.85*CAR_SCALE,vertices=[[a.x+nx,a.z+nz],[a.x-nx,a.z-nz],[b.x+nx,b.z+nz],[b.x+nx,b.z+nz],[a.x-nx,a.z-nz],[b.x-nx,b.z-nz]],offset=effects.skidCount*18;vertices.forEach(([x,z],i)=>{effects.skidPositions[offset+i*3]=x;effects.skidPositions[offset+i*3+1]=.24;effects.skidPositions[offset+i*3+2]=z});effects.skidCount++;effects.skidGeometry.setDrawRange(0,effects.skidCount*6);effects.skidDirty=true}
function emitDust(x,z,c){const p=effects.particles[effects.dustCursor++%effects.maxDust],life=1.1+Math.random()*.8;Object.assign(p,{x,z,vx:-Math.sin(c.angle)*c.v*.13+(Math.random()-.5)*8,vz:-Math.cos(c.angle)*c.v*.13+(Math.random()-.5)*8,life,total:life,size:(5+Math.random()*6)*CAR_SCALE,smoke:false});effects.dustEmitted++}
function emitSmoke(x,z,c){const p=effects.particles[effects.dustCursor++%effects.maxDust],life=1.1+Math.random()*.8;Object.assign(p,{x,z,vx:-Math.sin(c.angle)*c.v*.13+(Math.random()-.5)*8,vz:-Math.cos(c.angle)*c.v*.13+(Math.random()-.5)*8,life,total:life,size:(5+Math.random()*6)*CAR_SCALE,smoke:true})}
function updateVehicleEffects(c,dt){const fx=Math.sin(c.angle),fz=Math.cos(c.angle),rx=fz,rz=-fx;let dirtyWheels=0,smokeCarry=c.smokeCarry||0,brakeHold=c.brakeHold||0,skidding=false;for(let i=0;i<2;i++){const side=i?1:-1,wheel={x:c.x+(-fx*7.8+rx*side*3.8)*CAR_SCALE,z:c.z+(-fz*7.8+rz*side*3.8)*CAR_SCALE};const asphalt=asphaltAt(wheel.x,wheel.z);if(c.braking&&c.brakeIntensity>.35&&Math.abs(c.v)>8&&asphalt){skidding=true;const prev=c.skidWheels[i];if(prev&&Math.hypot(wheel.x-prev.x,wheel.z-prev.z)>=.55*CAR_SCALE){addSkid(prev,wheel);c.skidWheels[i]=wheel}else if(!prev)c.skidWheels[i]=wheel}else c.skidWheels[i]=null;if(!asphalt)dirtyWheels++;}if(skidding&&tyreSystem.weather!=='rain'){brakeHold=Math.min(1,brakeHold+dt);const smokeRamp=brakeHold,smokeRate=Math.min(60,18+Math.abs(c.v)/worldPerMeter*.65)*1.5;smokeCarry+=dt*smokeRate*smokeRamp*c.brakeIntensity*Math.min(1,Math.abs(c.v)/(24*worldPerMeter));while(smokeCarry>=1){const side=Math.random()<.5?-1:1;emitSmoke(c.x+(-fx*7.8+rx*side*3.8)*CAR_SCALE,c.z+(-fz*7.8+rz*side*3.8)*CAR_SCALE,c);smokeCarry--}}else{brakeHold=0;smokeCarry=0}c.brakeHold=brakeHold;c.smokeCarry=smokeCarry;
 if(dirtyWheels&&tyreSystem.weather!=='rain'&&Math.abs(c.v)>4){c.dustCarry+=dt*Math.min(60,18+Math.abs(c.v)*.65)*dirtyWheels*.75;while(c.dustCarry>=1){const side=Math.random()<.5?-1:1;emitDust(c.x+(-fx*9+rx*side*4)*CAR_SCALE,c.z+(-fz*9+rz*side*4)*CAR_SCALE,c);c.dustCarry--}}else c.dustCarry=0;
}
function updateParticles(dt){for(const p of effects.particles){if(p.life<=0)continue;p.life=Math.max(0,p.life-dt);p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=Math.exp(-dt*1.2);p.vz*=Math.exp(-dt*1.2)}}
function uploadEffects(){if(effects.skidDirty){effects.skidGeometry.attributes.position.needsUpdate=true;effects.skidDirty=false}for(let i=0;i<effects.maxDust;i++){const p=effects.particles[i],age=p.life>0?1-p.life/p.total:1;effects.dustPositions[i*3]=p.x||0;effects.dustPositions[i*3+1]=1;effects.dustPositions[i*3+2]=p.z||0;effects.dustAlpha[i]=p.life>0?Math.min(1,age*8)*(1-age)*.8:0;effects.dustSizes[i]=p.life>0?p.size+age*20*CAR_SCALE:1;effects.dustSmoke[i]=p.life>0&&p.smoke?1:0}for(const name of ['position','alpha','size','smoke'])effects.dustGeometry.attributes[name].needsUpdate=true;effects.dustMaterial.uniforms.pixelHeight.value=innerHeight*renderer.getPixelRatio()}
function numberTexture(value){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,128,128);ctx.strokeStyle='#111';ctx.lineWidth=6;ctx.strokeRect(3,3,122,122);ctx.fillStyle='#111';ctx.font='900 68px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(value).padStart(2,'0'),64,67);const texture=new THREE.CanvasTexture(canvas);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;return texture}
function createCarBodyMaterial(texture,competition){
 const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,toneMapped:false});if(!competition)return material;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,256,512);
 const mask=new THREE.CanvasTexture(canvas);mask.minFilter=mask.magFilter=THREE.LinearFilter;mask.generateMipmaps=false;
 material.userData.bodyDamage={canvas,ctx,mask,state:null,revision:-1};
 material.onBeforeCompile=shader=>{shader.uniforms.bodyDamageMask={value:mask};shader.fragmentShader='uniform sampler2D bodyDamageMask;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=1.0-texture2D(bodyDamageMask,vUv).r*.92;')};
 material.customProgramCacheKey=()=> 'car-body-damage-v1';return material;
}
function updateCarBodyDamage(c){
 const layer=c.sprite.material.userData.bodyDamage,d=c.damage;if(!layer||!d||layer.state===d&&layer.revision===d.bodyRevision)return;
 layer.state=d;layer.revision=d.bodyRevision;const ctx=layer.ctx;ctx.fillStyle='#000';ctx.fillRect(0,0,256,512);
 // Source cars face +Z: the nose is at the bottom and the driver's left is image right.
 const areas={front:[.5,.90,.40,.15],rear:[.5,.08,.40,.13],left:[.87,.50,.17,.32],right:[.13,.50,.17,.32],frontLeft:[.82,.79,.22,.17],frontRight:[.18,.79,.22,.17],rearLeft:[.82,.22,.22,.17],rearRight:[.18,.22,.22,.17]};
 for(const [region,strength] of Object.entries(d.body||{})){if(!strength)continue;const [x,y,rx,ry]=areas[region];ctx.save();ctx.translate(x*256,y*512);ctx.scale(rx*256,ry*512);
  const patch=(px,py,r,alpha)=>{const gradient=ctx.createRadialGradient(px,py,0,px,py,r);gradient.addColorStop(0,'rgba(255,255,255,'+alpha+')');gradient.addColorStop(.4,'rgba(255,255,255,'+alpha*.82+')');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(px-r,py-r,r*2,r*2)};
  patch(0,0,1,strength*.88);for(let i=0;i<7;i++){const angle=i*2.39996;patch(Math.cos(angle)*.42,Math.sin(angle)*.46,.32+(i%3)*.07,strength*.24)}
  ctx.lineWidth=.014;ctx.strokeStyle='rgba(255,255,255,'+strength*.28+')';for(let i=0;i<7;i++){const y=(i-3)*.14;ctx.beginPath();ctx.moveTo(-.55+(i%3)*.08,y);ctx.lineTo(.35+(i%2)*.16,y+.09);ctx.stroke()}ctx.restore();
 }
 layer.mask.needsUpdate=true;
}
function vehicle(texture,i,competition=true){const sprite=new THREE.Sprite(createCarBodyMaterial(texture,competition));sprite.scale.set(12*CAR_SCALE,26*CAR_SCALE,1);sprite.renderOrder=10+i;scene.add(sprite);
const number=new THREE.Sprite(new THREE.SpriteMaterial({map:numberTexture(i),transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));number.scale.set(NUMBER_SIZE,NUMBER_SIZE,1);number.renderOrder=30+i;scene.add(number);
const shadow=new THREE.Sprite(new THREE.SpriteMaterial({map:shadowTexture,color:0x000000,transparent:true,opacity:.32,depthTest:false,depthWrite:false,toneMapped:false}));shadow.scale.set(13*CAR_SCALE,27*CAR_SCALE,1);shadow.renderOrder=2;scene.add(shadow);
const lights=[-1,1].map(side=>{const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color:0xff1005,opacity:.68,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));glow.scale.set(7*CAR_SCALE,5*CAR_SCALE,1);glow.renderOrder=21+i;scene.add(glow);const core=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeCoreTexture,color:0xff2810,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));core.scale.set(2.8*CAR_SCALE,.8*CAR_SCALE,1);core.renderOrder=26+i;scene.add(core);return {side,glow,core}});
const frontLights=[-1,1].map(side=>{const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color:0xfff4ce,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));glow.scale.set(6*CAR_SCALE,5*CAR_SCALE,1);glow.renderOrder=60;scene.add(glow);const beam=new THREE.Sprite(new THREE.SpriteMaterial({map:headlightBeamTexture,color:0xfff4ce,opacity:1.7,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));beam.scale.set(18*CAR_SCALE,46*CAR_SCALE,1);beam.renderOrder=5;scene.add(beam);return {side,glow,beam}});
const hazardLights=[-1,1].flatMap(end=>[-1,1].map(side=>{const lamp=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color:0xffbb00,opacity:1,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));lamp.scale.set(5*CAR_SCALE,4*CAR_SCALE,1);lamp.renderOrder=70;scene.add(lamp);return {end,side,lamp}}));
const brokenLampMarks=competition?[-1,1].flatMap(end=>[-1,1].map(side=>{const lamp=new THREE.Sprite(new THREE.SpriteMaterial({map:brokenLampTexture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));lamp.scale.set(2.2*CAR_SCALE,2.7*CAR_SCALE,1);lamp.renderOrder=86;lamp.visible=false;scene.add(lamp);return {end,side,lamp}})):[];
const c={category:competition?'carros':'carros_apio',sprite,number,numberValue:i,shadow,lights,frontLights,hazardLights,brokenLampMarks,headlights:false,hazards:false,x:0,z:0,angle:0,v:0,vx:0,vz:0,t:0,progress:0,gate:1,lap:0,off:false,index:i,braking:false,brakeIntensity:0,skidWheels:[null,null],dustCarry:0};if(competition)cars.push(c);return c}
function setCarNumber(c,value){if(c.number.material.map)c.number.material.map.dispose();c.number.material.map=numberTexture(value);c.number.material.needsUpdate=true;c.numberValue=value}
function makeSafetyLights(c){
 const lamp=(color,w,h)=>{const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:brakeGlowTexture,color,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending}));sprite.scale.set(w*CAR_SCALE,h*CAR_SCALE,1);sprite.renderOrder=85;scene.add(sprite);return sprite};
 c.roofLights=[{side:-1,lamp:lamp(0xff1608,4,3)},{side:1,lamp:lamp(0x167bff,4,3)}];
 c.flashLights=[-1,1].flatMap(end=>[-1,1].map(side=>({end,side,lamp:lamp(0xffffff,4,4)})));
}
function poseSafetyLights(c){
 const active=c.active&&mode!=='menu'&&mode!=='loading';
 const position=(lamp,f,r)=>{lamp.position.set(c.x+(Math.sin(c.angle)*f+Math.cos(c.angle)*r)*CAR_SCALE,4,c.z+(Math.cos(c.angle)*f-Math.sin(c.angle)*r)*CAR_SCALE);lamp.material.rotation=c.angle};
 for(const l of c.roofLights){position(l.lamp,-3,l.side*2);l.lamp.visible=active&&(Math.floor(lightClock*8)%2===(l.side===-1?0:1))}
 const phase=lightClock%1,doubleFlash=phase<.1||phase>=.2&&phase<.3;
 for(const l of c.flashLights){position(l.lamp,l.end*10.5,l.side*4.2);l.lamp.visible=active&&c.stayOnTrack&&doubleFlash}
}
function teamColors(playerColor=selectedTeam()){return COMPETITOR_COLORS.flatMap(color=>Array.from({length:CARS_PER_COLOR-(color===playerColor?1:0)},()=>color))}
function syncTeamColors(){player.sprite.material.map=textures[selectedTeam()];const colors=teamColors();cars.slice(1).forEach((c,i)=>{c.sprite.material.map=textures[colors[i]]});updatePitNumbers()}
function assignNumbers(){const available=Array.from({length:100},(_,i)=>i);for(let i=available.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[available[i],available[j]]=[available[j],available[i]]}const raw=$('carNumber').value.trim(),chosen=/^\d{1,2}$/.test(raw)?Number(raw):available.shift();const index=available.indexOf(chosen);if(index>=0)available.splice(index,1);setCarNumber(player,chosen);for(const c of cars)if(c!==player)setCarNumber(c,available.shift());updatePitNumbers()}
function playerNickname(){return $('playerNickname').value.trim().replace(/\s+/g,' ').slice(0,20)||'Player'}
function updateLeaderboard(){if(!player||!cars.length)return;const list=$('leaderboardList'),ordered=[...cars].sort((a,b)=>Number(a.retired)-Number(b.retired)||b.progress-a.progress||b.t-a.t);$('leaderboardCount').textContent=ordered.length+' pilotos';const fragment=document.createDocumentFragment();for(const [index,c] of ordered.entries()){const item=document.createElement('li'),position=document.createElement('span'),dot=document.createElement('span'),name=document.createElement('span'),number=document.createElement('span');item.className=c===player?'is-player':'';position.className='leader-position';position.textContent=String(index+1).padStart(2,'0');dot.className='leader-color';const color=COMPETITOR_COLORS.find(key=>textures[key]===c.sprite.material.map);dot.style.backgroundColor=MINIMAP_COLORS[color]||'#fff';name.className='leader-name';name.textContent=c===player?playerNickname():'Piloto '+String(c.numberValue).padStart(2,'0');number.className='leader-car';number.textContent='#'+String(c.numberValue).padStart(2,'0');item.append(position,dot,name,number);if(c.retired)item.title='Abandonou';fragment.append(item)}list.replaceChildren(fragment)}
function pose(c){updateCarBodyDamage(c);c.sprite.position.set(c.x,2,c.z);c.sprite.material.rotation=c.angle;const fx=Math.sin(c.angle),fz=Math.cos(c.angle);c.number.position.set(c.x-fx*ROOF_OFFSET,4,c.z-fz*ROOF_OFFSET);c.number.material.rotation=c.angle;c.shadow.position.set(c.x-coneLighting.direction.x*Math.sqrt(13)*CAR_SCALE,.4,c.z-coneLighting.direction.y*Math.sqrt(13)*CAR_SCALE);c.shadow.material.rotation=c.angle;
 const support=c.category==='carros_apio';c.sprite.visible=c.shadow.visible=!support||c.active;c.number.visible=!support;
 if(c===player&&playerCarModel){const selected=$('carSelect').value==='redbull3d';playerCarModel.pose(c,selected,night,{direction:coneLighting.direction,nightAmount:coneLighting.night,shadowLength:coneLighting.shadowLength,weather:tyreSystem?.weather});if(selected&&playerCarModel.ready){c.sprite.visible=false;c.shadow.visible=false;}}
 if(support&&!c.active){for(const l of c.lights){l.glow.visible=l.core.visible=false}for(const l of c.frontLights){l.glow.visible=l.beam.visible=false}for(const l of [...c.hazardLights,...c.roofLights,...c.flashLights])l.lamp.visible=false;return}
 const active=mode!=='menu'&&mode!=='loading',blink=(c.hazards||c.forcedLimiter)&&lightClock%.8<.4;
 const position=(sprite,forward,side)=>{sprite.position.set(c.x+(fx*forward+fz*side)*CAR_SCALE,3,c.z+(fz*forward-fx*side)*CAR_SCALE);sprite.material.rotation=c.angle};
 for(const l of c.lights){const strength=c.braking?1:c.headlights?1/3:0;for(const lamp of [l.glow,l.core]){position(lamp,-10.7,l.side*3.6);lamp.visible=active&&strength>0&&(!damageSystem||damageSystem.lightWorks(c,-1,l.side));lamp.material.opacity=strength*(lamp===l.glow?.68:1)}}
 for(const l of c.frontLights){position(l.glow,10,l.side*3.6);position(l.beam,22,l.side*3.6);l.glow.visible=l.beam.visible=active&&c.headlights&&(!damageSystem||damageSystem.lightWorks(c,1,l.side));l.glow.material.opacity=.9}
 for(const l of c.hazardLights){position(l.lamp,l.end*10.5,l.side*4.5);l.lamp.visible=active&&blink&&(!damageSystem||damageSystem.lightWorks(c,l.end,l.side))}
 for(const l of c.brokenLampMarks){position(l.lamp,l.end*10.5,l.side*3.6);l.lamp.visible=active&&damageSystem&&!damageSystem.lightWorks(c,l.end,l.side)}
 if(support)poseSafetyLights(c);
}
function buildStartingGrid(){
 if(selectedTrack==='protonPark')return protonParkLayout.grid.map(slot=>{
  const p={x:(slot.x-W/2)*activeMapScale-13*CAR_SCALE-1,z:(slot.y-H/2)*activeMapScale,angle:Math.PI/2};
  const n=nearest(p.x,p.z),t=n.t>.5?n.t-1:n.t,base=at(t);
  return {p,t,lane:-(p.x-base.x)*Math.cos(base.angle)+(p.z-base.z)*Math.sin(base.angle)};
 });
 // Escalone os dois lados em unidades do mundo, inclusive nas curvas antes da largada.
 const grid=[];
 const offset=BODY_HALF_WIDTH+2;
 let distance=BODY_HALF_LENGTH+6;
 for(let i=0;i<TOTAL_RACERS;i++){
  const lane=i%2?offset:-offset;
  let placed=false;
  for(;distance<length/2;distance+=2){
   const t=-distance/length,p=at(t,lane);
   if(!onAsphalt(p)||grid.some(slot=>collisionContact(slot.p,p)))continue;
   grid.push({p,t,lane});
   distance+=BODY_HALF_LENGTH+4;
   placed=true;
   break;
  }
  if(!placed)throw Error('Não há espaço para o grid em '+selectedTrack);
 }
 return grid;
}
function reset(){stopSound();rainEffects.reset();storm=null;minimapZoom=1;minimapHover=null;closeTyreDialog(false);damageSystem?.reset();tyreSystem?.reset();elapsed=0;lapStart=0;best=Infinity;mode='menu';countdown=0;overview=false;contacts=0;environmentTime=0;lightClock=0;raceTimeOfDay='day';setNight(false);updateEnvironment(0);clearEffects();resetCones();for(const k in keys)keys[k]=false;const grid=buildStartingGrid();
 for(const c of cars){
  const {p,t,lane}=grid[c===player?cars.length-1:c.index-1];
  Object.assign(c,p,{v:0,vx:0,vz:0,t:(t+1)%1,progress:t,gate:1,lap:0,off:false,braking:false,brakeIntensity:0,skidWheels:[null,null],dustCarry:0,smokeCarry:0,brakeHold:0,hazards:false,targetLane:lane,laneUntil:0});pose(c)}raceControl?.reset();raceDrones?.reset();if(safetyCar)pose(safetyCar);$('menu').classList.remove('hidden');$('finish').classList.add('hidden');$('toast').style.opacity=0;updateCamera(true);hud()}
function start(){if(mode!=='menu')return;stopSound();enableAudio();saveGameSettings();assignNumbers();tyreSystem?.reset();configureRain();updateTyreHud();raceTimeOfDay=$('timeSelect').value;environmentTime=0;setNight(raceTimeOfDay==='night');updateEnvironment(0);mode='countdown';countdown=3;keys.w=false;keys.arrowup=false;keys.s=false;keys.arrowdown=false;keys[' ']=false;$('menu').classList.add('hidden')}
function respawn(){if(!player||player.inPit||player.damage?.engineBroken||!['race','pause'].includes(mode))return;let p=at(player.t);for(let i=0;i<20;i++){const candidate={...player,...p};if(!cars.slice(1).some(c=>collisionContact(candidate,c)))break;p=at(player.t-(i+1)*.006)}Object.assign(player,p,{v:0,vx:0,vz:0,braking:false,brakeIntensity:0,skidWheels:[null,null],dustCarry:0,smokeCarry:0,brakeHold:0});player.t=nearest(player.x,player.z).t;raceControl?.clearIncident(player);elapsed+=3;pose(player)}
function hud(){if(!player)return;const speed=Math.abs(player.v);$('speed').textContent=Math.round(speed/worldPerMeter*3.6);$('gear').textContent=['R','N',1,2,3,4,5,6,7][raceGear(player,worldPerMeter)+1];$('rpm').style.width=Math.min(100,speed/(95*worldPerMeter)*100)+'%';$('lap').textContent=Math.min(raceLaps,player.lap+1)+' / '+raceLaps;const rank=1+cars.slice(1).filter(c=>!c.retired&&(c.progress>player.progress||(c.progress===player.progress&&c.t>player.t))).length;$('place').classList.toggle('retired',!!player.retired);$('place').textContent=player.retired?'ABANDONO':rank+'º / '+TOTAL_RACERS;$('timer').textContent=format(elapsed);$('help').textContent=mode==='pause'?'PAUSADO · P para continuar':player.off?'FORA DA PISTA · R para reposicionar (+3 s)':'W/↑ acelera · S/↓ ré · Espaço freio de mão · P pausa · R volta · C câmera';updateLightHud();updateRaceControlHud();updateDamageHud();updateTyreHud();updateLeaderboard();mini()}
function updateLightHud(){const usable=['race','pause','countdown'].includes(mode);$('headlightBtn').disabled=$('hazardBtn').disabled=!usable;$('headlightBtn').setAttribute('aria-pressed',String(player.headlights));$('hazardBtn').disabled=!usable||player.forcedLimiter;$('hazardBtn').setAttribute('aria-pressed',String(player.hazards||player.forcedLimiter));$('headlightBtn').classList.toggle('active',player.headlights);$('hazardBtn').classList.toggle('active',player.hazards||player.forcedLimiter);$('pitStatus').classList.toggle('hidden',!player.hazards&&!player.forcedLimiter&&!player.inPit);$('lightStatus').textContent=(night?'NOITE':raceTimeOfDay==='dusk'?'ENTARDECER':'DIA')+' | '+(player.headlights?'FARÓIS LIGADOS':'FARÓIS DESLIGADOS')}
function format(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+(s%60).toFixed(2).padStart(5,'0')}
function minimapMarkers(width,height){
 const placed=[],radius=width<240?6.5:7.5,view=minimapView(width,height);
 for(const c of [player,...cars.filter(c=>c!==player)]){
  if(c.retired)continue;
  const x=((c.x/(W*activeMapScale)+.5)-view.left)*width*minimapZoom,y=((c.z/(H*activeMapScale)+.5)-view.top)*height*minimapZoom;
  if(x<0||x>width||y<0||y>height)continue;
  const key=COMPETITOR_COLORS.find(key=>textures[key]===c.sprite.material.map),color=MINIMAP_COLORS[key]||'#fff',rgb=parseInt(color.slice(1),16),brightness=.299*(rgb>>16)+.587*((rgb>>8)&255)+.114*(rgb&255);
  placed.push({c,x,y,r:c===player?radius+1:radius,color,textColor:brightness>145?'#10151b':'#fff',label:String(c.numberValue).padStart(2,'0')});
 }
 // Keep every marker at its true position; compact dense groups instead of moving them off track.
 for(const p of placed){const distance=placed.reduce((best,other)=>other===p?best:Math.min(best,Math.hypot(p.x-other.x,p.y-other.y)),Infinity);if(p.c!==player)p.r=Math.max(2.5,Math.min(radius,(distance-1)/2));p.showNumber=p.c===player||p.r>=6}
 return placed;
}
function minimapView(width,height){const span=1/minimapZoom;if(minimapZoom===1)return {left:0,top:0,span};return {left:THREE.MathUtils.clamp(player.x/(W*activeMapScale)+.5-span/2,0,1-span),top:THREE.MathUtils.clamp(player.z/(H*activeMapScale)+.5-span/2,0,1-span),span}}
function zoomMinimap(direction){if(!player||!map)return;minimapZoom=THREE.MathUtils.clamp(minimapZoom*(direction>0?2:.5),1,16);minimapHover=null;mini()}
$('minimapZoomIn').onclick=()=>zoomMinimap(1);$('minimapZoomOut').onclick=()=>zoomMinimap(-1);
$('minimap').addEventListener('pointermove',event=>{const rect=$('minimap').getBoundingClientRect();minimapHover={x:event.clientX-rect.left,y:event.clientY-rect.top};if(player)mini()});$('minimap').addEventListener('pointerleave',()=>{minimapHover=null;if(player)mini()});
function mini(){
 const cv=$('minimap'),ctx=cv.getContext('2d'),width=cv.clientWidth||280,height=width*H/W,dpr=Math.min(window.devicePixelRatio||1,2);
 if(cv.width!==Math.round(width*dpr)||cv.height!==Math.round(height*dpr)){cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr)}
 const view=minimapView(width,height);ctx.setTransform(cv.width/width,0,0,cv.height/height,0,0);ctx.fillStyle='#101820';ctx.fillRect(0,0,width,height);ctx.drawImage(map,-view.left*width*minimapZoom,-view.top*height*minimapZoom,width*minimapZoom,height*minimapZoom);ctx.fillStyle='#08101755';ctx.fillRect(0,0,width,height);
 const mx=x=>((x/(W*activeMapScale)+.5)-view.left)*width*minimapZoom,mz=z=>((z/(H*activeMapScale)+.5)-view.top)*height*minimapZoom;
 if(pitLane){ctx.beginPath();pitLane.points.forEach((p,i)=>i?ctx.lineTo(mx(p.x),mz(p.z)):ctx.moveTo(mx(p.x),mz(p.z)));ctx.lineWidth=1.5;ctx.strokeStyle='#ffda50';ctx.stroke()}
 if(safetyCar?.active){const x=mx(safetyCar.x),y=mz(safetyCar.z);ctx.fillStyle='#ffda50';ctx.strokeStyle='#111820';ctx.lineWidth=2;ctx.fillRect(x-8,y-6,16,12);ctx.strokeRect(x-8,y-6,16,12);ctx.fillStyle='#111820';ctx.font='800 8px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('SC',x,y)}
 const markers=minimapMarkers(width,height);
 // Draw the player's double outline last so its team color and number stay visible.
 for(const p of [...markers.filter(p=>p.c!==player),...markers.filter(p=>p.c===player)]){const isPlayer=p.c===player;if(isPlayer){ctx.beginPath();ctx.arc(p.x,p.y,p.r+2,0,Math.PI*2);ctx.fillStyle='#10151b';ctx.fill();ctx.strokeStyle='#d9ff3f';ctx.lineWidth=1.5;ctx.stroke()}ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=p.color;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=p.showNumber?1: .6;ctx.stroke();if(p.showNumber){ctx.fillStyle=p.textColor;ctx.font=`800 ${width<240?8:9}px Arial,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.label,p.x,p.y+.5)}}
 const hovered=minimapHover&&markers.filter(p=>Math.hypot(p.x-minimapHover.x,p.y-minimapHover.y)<=Math.max(6,p.r)).sort((a,b)=>Math.hypot(a.x-minimapHover.x,a.y-minimapHover.y)-Math.hypot(b.x-minimapHover.x,b.y-minimapHover.y))[0];
 if(hovered){const label=(hovered.c===player?'Você · ':'Carro · ')+'#'+hovered.label;ctx.font='700 10px Arial,sans-serif';const tw=ctx.measureText(label).width+12,x=THREE.MathUtils.clamp(hovered.x-tw/2,2,width-tw-2),y=hovered.y>30?hovered.y-28:hovered.y+12;ctx.fillStyle='#10151bf2';ctx.fillRect(x,y,tw,19);ctx.strokeStyle=hovered.color;ctx.lineWidth=1;ctx.strokeRect(x,y,tw,19);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,x+tw/2,y+9.5)}
 const number=String(player.numberValue).padStart(2,'0');$('minimapPlayer').textContent='Você · #'+number;$('minimapZoomOut').disabled=minimapZoom===1;$('minimapZoomIn').disabled=minimapZoom===16;$('minimapZoomLevel').textContent=minimapZoom+'×';cv.setAttribute('aria-label','Mapa do circuito com posições reais dos carros. Seu carro: '+number+'. Zoom '+minimapZoom+' vezes. Amplie para identificar carros agrupados.');
}
function updateCamera(full=false){const aspect=innerWidth/innerHeight;let h=full||overview?Math.max(H*activeMapScale,W*activeMapScale/aspect):Math.max(280,300/aspect)*.8,cx=full||overview?0:player.x,cz=full||overview?0:player.z;camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.position.set(cx,1500,cz);camera.lookAt(cx,0,cz);camera.updateProjectionMatrix()}
function lapUpdate(c,n){let delta=n.t-c.t;if(delta>.5)delta--;if(delta<-.5)delta++;if(n.dist<65&&c.off!==true&&Math.abs(delta)<.03){c.progress+=delta;const gate=Math.floor(n.t*16);if(gate===c.gate)c.gate++;if(c.gate===16&&c.t>.5&&n.t<.5&&delta>0){c.gate=1;c.lap++;if(c===player){best=Math.min(best,elapsed-lapStart);lapStart=elapsed;if(c.lap>=raceLaps&&(!raceControl||raceControl.canFinish(c)))finishRace()}}}c.t=n.t}
function bodyRadius(c,nx,nz){const fx=Math.sin(c.angle),fz=Math.cos(c.angle);return Math.abs(nx*fx+nz*fz)*BODY_HALF_LENGTH+Math.abs(nx*fz-nz*fx)*BODY_HALF_WIDTH}
function collisionContact(a,b){if(Math.abs(a.x-b.x)>BODY_DIAMETER||Math.abs(a.z-b.z)>BODY_DIAMETER)return null;const dx=b.x-a.x,dz=b.z-a.z;let depth=Infinity,nx=0,nz=0;for(const angle of [a.angle,b.angle]){const fx=Math.sin(angle),fz=Math.cos(angle);for(const [x,z] of [[fx,fz],[fz,-fx]]){const projection=dx*x+dz*z,overlap=bodyRadius(a,x,z)+bodyRadius(b,x,z)-Math.abs(projection);if(overlap<=0)return null;if(overlap<depth){depth=overlap;const direction=projection<0?-1:1;nx=x*direction;nz=z*direction}}}return {depth,nx,nz}}
function resolveCollisions(bodies=cars){let count=0;const touched=new Set();for(let iteration=0;iteration<18;iteration++){let overlapFound=false;for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){const a=bodies[i],b=bodies[j],hit=collisionContact(a,b);if(!hit)continue;overlapFound=true;touched.add(a);touched.add(b);if(iteration===0)count++;const {nx,nz,depth}=hit,correction=depth+.015,weightA=a.category==='carros_apio'?0:b.category==='carros_apio'?1:.5,weightB=1-weightA;if(trackWalls){
 if(weightA)trackWalls.move(a,-nx*correction*weightA,-nz*correction*weightA);
 if(weightB)trackWalls.move(b,nx*correction*weightB,nz*correction*weightB);
}else{
 a.x-=nx*correction*weightA;a.z-=nz*correction*weightA;b.x+=nx*correction*weightB;b.z+=nz*correction*weightB;
}
const relative=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;if(iteration===0&&relative<0){const level=damageSystem?.recordCollision(a,b,-relative,nx,nz);
 const kmh=-relative/worldPerMeter*3.6;
 if(!level&&kmh>=12&&kmh<damageSystem.settings.brakedMinimumKmh)audio.impact(a,b,null,kmh,false,false,player,worldPerMeter);
 raceControl?.recordCollision(a,b,-relative)}if(relative<0){const impulse=-relative*.51;a.vx-=nx*impulse;a.vz-=nz*impulse;b.vx+=nx*impulse;b.vz+=nz*impulse;const tangent=(b.vx-a.vx)*(-nz)+(b.vz-a.vz)*nx,friction=THREE.MathUtils.clamp(-tangent*.5,-impulse*.13,impulse*.13);a.vx-=(-nz)*friction;a.vz-=nx*friction;b.vx+=(-nz)*friction;b.vz+=nx*friction;}}
if(!overlapFound)break;}for(const c of touched){if(c.category==='carros_apio')continue;const projected=c.vx*Math.sin(c.angle)+c.vz*Math.cos(c.angle);c.v=c===player?THREE.MathUtils.clamp(projected,-30*worldPerMeter,carSpeedCap(c)):THREE.MathUtils.clamp(projected,0,carSpeedCap(c))}contacts+=count;return count}
function passingLaneStatus(ai,t,lane){const base=at(t),p=at(t,lane),future=at(t+Math.min(35,14+ai.v*.25)/length,lane),fx=Math.sin(base.angle),fz=Math.cos(base.angle);let safe=onAsphalt(p)&&onAsphalt(future),frontGap=180;
for(const other of cars){if(other===ai||other.inPit)continue;const dx=other.x-base.x,dz=other.z-base.z,along=dx*fx+dz*fz,otherLane=-dx*fz+dz*fx;if(Math.abs(otherLane-lane)>BODY_HALF_WIDTH*2+.8)continue;const clearance=BODY_HALF_LENGTH+bodyRadius(other,fx,fz);if(Math.abs(along)<clearance+3)safe=false;if(along<0&&-along<clearance+5+Math.max(0,other.v-ai.v)*.65)safe=false;if(along>0)frontGap=Math.min(frontGap,along-clearance)}return {lane,safe,frontGap}}
function choosePassingLane(ai,t){if(!Number.isFinite(ai.targetLane))ai.targetLane=0;const current=passingLaneStatus(ai,t,ai.targetLane);if(elapsed<(ai.laneUntil||0))return ai.targetLane;if(!current.safe||current.frontGap<12+ai.v*.5){const choices=PASSING_LANES.map(lane=>passingLaneStatus(ai,t,lane)).filter(s=>s.safe);choices.sort((a,b)=>(b.frontGap-Math.abs(b.lane-ai.targetLane)*.65)-(a.frontGap-Math.abs(a.lane-ai.targetLane)*.65));const next=choices[0];if(next&&next.lane!==ai.targetLane&&(!current.safe||next.frontGap>current.frontGap+10)){ai.targetLane=next.lane;ai.laneUntil=elapsed+1.3}}return ai.targetLane}
function aiControls(ai,dt){if(ai.damage?.engineBroken){const n=nearest(ai.x,ai.z),goal=at(n.t+Math.min(24,12+ai.v*.2)/length),desired=Math.atan2(goal.x-ai.x,goal.z-ai.z),error=Math.atan2(Math.sin(desired-ai.angle),Math.cos(desired-ai.angle)),turnRate=Math.min(2.3,Math.abs(ai.v)/(17*CAR_SCALE)*Math.tan(.5));ai.angle+=THREE.MathUtils.clamp(error,-turnRate*dt,turnRate*dt);ai.braking=false;return}const tyre=tyreDynamics(ai),plan=raceControl?.aiPlan(ai);if(plan?.stop){ai.v=ai.vx=ai.vz=0;ai.braking=true;ai.brakeIntensity=1;return}const n=nearest(ai.x,ai.z),lane=plan?plan.lane:choosePassingLane(ai,n.t),lookahead=Math.min(44*tyre.performance,18*tyre.performance+ai.v*.3),goal=at(n.t+lookahead/length,lane),route=at(n.t),ahead=at(n.t+.007*tyre.performance),desired=Math.atan2(goal.x-ai.x,goal.z-ai.z),error=Math.atan2(Math.sin(desired-ai.angle),Math.cos(desired-ai.angle)),turnRate=Math.min(2.3*Math.sqrt(tyre.traction),ai.v/(17*CAR_SCALE)*Math.tan(.5)*tyre.traction);ai.angle+=THREE.MathUtils.clamp(error,-turnRate*dt,turnRate*dt);
const bend=Math.abs(Math.atan2(Math.sin(ahead.angle-route.angle),Math.cos(ahead.angle-route.angle)));let target=(65+((ai.index-1)%12)*1.3)*worldPerMeter*tyre.performance*Math.sqrt(tyre.traction)/(1+bend*3.4*tyre.performance+Math.abs(error)*.6);if(ai.off)target=Math.min(target,22*worldPerMeter);
if(plan?.minSpeed)target=Math.max(target,plan.minSpeed);const fx=Math.sin(ai.angle),fz=Math.cos(ai.angle);for(const other of cars){if(other===ai||other.inPit)continue;const dx=other.x-ai.x,dz=other.z-ai.z,along=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);if(along>0&&lateral<BODY_HALF_WIDTH*2+1){const gap=along-BODY_HALF_LENGTH-bodyRadius(other,fx,fz);if(gap<10+ai.v*.45)target=Math.min(target,Math.max(0,other.vx*fx+other.vz*fz+(gap-8)*1.1))}}
if(plan)target=Math.min(target,plan.maxSpeed);const change=THREE.MathUtils.clamp(target-ai.v,-32*worldPerMeter*tyre.traction*dt,16*worldPerMeter*tyre.performance*tyre.traction*dt);ai.braking=change<-2*worldPerMeter*dt;ai.brakeIntensity=ai.braking?Math.min(1,-change/(32*worldPerMeter*dt)):0;ai.v=Math.max(0,ai.v+change)}
function integrate(c,dt){damageSystem?.applyPhysics(c,dt);const tyre=tyreDynamics(c),grip=1-Math.exp(-(c.off?3:12)*tyre.traction*dt);c.vx+=(Math.sin(c.angle)*c.v-c.vx)*grip;c.vz+=(Math.cos(c.angle)*c.v-c.vz)*grip;if(c.braking&&Math.abs(c.v)<.4){c.vx=0;c.vz=0}if(trackWalls){trackWalls.move(c,c.vx*dt,c.vz*dt);return}const limitX=W*activeMapScale/2-16,limitZ=H*activeMapScale/2-16;c.x=THREE.MathUtils.clamp(c.x+c.vx*dt,-limitX,limitX);c.z=THREE.MathUtils.clamp(c.z+c.vz*dt,-limitZ,limitZ)}
function step(dt){if(mode!=='race')return;elapsed+=dt;if(tyreSystem?.updateWeather())configureRain();raceControl?.beforeStep(dt);const c=player;for(const body of cars)body.off=body.inPit?false:!onAsphalt(body);
if(!c.inPit&&!c.damage?.engineBroken){
const gas=!!(keys.w||keys.arrowup),reverse=!!(keys.s||keys.arrowdown),handbrake=keys[' '],steer=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),roughDrag=c.off?16+Math.max(0,Math.abs(c.v)/worldPerMeter-24)*1.7:0;
const tyre=tyreDynamics(c),performance=tyre.performance;
const speedMps=Math.abs(c.v)/worldPerMeter;
const throttle=(gas===reverse?0:gas?19:-12)*performance*tyre.traction;
const drag=(2.1+.0015*(speedMps/performance)**2)*performance+roughDrag;
c.braking=!!handbrake;c.brakeIntensity=handbrake?1:0;
const resistance=(handbrake?48*tyre.traction:drag)*worldPerMeter*dt;
const roll=Math.sign(c.v)*Math.max(0,Math.abs(c.v)-resistance);
if(handbrake)c.v=roll;
else{
 // A resistência não pode inverter o sentido. Fora do asfalto, reduza a força motriz em alta velocidade.
 const acceleration=c.off?throttle*16/Math.max(16,speedMps):throttle;
 c.v=THREE.MathUtils.clamp(roll+acceleration*worldPerMeter*dt,-30*worldPerMeter,carSpeedCap(c));
}
c.angle-=steer*Math.sign(c.v)*Math.min(1.8*Math.sqrt(tyre.traction),Math.abs(c.v)/(17*CAR_SCALE)*Math.tan(.44)*tyre.traction)*dt;
}
for(const ai of cars.slice(1))if(!ai.inPit)aiControls(ai,dt);for(const body of cars)enforcePitLimiter(body);for(const body of cars)if(!body.inPit)integrate(body,dt);const bodies=cars.filter(body=>!body.inPit);if(safetyCar?.active&&!safetyCar.inPit)bodies.push(safetyCar);resolveCollisions(bodies);resolveConeCollisions(bodies);updateCones(dt);for(const body of cars)enforcePitLimiter(body);damageSystem?.updateContacts();for(const body of cars){if(body.inPit)continue;body.off=!onAsphalt(body);lapUpdate(body,nearest(body.x,body.z));updateVehicleEffects(body,dt)}raceControl?.afterStep(dt);if(mode==='race'&&player.lap>=raceLaps&&raceControl?.canFinish(player))finishRace();for(const body of cars){tyreSystem?.update(body,dt);if(body!==player){const choice=tyreSystem?.recommend(body);if(choice)raceControl?.requestTyreChange(body,choice)}updateDamageEffects(body,dt)}updateDamageParticles(dt);updateParticles(dt);raceDrones?.update(dt);
}
let last=0,accumulator=0,uiTime=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-(last||now))/1000);last=now;if(mode==='race')updateEnvironment(dt);updatePitLighting();if(['countdown','race','finish'].includes(mode))lightClock+=dt;if(mode==='countdown'){countdown-=dt;$('toast').style.opacity=1;$('toast').textContent=Math.max(1,Math.ceil(countdown));if(countdown<=0){mode='race';$('toast').style.opacity=0}}accumulator+=dt;while(accumulator>=1/120){step(1/120);accumulator-=1/120}updatePitWands();cars.forEach(pose);if(safetyCar)pose(safetyCar);uploadEffects();uploadDamageEffects();updateCamera(mode==='menu');
 if(mode==='race'||mode==='countdown')storm=rainEffects.update(dt,camera,cars,worldPerMeter,innerHeight*renderer.getPixelRatio(),coneLighting.night,overview);
 updateSound(dt);renderRaceDrones();renderer.render(scene,camera);uiTime+=dt;if(uiTime>.08){hud();uiTime=0}}
function pause(){if(mode==='race'){stopSound();mode='pause';keys.w=false;keys.arrowup=false;keys.s=false;keys.arrowdown=false;keys[' ']=false}else if(mode==='pause'){enableAudio();mode='race'}hud()}
addEventListener('keydown',e=>{if(!$('tyrePitDialog').classList.contains('hidden')){if(e.key==='Escape'||(e.key.toLowerCase()==='t'&&!e.target.closest?.('select'))){e.preventDefault();closeTyreDialog()}else if(e.key==='Tab'){const focusable=[...$('tyrePitDialog').querySelectorAll('select,button')],first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}return}if(e.target.closest?.('input,select,textarea,[contenteditable]')||(e.key==='Enter'&&e.target.closest?.('button')))return;const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys[k]=true;if(!e.repeat){if(k==='m')toggleSound();if(k==='p')pause();if(k==='r')respawn();if(k==='c')overview=!overview;if(k==='t')openTyreDialog();if(k==='l')toggleHeadlights();if(k==='h')toggleHazards();if(k==='b'&&mode==='race')raceControl?.requestPit();if(k==='enter')start()}});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);addEventListener('blur',()=>{if(audio.preview)stopSound();for(const k in keys)keys[k]=false;if(mode==='race')pause()});
document.querySelectorAll('.touch button').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();keys[b.dataset.key]=true;b.setPointerCapture(e.pointerId)};for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>keys[b.dataset.key]=false)});
for(const [id,title] of audio.samples)$('sfxDemo').add(new Option(title,id));
syncSound();$('sfxDemo').value=$('sfxEngine').value;
$('soundBtn').onclick=$('soundToggle').onclick=toggleSound;
$('sfxVolume').oninput=()=>{sound.volume=Number($('sfxVolume').value)/100;sound.muted=false;syncSound();saveGameSettings()};
$('sfxEngine').onchange=()=>{stopSound();sound.turbo=$('sfxEngine').value==='turbo';$('sfxDemo').value=$('sfxEngine').value;syncSound();saveGameSettings()};
$('sfxDemo').onchange=stopSound;
$('sfxPlay').onclick=()=>{
 if(audio.preview){stopSound();return}
 if(sound.muted||!sound.volume)toggleSound();
 if(audio.listen($('sfxDemo').value))$('sfxPlay').textContent='Parar';
 else $('sfxHint').textContent='O navegador não conseguiu iniciar o áudio.';
};
document.querySelectorAll('[data-menu-view]').forEach(button=>button.addEventListener('click',stopSound));
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSound();if(mode==='race')pause()}});
window.addEventListener('pagehide',stopSound);
$('servePenaltyBtn').onclick=()=>{if(mode==='race')raceControl?.requestPit()};$('headlightBtn').onclick=toggleHeadlights;$('hazardBtn').onclick=toggleHazards;$('startBtn').onclick=start;$('resetBtn').onclick=()=>player&&reset();$('againBtn').onclick=()=>{reset();start()};$('carSelect').onchange=()=>{if(player)syncTeamColors()};$('carSelect').addEventListener('change',()=>{const option=$('carSelect').selectedOptions[0],imageNames={white:'Porsche GT3 RS - Branco.png',green:'Porsche GT3 RS - Verde.png',blue:'Porsche GT3 RS - Azul.png',red:'Porsche GT3 RS - Vermelho.png',black:'Porsche GT3 RS - Preto.png',orange:'Porsche GT3 RS - Laranja.png',purple:'Porsche GT3 RS - Roxo.png',cyan:'Porsche GT3 RS - Ciano.png',pink:'Porsche GT3 RS - Rosa.png',monster:'Porsche GT3 RS - Monster Energy.png',redbull:'Porsche GT3 RS - Red Bull.png',darkyellow:'Porsche GT3 RS - Amarelo Escuro.png',redbull3d:REDBULL_PREVIEW};$('menuCarName').textContent=option.textContent;$('menuCarImage').src=ASSETS[imageNames[option.value]];$('menuCarImage').alt=option.textContent});$('carSelect').dispatchEvent(new Event('change'));const menuTitles={carros:'Escolha seu carro',circuitos:'Escolha seu circuito',corrida:'Preparar corrida'};document.querySelectorAll('[data-menu-view]').forEach(button=>button.addEventListener('click',()=>{const view=button.dataset.menuView;document.querySelectorAll('[data-menu-view]').forEach(item=>{item.classList.toggle('active',item===button);if(item===button)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current')});document.querySelectorAll('[data-menu-panel]').forEach(panel=>panel.classList.toggle('d-none',panel.dataset.menuPanel!==view));$('menuTitle').textContent=menuTitles[view]}));$('fullBtn').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
for(const v of SUPPORT_VEHICLES){const card=document.createElement('article');card.className='support-vehicle-card';card.dataset.vehicleCategory=v.category;card.dataset.supportVehicle=v.id;const image=document.createElement('img');image.src=ASSETS['apoio/'+v.file];image.alt=v.name;const title=document.createElement('h2');title.textContent=v.name;const role=document.createElement('p');role.textContent=v.role;card.append(image,title,role);$('supportVehicleList').append(card)}
document.querySelectorAll('[data-vehicle-category]').forEach(button=>{if(button.tagName!=='BUTTON')return;button.addEventListener('click',()=>{const category=button.dataset.vehicleCategory;document.querySelectorAll('.vehicle-category-switch button').forEach(item=>{item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button))});document.querySelectorAll('[data-vehicle-panel]').forEach(panel=>panel.classList.toggle('d-none',panel.dataset.vehiclePanel!==category))})});
document.querySelectorAll('[data-tyre-image]').forEach(img=>img.src=ASSETS[TYRE_IMAGE]);
for(const [key,label] of Object.entries({frontLeft:'DE',frontRight:'DD',rearLeft:'TE',rearRight:'TD'})){const row=document.createElement('div');row.className='tyre-wheel';const name=document.createElement('span');name.textContent=label;const bar=document.createElement('progress');bar.id='tyreWear-'+key;bar.max=100;bar.value=100;bar.setAttribute('aria-label','Vida útil do pneu '+label);const percent=document.createElement('span');percent.id='tyrePercent-'+key;percent.textContent='100%';row.append(name,bar,percent);$('tyreWearBars').append(row)}
for(const id of ['tyreTypeSelect','tyreCompoundSelect','weatherSelect','timeSelect','pitTyreType','pitTyreCompound'])$(id).addEventListener('change',updateTyreMenu);
$('tyrePitBtn').onclick=openTyreDialog;$('cancelTyrePitBtn').onclick=()=>closeTyreDialog();$('confirmTyrePitBtn').onclick=()=>{if(raceControl.requestTyreChange(player,{type:$('pitTyreType').value,compound:$('pitTyreCompound').value})){closeTyreDialog();updateTyreHud()}};
$('lapSelect').replaceChildren(...Array.from({length:99},(_,i)=>new Option((i+1)+(i===0?' volta':' voltas'),String(i+1),i===2,i===2)));
const chooseStored=(id,key,allowed)=>{const value=savedGameSettings[key];if(typeof value==='string'&&allowed.includes(value))$(id).value=value};
chooseStored('carSelect','car',[...COMPETITOR_COLORS,'redbull3d']);$('carSelect').dispatchEvent(new Event('change'));chooseStored('tyreTypeSelect','tyreType',['dry','wet']);chooseStored('tyreCompoundSelect','tyreCompound',['fast','medium','durable']);chooseStored('weatherSelect','weather',['sun','cloudy','rain','sunToRain','rainToSun']);chooseStored('lapSelect','laps',Array.from({length:99},(_,i)=>String(i+1)));chooseStored('timeSelect','time',['day','dusk','night']);
if(typeof savedGameSettings.number==='string'&&/^\d{0,2}$/.test(savedGameSettings.number))$('carNumber').value=savedGameSettings.number;
if(typeof savedGameSettings.nickname==='string')$('playerNickname').value=savedGameSettings.nickname.slice(0,20);
$('lapSelect').addEventListener('change',()=>{if(mode!=='menu'&&mode!=='loading')return;raceLaps=Number($('lapSelect').value);document.querySelectorAll('[data-lap-total]').forEach(el=>el.textContent=raceLaps);$('raceLapSummary').textContent=raceLaps+(raceLaps===1?' volta':' voltas');updateTyreMenu();hud()});$('lapSelect').dispatchEvent(new Event('change'));
document.querySelectorAll('[data-track-select]').forEach(card=>{const choose=()=>{applyTrack(card.dataset.trackSelect);saveGameSettings()};card.addEventListener('click',choose);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose()}})});
for(const id of ['carSelect','carNumber','playerNickname','tyreTypeSelect','tyreCompoundSelect','weatherSelect','lapSelect','timeSelect'])$(id).addEventListener(id==='carNumber'||id==='playerNickname'?'input':'change',saveGameSettings);
async function init(){try{renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.NoToneMapping;$('game').appendChild(renderer.domElement);scene=new THREE.Scene();scene.background=new THREE.Color('#1b2420');camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,3000);camera.up.set(0,0,-1);
const trackPieceNames=['pista/pecas/curva_direita_01.png','pista/pecas/curva_esquerda_01.png','pista/pecas/reta_01.png','pista/pecas/retorno_360_01.png'];const names=['Porsche GT3 RS - Branco.png','Porsche GT3 RS - Verde.png','Porsche GT3 RS - Azul.png','Porsche GT3 RS - Vermelho.png','Porsche GT3 RS - Preto.png','Porsche GT3 RS - Laranja.png','Porsche GT3 RS - Roxo.png','Porsche GT3 RS - Ciano.png','Porsche GT3 RS - Rosa.png','Porsche GT3 RS - Monster Energy.png','Porsche GT3 RS - Red Bull.png','Porsche GT3 RS - Amarelo Escuro.png'];const [pieceImages,interlagosImage,routeData,protonParkImage,protonParkRoute,images,cones,wand,entryWand]=await Promise.all([Promise.all(trackPieceNames.map(load)),load('Asset - Circuito de Interlagos Top-down.png'),fetch(INTERLAGOS_ROUTE_URL).then(r=>r.json()),fetch(ASSETS['proton_park_v4.svg']).then(r=>r.text()),fetch(PROTON_PARK_ROUTE_URL).then(r=>r.json()),Promise.all(names.map(load)),Promise.all(CONE_IMAGES.map(load)),load(PIT_WAND),load(PIT_ENTRY_WAND)]);wandMaps=createWandMaps(wand);entryWandMaps=createWandMaps(entryWand,true);coneTextures=cones.map(tex);trackMaps={modular:createTrackMap(pieceImages),interlagos:(()=>{const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;canvas.getContext('2d').drawImage(interlagosImage,0,0,W,H);return canvas})(),protonPark:await createProtonParkMap(protonParkImage)};trackRoutes={modular:MODULAR_POINTS,interlagos:routeData.points,protonPark:protonParkRoute.points};const startupTrack=['modular','interlagos','protonPark'].includes(savedGameSettings.track)?savedGameSettings.track:'protonPark';selectedTrack=startupTrack;map=trackMaps[startupTrack];setRoute(trackRoutes[startupTrack],TRACK_MAP_SCALE[startupTrack]);baseMesh=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial());baseMesh.rotation.x=-Math.PI/2;scene.add(baseMesh);applyTrack(startupTrack);

['white','green','blue','red','black','orange','purple','cyan','pink','monster','redbull','darkyellow'].forEach((key,i)=>textures[key]=carTex(images[i]));const shadowCanvas=document.createElement('canvas');shadowCanvas.width=256;shadowCanvas.height=512;const shadowCtx=shadowCanvas.getContext('2d');shadowCtx.filter='blur(9px)';shadowCtx.drawImage(textures.white.image,0,0);shadowCtx.filter='none';shadowCtx.globalCompositeOperation='source-in';shadowCtx.fillStyle='#000';shadowCtx.fillRect(0,0,256,512);shadowTexture=new THREE.CanvasTexture(shadowCanvas);initEffects();rebuildTrackLights();updateEnvironment(0);player=vehicle(textures[selectedTeam()],0);teamColors().forEach(key=>vehicle(textures[key],cars.length));safetyCar=vehicle(carTex(await load('apoio/'+SUPPORT_VEHICLES[0].file)),TOTAL_RACERS,false);makeSafetyLights(safetyCar);initDamageSystem();rainEffects=createRainEffects(scene,asphaltAt);initTyreSystem();initRaceControl();await initRaceDrones();playerCarModel=createPlayerCarModel({scene,length:BODY_HALF_LENGTH*2,renderer});try{await playerCarModel.load()}catch(error){console.error('Falha ao carregar o Porsche Red Bull 3D',error);const option=$('carSelect').querySelector('[value=redbull3d]');option.disabled=true;option.textContent+=' · indisponível';if($('carSelect').value==='redbull3d'){$('carSelect').value='redbull';$('carSelect').dispatchEvent(new Event('change'));saveGameSettings()}}reset();updateTyreMenu();renderer.render(scene,camera);$('bootFallback').classList.add('hidden');$('startBtn').querySelector('span').textContent='Iniciar corrida';window.__gameReady=true;requestAnimationFrame(frame);
window.__raceDebug={rainEffects,tyreDynamics,get storm(){return storm},get playerCarModel(){return playerCarModel},get trackWalls(){return trackWalls},get raceDrones(){return raceDrones},renderRaceDrones,get coneGroups(){return coneGroups},get trackCones(){return trackCones},resolveConeCollisions,updateCones,positionPit,get protonParkLayout(){return protonParkLayout},applyTrack,tyreSystem,damageSystem,raceControl,safetyCar,get pitLane(){return pitLane},snapshot:()=>({mode,track:selectedTrack,elapsed,player:{x:player.x,z:player.z,v:player.v,angle:player.angle,lap:player.lap,off:player.off,gate:player.gate},shadow:{x:player.shadow.position.x,z:player.shadow.position.z,angle:player.shadow.material.rotation},camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z,up:camera.up.toArray()},effects:{skidSegments:Math.min(effects.skidCount,effects.maxSkids),dustActive:effects.particles.filter(p=>p.life>0).length,dustEmitted:effects.dustEmitted},contacts,drawCalls:renderer.info.render.calls}),step,nearest,at,reset,start,keys,player,cars,lapUpdate,asphaltAt,onAsphalt,get points(){return points},get samples(){return samples},get surfaceMask(){return surfaceMask},collisionContact,resolveCollisions,integrate,pose,updateVehicleEffects,updateParticles,effects,get worldPerMeter(){return worldPerMeter},get length(){return length},CAR_SCALE,BODY_HALF_WIDTH,BODY_HALF_LENGTH,PASSING_LANES,passingLaneStatus,choosePassingLane,renderCapture:()=>{renderer.render(scene,camera);return renderer.domElement.toDataURL()}};
}catch(err){console.error(err);$('bootStatus').textContent='Falha ao iniciar: '+err.message;$('startBtn').textContent='FALHA AO CARREGAR';$('startBtn').disabled=true}}
addEventListener('resize',()=>{if(renderer){renderer.setSize(innerWidth,innerHeight);if(player)updateCamera(mode==='menu')}});init();
})();
