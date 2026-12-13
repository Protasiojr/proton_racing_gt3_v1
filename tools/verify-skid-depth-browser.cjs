const fs=require('node:fs'),path=require('node:path');
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
function exercise(){
 const d=window.__raceDebug,assert=(value,message)=>{if(!value)throw Error(message)};
 assert(d.playerCarModel.ready,'Modelo GLB carregado');
 const material=d.effects.marks.material;
 const renderer=new THREE.WebGLRenderer({antialias:false,alpha:true});
 renderer.setSize(256,256);renderer.outputEncoding=THREE.sRGBEncoding;
 const scene=new THREE.Scene(),target=new THREE.WebGLRenderTarget(256,256);
 const model=d.playerCarModel.root.clone(true);model.visible=true;model.position.set(0,.65,0);model.rotation.y=0;
 scene.add(model,new THREE.HemisphereLight(0xe0edff,0x5c6351,1.35));
 const sun=new THREE.DirectionalLight(0xfff5df,2.2);sun.position.set(-100,180,-150);scene.add(sun);
 const camera=new THREE.OrthographicCamera(-20,20,20,-20,1,200);
 camera.up.set(0,0,-1);camera.position.set(0,100,0);camera.lookAt(0,0,0);
 const capture=()=>{
  const pixels=new Uint8Array(256*256*4);
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,256,256,pixels);return pixels;
 };
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshBasicMaterial({color:0x808080}));
 ground.rotation.x=-Math.PI/2;
 const marks=new THREE.Mesh(new THREE.PlaneGeometry(40,40),material.clone());
 marks.rotation.x=-Math.PI/2;marks.position.y=.24;marks.renderOrder=d.effects.marks.renderOrder;
 const difference=(a,b,i)=>Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
 const results=[];
 for(const angle of [0,.65,Math.PI/2]){
  model.rotation.y=angle;
  const silhouette=capture();scene.add(ground);
  const before=capture();scene.add(marks);
  // Reproduz a configuração defeituosa para provar que a comparação detecta a sobreposição.
  marks.material.depthTest=false;
  const broken=capture();marks.material.depthTest=material.depthTest;
  const after=capture();
  let bodyPixels=0,bodyChanges=0,groundChanges=0,brokenChanges=0;
  for(let y=1;y<255;y++)for(let x=1;x<255;x++){
   const i=(y*256+x)*4;
   const solid=[i,i-4,i+4,i-1024,i+1024].every(j=>silhouette[j+3]===255);
   if(solid){bodyPixels++;if(difference(before,after,i)>3)bodyChanges++;if(difference(before,broken,i)>3)brokenChanges++;}
   if(silhouette[i+3]===0&&difference(before,after,i)>15)groundChanges++;
  }
  assert(bodyPixels>1000,'Superfície do carro amostrada');
  assert(brokenChanges>1000,'Teste detecta o defeito anterior');
  assert(bodyChanges===0,'Marcas não escurecem a carroceria 3D');
  assert(groundChanges>10000,'Marcas permanecem visíveis no asfalto');
  results.push({angle,bodyPixels,bodyChanges,groundChanges,brokenChanges});
  scene.remove(ground,marks);
 }
 target.dispose();ground.geometry.dispose();ground.material.dispose();marks.geometry.dispose();marks.material.dispose();renderer.dispose();
 return {depthTest:material.depthTest,depthWrite:material.depthWrite,results};
}
if(!script.includes(hook))throw Error('Hook de verificação não encontrado');
script=script.replace(hook,`{
 const result=await evaluate(${JSON.stringify('('+exercise.toString()+')()')});
 if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));
 console.log('SKID_DEPTH',JSON.stringify(result.result.value));
 if(errors.length)throw Error(JSON.stringify(errors));return;
}`);
eval(script);
