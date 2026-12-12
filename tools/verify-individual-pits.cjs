const fs=require('fs'),path=require('path');let script=fs.readFileSync(path.join(__dirname,'verify-safety-car.cjs'),'utf8');
script+=`
{
 const f=fixture({pitEntry:.34});f.pit.forCar=c=>({length:120,stopF:c===f.player?.3:.7,mergeF:.9,slot:{id:'box-'+c.index,team:c===f.player?'white':'blue'}});
 f.crash();f.form();pass(f);f.tick(15.1);assert.equal(f.control.snapshot().penalties,1);
 assert.ok(f.control.requestTyreChange(f.player,{type:'wet',compound:'durable'}));assert.ok(f.control.requestTyreChange(f.leader,{type:'dry',compound:'fast'}));f.place(f.player,.34);f.place(f.leader,.34);f.tick(.05);
 assert.ok(f.player.inPit&&f.leader.inPit,'individual boxes admit both cars without waiting');assert.notEqual(f.player.pitState.boxId,f.leader.pitState.boxId);
 for(let i=0;i<1000&&f.player.pitState.f<.3;i++)f.tick(.05);assert.equal(f.player.pitState.f,.3);assert.equal(f.player.v,0);
 f.tick(9.8);assert.equal(f.control.snapshot().penalties,1);assert.equal(f.player.pitState.tyreRemaining,8);
 f.tick(.3);assert.equal(f.control.snapshot().penalties,0);assert.ok(f.player.pitState.tyreRemaining>7.8&&f.player.pitState.tyreRemaining<8);
 f.tick(7.7);assert.equal(f.player.pitState.served,false);assert.equal(f.leader.tyreServiceRequest,null,'other car completes its service while player serves penalty');
 f.tick(.3);assert.equal(f.player.pitState.served,true);assert.equal(f.player.tyreServiceRequest,null);
 console.log('Individual pits: distinct stops, simultaneous entry, 10 s penalty then 8 s tyre service, independent team service OK.');
}
`;
eval(script);
