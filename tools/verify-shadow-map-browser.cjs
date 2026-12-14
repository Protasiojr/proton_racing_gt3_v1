const fs=require('node:fs'),path=require('node:path');
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
if(process.argv.includes('--mobile'))script=script.replace("await call('Page.enable');", "await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});");
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
async function exercise(){
 const d=window.__raceDebug,p=d.player,model=d.playerCarModel;
 const assert=(v,message)=>{if(!v)throw Error(message)};
 const select=document.getElementById('carSelect');select.value='redbull3d';select.dispatchEvent(new Event('change'));
 d.start();
 for(let i=0;i<240&&d.snapshot().mode!=='race';i++)await new Promise(r=>setTimeout(r,100));
 assert(d.snapshot().mode==='race','Início da corrida');
 if(d.snapshot().mode==='race'){window.dispatchEvent(new KeyboardEvent('keydown',{key:'p'}));window.dispatchEvent(new KeyboardEvent('keyup',{key:'p'}));}
 for(const c of d.cars.slice(1)){c.inPit=true;c.x=2000;c.z=1800;d.pose(c)}
 Object.assign(p,d.at(.04),{v:0,vx:0,vz:0});d.pose(p);
 for(let i=0;i<100;i++){const camera=d.snapshot().camera;if(Math.abs(camera.x-p.x)<.01&&Math.abs(camera.z-p.z)<.01)break;await new Promise(r=>setTimeout(r,100));}
 assert(Math.abs(d.snapshot().camera.x-p.x)<.01,'Câmera posicionada no carro');
 assert(model.root.visible&&!p.shadow.visible,'Sombra plana do GLB desativada');
 assert(model.receiver.receiveShadow&&model.sun.castShadow,'Luz e receptor configurados');
 let casters=0;model.root.traverse(o=>{if(o.isMesh&&o.castShadow)casters++});
 assert(casters>0,'Malhas do modelo projetam sombra');
 const read=async url=>{
  const i=new Image();i.src=url;await i.decode();
  const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
  const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return {data:ctx.getImageData(0,0,c.width,c.height).data,width:c.width};
 };
 const project=(direction,angle=0)=>{
  p.angle=angle;
  model.pose(p,true,false,{direction,nightAmount:0,shadowLength:1,weather:'sun'});
  model.receiver.visible=true;const on=d.renderCapture();
  model.receiver.visible=false;const off=d.renderCapture();model.receiver.visible=true;
  return {on,off};
 };
 const left=project({x:-1,y:0}),right=project({x:1,y:0}),rotated=project({x:-1,y:0},.7);
 const inspect=async ({on,off})=>{
  const a=await read(on),b=await read(off);let pixels=0,x=0,energy=0;
  for(let i=0;i<a.data.length;i+=4){
   const delta=b.data[i]+b.data[i+1]+b.data[i+2]-a.data[i]-a.data[i+1]-a.data[i+2];
   if(delta>12){pixels++;x+=(i/4)%a.width;energy+=delta}
  }
  assert(pixels>50,'Sombra visível no asfalto '+JSON.stringify({pixels,casters,visible:model.receiver.visible,map:!!model.sun.shadow.map,opacity:model.receiver.material.opacity,pos:p.x}));return {pixels,x:x/pixels,energy};
 };
 const l=await inspect(left),r=await inspect(right),turn=await inspect(rotated);
 assert(l.x>r.x+5,'Sombra muda para o lado oposto à luz');
 assert(Math.abs(turn.energy-l.energy)>100,'Sombra responde à orientação do carro');
 model.pose(p,true,false,{nightAmount:0,weather:'sun'});const day=model.receiver.material.opacity;
 model.pose(p,true,true,{nightAmount:1,weather:'rain'});const wetNight=model.receiver.material.opacity;
 assert(wetNight<day*.3,'Sombra atenuada na chuva noturna');
 model.pose(p,true,false);d.renderCapture();assert(!model.sun.shadow.needsUpdate,'Mapa atualizado');
 model.pose(p,true,false);assert(!model.sun.shadow.needsUpdate,'Carro parado usa mapa em cache');
 p.x+=100;p.z+=50;model.pose(p,true,false);
 assert(model.sun.shadow.needsUpdate&&model.sun.target.position.x===p.x&&model.receiver.position.z===p.z,'Sombra acompanha deslocamento');
 d.renderCapture();
 const size=model.sun.shadow.map.width;
 assert(size===(innerWidth<=700?512:1024),'Resolução conforme o tamanho da tela');
 // Comparação local do custo de renderização, sem alterar a simulação da corrida.
 const benchmark=enabled=>{
  model.sun.castShadow=enabled;model.receiver.visible=enabled;
  const begin=performance.now();
  for(let i=0;i<10;i++){p.angle+=.02;model.pose(p,true,false);model.sun.castShadow=enabled;model.receiver.visible=enabled;d.renderCapture()}
  return (performance.now()-begin)/10;
 };
 const shadowMs=benchmark(true),plainMs=benchmark(false);
 select.value='white';select.dispatchEvent(new Event('change'));d.pose(p);
 assert(!model.receiver.visible&&!model.sun.castShadow&&p.shadow.visible,'Sprites usam somente sombra plana');
 d.reset();
 return {casters,mapSize:size,left:l,right:r,rotated:turn,dayOpacity:day,wetNightOpacity:wetNight,shadowMs,plainMs,image:left.on};
}
if(!script.includes(hook))throw Error('Hook não encontrado');
script=script.replace(hook,`{
 const result=await evaluate(${JSON.stringify('('+exercise.toString()+')()')});
 if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
 const {image,...checks}=result.result.value;
 fs.writeFileSync(path.join(tempRoot,'gt3-shadow-map.png'),Buffer.from(image.split(',')[1],'base64'));
 console.log('SHADOW_MAP',JSON.stringify(checks));if(errors.length)throw Error(JSON.stringify(errors));return;
}`);
eval(script);
