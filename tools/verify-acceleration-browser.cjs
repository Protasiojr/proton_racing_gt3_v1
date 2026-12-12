const fs=require('fs'),path=require('path');let script=fs.readFileSync(path.join(__dirname,'verify-game.cjs'),'utf8');
const hook="if(process.argv.includes('--original')){console.log('ERRORS',JSON.stringify(errors));return}";
script=script.replace(hook,`{
 const init=await evaluate('window.__raceDebug.start()');if(init.exceptionDetails)throw Error(JSON.stringify(init.exceptionDetails));for(let i=0;i<180;i++){const state=await evaluate('window.__raceDebug.snapshot().mode');if(state.result.value==='race')break;await sleep(100)}
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW'});await sleep(1500);console.log('MANUAL_STEPS',JSON.stringify(await evaluate('(()=>{const d=window.__raceDebug;try{for(let i=0;i<120;i++)d.step(1/120);return d.snapshot()}catch(e){return {error:e.stack,state:d.snapshot()}}})()')));
 console.log('ACCELERATION',JSON.stringify(await evaluate('(()=>{const d=window.__raceDebug,p=d.player;return {state:d.snapshot(),keys:d.keys,damage:p.damage,tyres:d.tyreSystem.summary(p),inPit:p.inPit,limiter:p.forcedLimiter}})()')));
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW'});
 console.log('ERRORS',JSON.stringify(errors));if(errors.length)throw Error('Browser errors');return;
}`);eval(script);
