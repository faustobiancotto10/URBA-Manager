// Native Chromium test, zero third-party packages. Run from prototypes/a1.
// Separate from node:test: verifies real IndexedDB in two same-origin tabs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {stripTypeScriptTypes} from 'node:module';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
const exe=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(existsSync);
if(!exe)throw Error('CHROMIUM_UNAVAILABLE');
const root=new URL('../',import.meta.url);
const served=new Set([
  '/deterministic.ts',
  '/persistence/envelope.mjs',
  '/persistence/indexeddb.mjs',
  '/sport-validation.mjs','/match/playbook.mjs','/match/strategy.mjs','/match/spatial-laws.mjs','/match/decision.mjs','/match/contact.mjs','/match/collective.mjs','/match/unit.mjs','/match/continuity.mjs','/match/place-kick.mjs','/match/discipline.mjs','/match/penalty.mjs','/match/pods.mjs','/match/set-play.mjs','/match/world.mjs','/match/ball-physics.mjs','/match/duels.mjs','/match/reading.mjs','/match/stride.mjs','/players/rugby-profile.mjs','/match/spatial-validation.mjs','/match/spatial.mjs','/match/highlights.mjs',
  '/integration/confirm.mjs',
  '/competition/catalog.mjs','/competition/urba-ratings.mjs','/competition/urba-results-2024-26.mjs',
  '/competition/playoffs.mjs','/competition/season.mjs','/competition/rules.mjs',
  '/competition/top14-data.mjs','/competition/top14-squads.mjs',
  '/match/versions.mjs','/match/engine.mjs',
  '/players/cycle.mjs',
  '/players/academy.mjs','/players/academy-league.mjs',
  '/players/positions.mjs','/players/ratings.mjs','/players/development.mjs','/club/business.mjs','/club/support.mjs','/club/evolution.mjs','/club/finances.mjs','/club/press.mjs','/club/identity.mjs','/club/life.mjs','/club/community.mjs','/club/staff.mjs','/club/week.mjs','/club/microcycle.mjs',
  '/career/career.mjs',
]);
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>URBA IDB prototype test</title>');return;}
    if(!served.has(req.url)){res.writeHead(404).end();return;}
    let source=await readFile(new URL(req.url.slice(1),root),'utf8');
    if(req.url.endsWith('.ts'))source=stripTypeScriptTypes(source);
    res.setHeader('Content-Type','text/javascript');res.end(source);
  }catch(e){res.writeHead(500).end(String(e));}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'urba-idb-'));
let proc,endpoint,browserSocket,clients=[];
async function cdp(url){
  const ws=new WebSocket(url);await once(ws,'open');
  let serial=0;const pending=new Map();
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);});
  ws.addEventListener('close',()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('CDP_CLOSED'));}pending.clear();});
  const call=(method,params={},timeout=90000)=>new Promise((resolve,reject)=>{
    const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP_TIMEOUT '+method));},timeout);
    pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
  return {call,close:()=>ws.close()};
}
async function start(){
  await rm(join(profile,'DevToolsActivePort'),{force:true});
  proc=spawn(exe,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  let port;
  for(let i=0;i<150;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break;}catch{if(proc.exitCode!==null)throw Error('CHROMIUM_EXITED');await delay(100);}}
  if(!port)throw Error('CHROMIUM_START_TIMEOUT');
  endpoint='http://127.0.0.1:'+port;
  const v=await (await fetch(endpoint+'/json/version')).json();console.log('Browser:',v.Browser);
  browserSocket=await cdp(v.webSocketDebuggerUrl);
}
async function stop(){
  for(const c of clients)c.close();clients=[];
  let forced=false;
  if(proc&&proc.exitCode===null&&proc.signalCode===null){
    const exited=once(proc,'exit');
    try{await browserSocket?.call('Browser.close');}catch{}
    await Promise.race([exited,delay(5000)]);
    if(proc.exitCode===null&&proc.signalCode===null){forced=true;proc.kill('SIGKILL');await exited;}
  }
  browserSocket?.close();
  const result={forced,code:proc?.exitCode,signal:proc?.signalCode};
  console.log('Browser shutdown:',JSON.stringify(result));
  return result;
}
async function tab(){
  const target=await (await fetch(endpoint+'/json/new?'+encodeURIComponent(origin+'/'),{method:'PUT'})).json();
  const c=await cdp(target.webSocketDebuggerUrl);clients.push(c);
  const evaluate=async(expression,timeout)=>{
    const r=await c.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},timeout);
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  for(let i=0;i<100;i++){if(await evaluate('location.origin')===origin)break;await delay(50);}
  await evaluate('('+async function(){
    window.api=await import('/career/career.mjs');window.env=await import('/persistence/envelope.mjs');window.det=await import('/deterministic.ts');
    window.store=await api.openCareer('urba-career');
    window.create=(universeId,clubCount=4,constraints=[])=>store.create({edition:{universeId,clubCount},seed:'00112233445566778899aabbccddeeff',constraints});
    window.cmd=(u,id,rev,type,payload)=>({universeId:u,commandId:id,expectedRevision:rev,type,payload});
    window.train=async(u,id,rev,day,focus='SCRUM',fault='NONE')=>{const m=await store.read(u);return store.execute(cmd(u,id,rev,'TRAIN',{day,plans:m.clubs.map(c=>({teamId:c.teamId,focus,minutes:60}))}),fault)};
    window.play=(u,id,rev,fixtureId,fault='NONE')=>store.execute(cmd(u,id,rev,'PLAY',{fixtureId}),fault);
    window.closeWeek=(u,id,rev,day,dispositions=[])=>store.execute(cmd(u,id,rev,'CLOSE_WEEK',{day,dispositions}));
    window.raw=async(u,mutate=null)=>new Promise((resolve,reject)=>{
      const q=indexedDB.open('urba-career',1);q.onerror=()=>reject(q.error);
      q.onsuccess=()=>{const db=q.result,tx=db.transaction('universes',mutate?'readwrite':'readonly'),s=tx.objectStore('universes'),g=s.get(u);let value;
        g.onsuccess=()=>{value=g.result;if(mutate){value=mutate(value);s.put(value,u)}};
        tx.oncomplete=()=>{db.close();resolve(value)};tx.onabort=()=>{db.close();reject(tx.error)};};
    });
    window.resign=async(u,mutate)=>{const e=await raw(u);mutate(e);const {checksum,...body}=e;const sealed=await env.sealBody(body,api.MANIFEST,u);await raw(u,()=>sealed)};
    return true;
  }.toString()+')()');
  return evaluate;
}
// Harness-only barrier: intercept the first candidate envelope SHA-256 in each
// tab after the verified read and before opening a readwrite transaction.
// Observe native readwrite get results to prove a stale candidate reached CAS.
// Production adapter has no barrier or observer.
async function arm(tab,commandId){
  await tab('('+function(id){
    const digest=crypto.subtle.digest.bind(crypto.subtle);
    const get=IDBObjectStore.prototype.get;
    const trace=window.raceTrace={ready:false,seen:[],candidate:null};
    let release;
    const barrier=new Promise(resolve=>{release=resolve;});
    window.releaseRace=release;
    crypto.subtle.digest=async function(algorithm,data){
      let value;
      try{value=JSON.parse(new TextDecoder().decode(data));}catch{}
      if(!trace.ready&&Array.isArray(value?.receipts)&&value.receipts.some(r=>r.commandId===id)){
        trace.ready=true;trace.candidate=value;
        await barrier;
      }
      return digest(algorithm,data);
    };
    IDBObjectStore.prototype.get=function(...args){
      const req=get.apply(this,args);
      if(this.transaction.mode==='readwrite')req.addEventListener('success',()=>trace.seen.push({revision:req.result?.revision,checksum:req.result?.checksum,ids:req.result?.receipts.map(x=>x.commandId)}));
      return req;
    };
    window.restoreRace=()=>{crypto.subtle.digest=digest;IDBObjectStore.prototype.get=get;release();};
    return true;
  }.toString()+')('+JSON.stringify(commandId)+')');
}
async function race(a,b,idA,idB,expressionA,expressionB,base){
  await arm(a,idA);await arm(b,idB);
  const work=Promise.allSettled([a(expressionA),b(expressionB)]);
  try{
    let ready=false;
    for(let i=0;i<100;i++){
      const flags=await Promise.all([a('raceTrace.ready'),b('raceTrace.ready')]);
      if(flags.every(Boolean)){ready=true;break;}await delay(25);
    }
    assert.equal(ready,true,'both preparations must reach barrier');
    const candidates=await Promise.all([a('raceTrace.candidate'),b('raceTrace.candidate')]);
    for(const [i,c] of candidates.entries()){
      assert.equal(c.receipts.length,base.receipts.length+1);
      assert.deepEqual(c.receipts.slice(0,-1),base.receipts);
      assert.equal(c.receipts.at(-1).commandId,[idA,idB][i]);
    }
    // Both readwrite transactions have yet to begin.
    assert.deepEqual(await Promise.all([a('raceTrace.seen'),b('raceTrace.seen')]),[[],[]]);
    await Promise.all([a('releaseRace()'),b('releaseRace()')]);
    const outcomes=await work;
    for(const o of outcomes)if(o.status==='rejected')throw o.reason;
    const traces=await Promise.all([a('raceTrace.seen'),b('raceTrace.seen')]);
    assert.equal(traces.flat().filter(t=>t.checksum===base.checksum).length,1,'one CAS must read original envelope');
    assert.ok(traces.flat().some(t=>t.checksum!==base.checksum),'another CAS must see changed envelope');
    console.log('COLLISION',JSON.stringify({baseRevision:base.revision,baseChecksum:base.checksum,casReads:traces}));
    return {outcomes:outcomes.map(x=>x.value),traces};
  }finally{
    await Promise.allSettled([a('restoreRace()'),b('restoreRace()')]);await work;
  }
}
let count=0;
async function check(name,fn){await fn();console.log('CAREER PASS '+(++count)+': '+name)}
async function model(tab,u){return tab("store.read("+JSON.stringify(u)+")")}
async function raw(tab,u){return tab("raw("+JSON.stringify(u)+")")}
async function playRound(tab,u,round){
  const before=await model(tab,u);
  for(const f of before.fixtures.filter(x=>x.round===round)){
    const current=await model(tab,u),id='play-'+f.fixtureId;
    const p=await tab("store.selection("+JSON.stringify(u)+","+JSON.stringify(f.fixtureId)+")");
    assert.equal(p.status,'READY');assert.equal(p.teams.length,2);assert.ok(p.teams.every(t=>t.starters.length===15));
    assert.ok(!JSON.stringify(p).includes('potential'));
    const out=await tab("play("+JSON.stringify(u)+","+JSON.stringify(id)+","+current.revision+","+JSON.stringify(f.fixtureId)+")");
    assert.equal(out.kind,'COMMITTED');
  }
}
async function checkFullTop14(){
  const universeId='top14-native-full';
  const page=await tab();
  const build=await page(`(${async function(universeId){
    const {TOP14,seasonDays}=await import('/competition/catalog.mjs');
    const managedTeamId='urba-san-cirano-first';
    const initial=await api.createCareerInitial({
      edition:{mode:TOP14,universeId},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[],
    });
    let save=await env.initialEnvelope(api.MANIFEST,universeId,initial);
    const edition=save.state.edition;
    const started=performance.now();
    async function apply(type,payload){
      const revision=save.revision;
      const command=await env.prepareCommand({type,payload,universeId,expectedRevision:revision,commandId:'cmd-'+revision});
      const decision=await api.transition(save,command.command);
      if(!decision.accepted)throw Error(`${type} at revision ${revision}: ${decision.reasonCodes.join(', ')}`);
      save=(await env.prepareNext(save,command,decision,api.MANIFEST)).envelope;
    }
    for(const [index,day] of seasonDays(edition).entries()){
      const round=index+1;
      const fixture=edition.fixtures.find(f=>f.round===round&&[f.homeTeamId,f.awayTeamId].includes(managedTeamId));
      await apply('TRAIN',{day:day-4,plan:{focus:'SKILLS',minutes:55}});
      await apply('TRAIN',{day:day-2,plan:null});
      await apply('PLAY',{fixtureId:fixture.fixtureId});
      await apply('RIVALS',{round});
      await apply('CLOSE_WEEK',{day:day+1,dispositions:[]});
    }
    // Seed only the final envelope so the benchmark measures reopening, not UI interaction.
    await raw(universeId,()=>save);
    return {buildMs:Math.round(performance.now()-started),revision:save.revision,events:save.log.length,
      bytes:new TextEncoder().encode(JSON.stringify(save)).length};
  }.toString()})(${JSON.stringify(universeId)})`,300000);
  assert.equal(build.revision,130);
  console.log('TOP14_BROWSER_BUILD',JSON.stringify(build));
  assert.equal((await stop()).forced,false);
  await start();
  const reopened=await tab();
  const result=await reopened(`(${async function(universeId){
    const started=performance.now();
    const view=await store.read(universeId);
    return {coldMs:Math.round(performance.now()-started),matches:view.results.length,
      fullMatches:view.results.filter(r=>r.detail==='FULL').length,played:view.table.map(row=>row.played)};
  }.toString()})(${JSON.stringify(universeId)})`);
  assert.equal(result.matches,182);
  assert.equal(result.fullMatches,26);
  assert.deepEqual(result.played,Array(14).fill(26));
  console.log('TOP14_BROWSER_REOPEN',JSON.stringify(result));
}
try{
 await start();const a=await tab(),b=await tab();
 await check('four clubs and synthetic adults; initial filtered projection',async()=>{
   const m=await a("create('u')");assert.equal(m.clubs.length,4);assert.equal(m.players.length,92);assert.equal(m.revision,0);
   assert.ok(m.players.every(p=>p.age>=18&&p.origin==='SYNTHETIC_ADULT'));
   assert.ok(!JSON.stringify(m).includes('potential'));assert.ok(!JSON.stringify(m).includes('00112233445566778899aabbccddeeff'));
   assert.deepEqual(await model(b,'u'),m);
 });
 await check('fresh Top 14 slot matches a cold replay and cannot overwrite another career',async()=>{
   const opts="({edition:{universeId:'fresh-top',mode:(await import('/competition/catalog.mjs')).TOP14_RATED},managedTeamId:'urba-san-cirano-first',seed:'00112233445566778899aabbccddeeff',constraints:[]})";
   const create="(async()=>store.create("+opts+"))()";
   const fresh=await a(create);
   assert.equal(fresh.revision,0);
   assert.deepEqual(fresh,await model(b,'fresh-top'));
   const original=await raw(b,'fresh-top');
   await assert.rejects(a(create),/ConstraintError/);
   assert.deepEqual(await raw(b,'fresh-top'),original);
   assert.deepEqual(await model(a,'fresh-top'),fresh);
   assert.equal((await model(a,'u')).revision,0);
 });
 await check('same command race across tabs with shared snapshot and one receipt',async()=>{
   const base=await raw(a,'u');
   const {outcomes}=await race(a,b,'t1','t1',"train('u','t1',0,1)","train('u','t1',0,1)",base);
   assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','REPLAY']);assert.deepEqual(outcomes[0].receipt,outcomes[1].receipt);
   const m=await model(a,'u');assert.equal(m.revision,1);assert.ok(m.players.some(p=>p.trainingMinutes>0));
   assert.equal((await raw(b,'u')).receipts.length,1);
 });
 await check('different training commands same revision, one wins; conflict and stale',async()=>{
   const base=await raw(a,'u');
   const {outcomes}=await race(a,b,'t2','t3',"train('u','t2',1,3,'SKILLS')","train('u','t3',1,3,'DEFENSE')",base);
   assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','STALE_REVISION']);
   const win=outcomes[0].kind==='COMMITTED'?'t2':'t3';
   assert.equal((await a("train('u','"+win+"',1,3,'RECOVERY')")).kind,'IDEMPOTENCY_CONFLICT');
   assert.equal((await b("train('u','stale',1,3)")).kind,'STALE_REVISION');
 });
 await check('two rejections collide at revision 2 and both receipts persist',async()=>{
   const base=await raw(a,'u'),m=await model(a,'u');
   const {outcomes,traces}=await race(a,b,'r1','r2',"closeWeek('u','r1',2,6)","play('u','r2',2,'unknown')",base);
   assert.deepEqual(outcomes.map(x=>x.kind),['REJECTED','REJECTED']);
   assert.deepEqual(traces.map(x=>x.length).sort(),[1,2]);
   assert.ok(traces.flat().every(x=>x.revision===2));
   assert.deepEqual(await model(b,'u'),m);
   const e=await raw(b,'u');assert.deepEqual(e.receipts.slice(-2).map(x=>x.commandId).sort(),['r1','r2']);
 });
 await check('aborted match writes nothing; response loss and replay never double exposure',async()=>{
   const before=await model(a,'u'),f=before.fixtures.find(x=>x.round===1);
   const expr=(id,fault)=>"play('u','"+id+"',2,'"+f.fixtureId+"','"+fault+"')";
   await assert.rejects(a(expr('match','ABORT_AFTER_PUT')),/INJECTED_ABORT/);assert.deepEqual(await model(b,'u'),before);
   await assert.rejects(a(expr('match','LOSE_RESPONSE_AFTER_COMMIT')),/INJECTED_RESPONSE_LOSS/);
   const n=await model(b,'u');assert.equal(n.revision,3);assert.equal(n.results.length,1);
   assert.equal(n.players.reduce((s,p)=>s+Math.round(p.matchMinutes*60000),0),2400*60000);
   assert.equal((await b(expr('match','NONE'))).kind,'REPLAY');assert.deepEqual(await model(a,'u'),n);
   const result=await b("play('u','duplicate',3,'"+f.fixtureId+"')");assert.equal(result.kind,'REJECTED');
   assert.deepEqual(await model(a,'u'),n);
   const next=n.fixtures.find(x=>x.round===1&&x.status==='PENDING');assert.equal((await a("play('u','second',3,'"+next.fixtureId+"')")).kind,'COMMITTED');
   assert.equal((await a("closeWeek('u','close1',4,6)")).kind,'COMMITTED');
 });
 await check('different universes and mutation during async command',async()=>{
   const v=await b("create('v')");assert.equal(v.revision,0);
   const r=await b('('+async function(){
     const m=await store.read('v'),c=cmd('v','mutable',0,'TRAIN',{day:1,plans:m.clubs.map(x=>({teamId:x.teamId,focus:'SCRUM',minutes:60}))});
     const original=structuredClone(c),pending=store.execute(c);c.payload.plans[0].minutes=1;
     const r=await pending;return {r,expected:(await env.prepareCommand(original)).requestHash};
   }.toString()+')()');
   assert.equal(r.r.kind,'COMMITTED');assert.equal(r.r.receipt.requestHash,r.expected);
   assert.equal((await model(a,'u')).revision,5);assert.equal((await model(a,'v')).revision,1);
 });
 let beforeRestart;
 await check('real browser restart, reload and continue second week',async()=>{
   beforeRestart=await model(a,'u');assert.equal(beforeRestart.day,6);assert.equal(beforeRestart.results.length,2);
   await a("store.close()");await b("store.close()");
   assert.deepEqual(await stop(),{forced:false,code:0,signal:null});await start();
   const c=await tab();assert.deepEqual(await model(c,'u'),beforeRestart);
   assert.equal((await c("train('u','w2-t1',5,8)")).kind,'COMMITTED');
   assert.equal((await c("train('u','w2-t2',6,10,'SKILLS')")).kind,'COMMITTED');
   await playRound(c,'u',2);assert.equal((await c("closeWeek('u','close2',9,13)")).kind,'COMMITTED');
   const m=await model(c,'u');assert.equal(m.revision,10);assert.equal(m.results.length,4);assert.equal(m.day,13);
   assert.equal(m.players.reduce((s,p)=>s+Math.round(p.matchMinutes*60000),0),9600*60000);assert.equal(m.table.reduce((s,t)=>s+t.played,0),8);
   const e=await raw(c,'u');console.log('CAREER_BROWSER',JSON.stringify({clubs:m.clubs.length,weeks:2,results:m.results.length,revision:m.revision,events:e.log.length,canonicalBytes:Buffer.byteLength(JSON.stringify(e)),totalMinutes:9600}));
   await c("store.close()");
 });
 await check('pending closure, blocked fixture, explicit interruption and bye',async()=>{
   const c=await tab();
   const m=await c("create('odd',5)");
   const f=m.fixtures.filter(x=>x.round===1);
   // Explicitly unplayed dispositions are not simulated or scored.
   assert.equal((await c("closeWeek('odd','pending',0,6)")).kind,'REJECTED');
   const d=f.map((x,i)=>({fixtureId:x.fixtureId,status:i?'INTERRUPTED':'NOT_PLAYED',reason:'EXPLICIT_TEST'}));
   assert.equal((await c("closeWeek('odd','closed',0,6,"+JSON.stringify(d)+")")).kind,'COMMITTED');
   const n=await model(c,'odd');assert.equal(n.results.length,0);assert.equal(n.byes.filter(x=>x.round===1).length,1);assert.ok(n.table.every(x=>x.points===0));assert.ok(n.players.every(x=>x.matchMinutes===0));
   // Blocked roster through actual availability constraint on a deterministic catalog ID.
   const e=await c("import('/competition/catalog.mjs').then(x=>x.makeEdition({universeId:'blocked',clubCount:4}))");
   const bf=e.fixtures[0],pid=e.clubs.find(x=>x.teamId===bf.homeTeamId).players[0].playerId;
   await c("create('blocked',4,"+JSON.stringify([{playerId:pid,day:5,kind:'WORK',allowedMinutes:0}])+")");
   const z=await c("play('blocked','b',0,'"+bf.fixtureId+"')");
   assert.deepEqual(z.receipt.reasonCodes,['ROSTER_UNAVAILABLE']);assert.equal((await model(c,'blocked')).revision,0);
   await c("store.close()");
 });
 await check('corruption detected even with recomputed checksum; manifest rejected',async()=>{
   const c=await tab();
   await c("resign('v',x=>{x.state.cycle.catalogHash='0'.repeat(64)})");
   await assert.rejects(model(c,'v'),/CAREER_CATALOG_PIN/);
   await c("resign('u',x=>{Object.values(x.state.cycle.confirmed)[0].pinned.input.snapshots[0].attributes.carry=1})");
   await assert.rejects(model(c,'u'),/CAREER_REPLAY_MISMATCH/);
   await c("resign('odd',x=>{x.state.cycle.players[Object.keys(x.state.cycle.players)[0]].matchMs++})");
   await assert.rejects(model(c,'odd'),/CAREER_REPLAY_MISMATCH/);
   await c("raw('blocked',x=>{x.manifest.engineVersion='bad';return x})");
   await assert.rejects(model(c,'blocked'),/CHECKSUM_MISMATCH|MANIFEST_MISMATCH/);
 });
 const fullTop14=process.env.URBA_TOP14_LONG==='1';
 if(fullTop14)await check('Top 14 full-season envelope reopens after a browser restart',checkFullTop14);
 assert.equal(count,fullTop14?11:10);
 console.log('CAREER BROWSER PASS '+count+'/'+count);
}finally{await stop();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true});}
