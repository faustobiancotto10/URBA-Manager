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
const served=new Set(['/deterministic.ts','/persistence/envelope.mjs','/persistence/indexeddb.mjs','/sport-validation.mjs','/match/playbook.mjs','/match/strategy.mjs','/match/spatial-laws.mjs','/match/decision.mjs','/match/contact.mjs','/match/collective.mjs','/match/unit.mjs','/match/continuity.mjs','/match/place-kick.mjs','/match/discipline.mjs','/match/penalty.mjs','/match/pods.mjs','/match/set-play.mjs','/match/world.mjs','/match/ball-physics.mjs','/match/duels.mjs','/match/reading.mjs','/match/stride.mjs','/players/rugby-profile.mjs','/match/spatial-validation.mjs','/match/spatial.mjs','/match/highlights.mjs','/integration/confirm.mjs','/integration/fixture.mjs']);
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
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP_TIMEOUT '+method));},15000);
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
  const evaluate=async(expression)=>{
    const r=await c.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  for(let i=0;i<100;i++){if(await evaluate('location.origin')===origin)break;await delay(50);}
  await evaluate("(async()=>{window.api=await import('/persistence/indexeddb.mjs');window.i=await import('/integration/confirm.mjs');window.f=await import('/integration/fixture.mjs');window.store=await api.openPersistence('urba-integration',f.manifest);window.create=u=>store.create(u,f.initial(i.initialState(u,[f.pinned(f.fixture(u))])));window.cmd=(u,id='confirm',rev=0)=>f.command(f.fixture(u),id,rev);window.run=(u,id='confirm',rev=0,fault='NONE')=>store.execute(cmd(u,id,rev),i.confirmFixture,fault);return true})()");
  return evaluate;
}

let count=0;async function check(name,fn){await fn();console.log('PASS '+(++count)+': '+name)}
try{
 await start();const a=await tab(),b=await tab();
 await check('native abort rolls back full fixture and retry confirms once',async()=>{
  const before=await a("create('u')");await assert.rejects(a("run('u','confirm',0,'ABORT_AFTER_PUT')"),/INJECTED_ABORT/);assert.deepEqual(await b("store.read('u')"),before);
  const r=await b("run('u')");assert.equal(r.kind,'COMMITTED');const e=await a("store.read('u')");assert.equal(e.revision,1);assert.equal(e.state.table.home.points,4);assert.equal(e.state.exposureMs['home-1'],70000);assert.equal(e.eventCursor,e.log.length);assert.equal(e.receipts.length,1);
  assert.deepEqual(await a("run('u')"),{kind:'REPLAY',receipt:r.receipt});assert.deepEqual(await b("store.read('u')"),e);
 });
 await check('native loss after commit, replay, stale and conflict',async()=>{
  await a("create('v')");await assert.rejects(a("run('v','lost',0,'LOSE_RESPONSE_AFTER_COMMIT')"),/INJECTED_RESPONSE_LOSS/);
  const e=await b("store.read('v')");assert.equal(e.revision,1);assert.equal(e.state.results.length,1);assert.deepEqual(await b("run('v','lost')"),{kind:'REPLAY',receipt:e.receipts[0]});assert.equal((await b("run('v','lost',1)")).kind,'IDEMPOTENCY_CONFLICT');assert.equal((await b("run('v','stale')")).kind,'STALE_REVISION');assert.deepEqual(await a("store.read('v')"),e);
 });
 await check('second id cannot reapply; rejection preserves effects and universe isolation',async()=>{
  const u=await a("store.read('u')"),v=await b("store.read('v')");const r=await a("run('u','other',1)");assert.equal(r.kind,'REJECTED');assert.deepEqual(r.receipt.reasonCodes,['FIXTURE_ALREADY_CONFIRMED']);
  const n=await b("store.read('u')");for(const key of ['revision','state','log','cursors','eventCursor'])assert.deepEqual(n[key],u[key]);assert.equal(n.receipts.length,2);assert.deepEqual(await b("store.read('v')"),v);
 });
 await check('invalid cross-universe and interrupted logs cannot advance',async()=>{
  const before=await a("create('w')");let r=await b("store.execute({...cmd('u','bad'),universeId:'w'},i.confirmFixture)");assert.equal(r.kind,'REJECTED');assert.deepEqual(r.receipt.reasonCodes,['INVALID_SPORT_LOG']);
  r=await a("(()=>{const c=cmd('w','short');c.payload.log.pop();return store.execute(c,i.confirmFixture)})()");assert.deepEqual(r.receipt.reasonCodes,['INTERRUPTED_SPORT_LOG']);
  const after=await b("store.read('w')");for(const key of ['revision','state','log','cursors','eventCursor'])assert.deepEqual(after[key],before[key]);assert.equal(after.receipts.length,2);
 });
 await check('reopen exact envelope and reconstruct aggregates from log',async()=>{
  const e=await a("store.read('u')");await a("store.close()");await b("store.close()");const shutdown=await stop();assert.deepEqual(shutdown,{forced:false,code:0,signal:null});await start();const c=await tab();assert.deepEqual(await c("store.read('u')"),e);const derived=await c("store.read('u').then(e=>i.reconstruct(e.state,'u',e.log))");assert.deepEqual(derived,{results:e.state.results,table:e.state.table,exposureMs:e.state.exposureMs});await c("store.close()");
 });
 console.log('Integration browser scenarios: '+count+'/5');
}finally{await stop();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true});}
