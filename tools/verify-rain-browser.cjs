const {chromium} = require('../multiplayer/node_modules/playwright');
const {pathToFileURL} = require('node:url');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const assert = require('node:assert/strict');

(async()=>{
 const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try {
  const page = await browser.newPage({viewport:{width:1100,height:680}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
   const start = AudioBufferSourceNode.prototype.start;
   window.thunderCount=0;
   AudioBufferSourceNode.prototype.start=function(...args){
    if(Math.abs(this.buffer?.duration-4.6)<.01)window.thunderCount++;
    return start.apply(this,args);
   };
  });
  await page.goto(process.argv.includes('--source')?'http://127.0.0.1:8000':pathToFileURL('interlagos_gt_racing.html').href);
  await page.waitForFunction(()=>window.__gameReady,null,{timeout:60000});
  const results = await page.evaluate(()=>{
   const d=window.__raceDebug, result=[];
   document.getElementById('weatherSelect').value='rainToSun';
   document.getElementById('tyreTypeSelect').value='wet';
   for(const track of ['interlagos','modular','protonPark']){
    d.applyTrack(track);
    d.start();
    const pools=d.rainEffects.pools;
    const p=d.player;
    const normal=d.tyreDynamics(p).grip;
    const pool=pools[0];
    Object.assign(p,{x:pool.x,z:pool.z,v:50*d.worldPerMeter,off:false});
    const wet=d.tyreDynamics(p).grip;
    p.tyres.type='dry';
    const dry=d.tyreDynamics(p).grip;
    result.push({track,pools:pools.length,asphalt:pools.every(q=>d.asphaltAt(q.x,q.z)),normal,wet,dry});
    d.reset();
   }
   d.start();
   return result;
  });
  console.table(results);
  for(const r of results)assert(r.pools>5 && r.asphalt && r.normal>r.wet && r.wet>r.dry);
  await page.waitForFunction(()=>window.__raceDebug.storm?.rain>0);
  await page.screenshot({path:join(tmpdir(),'gt3-rain.png')});
  const flash=await page.waitForFunction(()=>{
   const s=window.__raceDebug.storm;
   return s?.flash>.4 && s.time;
  },null,{timeout:90000});
  const thunder=await page.waitForFunction(()=>window.thunderCount && window.__raceDebug.storm.time);
  const delay=await thunder.jsonValue()-await flash.jsonValue();
  assert(delay>.4 && delay<3.4,'Atraso do trovão: '+delay);
  console.log('Intervalo entre clarão e trovão (s)',delay);
  await page.evaluate(()=>{
   const d=window.__raceDebug;
   d.player.progress=60;
   d.step(1/120);
  });
  await page.waitForFunction(()=>window.__raceDebug.tyreSystem.weather==='sun' && !window.__raceDebug.storm);
  assert.deepEqual(errors,[]);
  console.log('Chuva, poças, trovão e transição para sol OK');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
