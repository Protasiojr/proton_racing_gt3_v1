const fs=require('fs'),path=require('path');
let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
function instrument(){
 const original=AudioNode.prototype.connect;
 window.meter={started:0,active:0,peak:0};
 AudioNode.prototype.connect=function(dest,...rest){
  if(dest===this.context.destination){
   const meter=window.meter;
   meter.analyser=this.context.createAnalyser();
   meter.analyser.fftSize=8192;
   meter.context=this.context;
   original.call(this,meter.analyser);
   return original.call(meter.analyser,dest);
  }
  return original.call(this,dest,...rest);
 };
 for(const proto of [AudioBufferSourceNode.prototype,OscillatorNode.prototype]){
  const start=proto.start;
  proto.start=function(...args){
   const meter=window.meter;
   meter.active++;meter.started++;meter.peak=Math.max(meter.peak,meter.active);
   this.addEventListener('ended',()=>meter.active--);
   return start.apply(this,args);
  };
 }
}
async function exercise(){
 const d=window.__raceDebug,m=window.meter,$=id=>document.getElementById(id);
 const assert=(ok,label)=>{if(!ok)throw Error(label)};
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const level=()=>{
  const buf=new Float32Array(m.analyser.fftSize);m.analyser.getFloatTimeDomainData(buf);
  return Math.sqrt(buf.reduce((n,x)=>n+x*x,0)/buf.length);
 };
 const readings={};
 for(const option of $('sfxDemo').options){
  $('sfxDemo').value=option.value;$('sfxDemo').dispatchEvent(new Event('change'));
  $('sfxPlay').click();
  await wait(135);
  assert(m.context?.state==='running','Web Audio not running');
  let peak=level();
  for(let i=0;i<12&&peak<.001;i++){await wait(75);peak=Math.max(peak,level())}
  assert(peak>.001,'No signal for '+option.value);
  readings[option.value]=+peak.toFixed(4);
  $('sfxPlay').click();await wait(275);
  assert(level()<.0002,'Preview leaked '+option.value);
 }
 assert(Object.keys(readings).length===17,'Incomplete SFX menu');
 $('sfxEngine').value='turbo';$('sfxEngine').dispatchEvent(new Event('change'));
 $('sfxVolume').value='48';$('sfxVolume').dispatchEvent(new Event('input'));
 const settings=JSON.parse(localStorage.getItem('proton-racing-gt3-settings-v1'));
 assert(settings.sfxTurbo&&settings.sfxVolume===.48,'Audio preferences');
 $('startBtn').click();
 for(let i=0;i<240&&d.snapshot().mode!=='race';i++)await wait(100);
 assert(d.snapshot().mode==='race'&&level()>.003,'No engine at race start');
 for(const car of d.cars.slice(1))car.inPit=true;
 const p=d.player,unit=d.worldPerMeter;
 d.keys.w=true;
 const place=kmh=>{
  const q=d.at(.035),v=kmh*unit/3.6;
  Object.assign(p,q,{v,vx:v*Math.sin(q.angle),vz:v*Math.cos(q.angle),t:.035});
 };
 place(32);await wait(190);
 const before=m.started;
 place(117);await wait(250);
 assert(m.started>before&&level()>.003,'No shift during acceleration');
 const hitCount=m.started,b=d.cars[1];
 Object.assign(b,{x:p.x+4,z:p.z+22,braking:false});
 d.damageSystem.recordCollision(p,b,190*unit/3.6,0,1);
 assert(m.started>=hitCount+2,'Collision and lamp sound');
 d.keys.w=false;
 $('soundBtn').click();await wait(380);
 assert(level()<.0001,'Mute');
 const key=k=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))};
 key('m');await wait(380);assert(level()>.001,'Unmute');
 key('p');await wait(380);assert(level()<.0001&&m.active===0,'Audio during pause');
 key('p');await wait(400);assert(level()>.001,'No audio after resume');
 d.reset();await wait(410);
 assert(level()<.0001&&m.active===0,'Voices after reset');
 return {readings,peakSources:m.peak,remaining:m.active,shift:true,impact:true,volume:true,pause:true};
}
if(!script.includes(hook))throw Error('Missing browser hook');
script=script.replace(hook,`{
 await evaluate('('+${JSON.stringify(instrument.toString())}+')()');
 await evaluate('document.querySelector("[data-menu-view=corrida]").click()');
 await sleep(300);
 const capture=await call('Page.captureScreenshot',{format:'png'});
 fs.writeFileSync(path.join(tempRoot,'gt3-audio-menu.png'),Buffer.from(capture.data,'base64'));
 const r=await call('Runtime.evaluate',{expression:'('+${JSON.stringify(exercise.toString())}+')()',awaitPromise:true,returnByValue:true,userGesture:true});
 if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));
 console.log('SFX',JSON.stringify(r.result.value));if(errors.length)throw Error(JSON.stringify(errors));return;
}`);
eval(script);
