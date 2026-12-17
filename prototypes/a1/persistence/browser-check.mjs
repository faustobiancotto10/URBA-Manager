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
const served=new Set(['/deterministic.ts','/persistence/envelope.mjs','/persistence/indexeddb.mjs']);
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
  if(proc&&proc.exitCode===null){
    const exited=once(proc,'exit');
    try{await browserSocket.call('Browser.close');}catch{}
    await Promise.race([exited,delay(5000)]);
    if(proc.exitCode===null){proc.kill('SIGKILL');await exited;}
  }
  browserSocket?.close();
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
  await evaluate("(async()=>{window.api=await import('/persistence/indexeddb.mjs');window.manifest=Object.fromEntries(['schemaVersion','catalogVersion','contractsVersion','engineVersion','rulesetId','rulesetVersion','rngVersion','configVersion','calibrationVersion','hashVersion'].map(k=>[k,'v1']));window.store=await api.openPersistence('urba-test',manifest);window.initial={simDate:'2027-01-01',seed:'00112233445566778899aabbccddeeff',state:{n:0}};window.cmd=(id,rev=0,u='u',payload={})=>({universeId:u,commandId:id,expectedRevision:rev,type:'advance',payload});window.advance=e=>({accepted:true,state:{n:e.state.n+1},simDate:e.simDate,appendEvents:[{n:e.state.n+1}],cursors:{window:e.state.n+1},resultRef:null});window.run=(id,rev=0,u='u',fault='NONE')=>store.execute(cmd(id,rev,u),advance,fault);return true})()");
  return evaluate;
}
let count=0;
async function check(name,fn){await fn();console.log('PASS '+(++count)+': '+name);}
try{
  await start();
  const a=await tab(),b=await tab();
  await check('two tabs same universe, one CAS winner',async()=>{
    await a("store.create('u',initial)");const outcomes=await Promise.all([a("run('a')"),b("run('b')")]);
    assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','STALE_REVISION']);
    const e=await b("store.read('u')");assert.equal(e.revision,1);assert.equal(e.state.n,1);assert.equal(e.log.length,1);assert.equal(e.receipts.length,1);assert.equal(e.cursors.window,1);
    const loser=outcomes[0].kind==='STALE_REVISION'?'a':'b';assert.equal((await a("run('"+loser+"',1)")).kind,'COMMITTED');
  });
  await check('same ID concurrent retry returns identical receipt',async()=>{
    const outcomes=await Promise.all([a("run('same',2)"),b("run('same',2)")]);
    assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','REPLAY']);assert.deepEqual(outcomes[0].receipt,outcomes[1].receipt);
    const e=await a("store.read('u')");assert.equal(e.revision,3);assert.equal(e.log.length,3);
    assert.equal((await b("run('same',3)")).kind,'IDEMPOTENCY_CONFLICT');
    assert.equal((await b("store.execute(cmd('same',2,'u',{changed:1}),advance)")).kind,'IDEMPOTENCY_CONFLICT');
  });
  await check('rejection and accepted command race without receipt loss',async()=>{
    const outcomes=await Promise.all([a("store.execute(cmd('reject',3),()=>({accepted:false,reasonCodes:['DENIED']}))"),b("run('advance',3)")]);
    assert.equal(outcomes[1].kind,'COMMITTED');
    if(outcomes[0].kind==='STALE_REVISION')assert.equal((await a("store.execute(cmd('reject',4),()=>({accepted:false,reasonCodes:['DENIED']}))")).kind,'REJECTED');
    else assert.equal(outcomes[0].kind,'REJECTED');
    const e=await a("store.read('u')");assert.equal(e.revision,4);assert.equal(e.log.length,4);assert.equal(e.receipts.length,5);
  });
  await check('abort after put rolls back all fields and receipt',async()=>{
    const before=await a("store.read('u')");await assert.rejects(a("run('abort',4,'u','ABORT_AFTER_PUT')"),/INJECTED_ABORT/);assert.deepEqual(await b("store.read('u')"),before);
    assert.equal((await b("run('abort',4)")).kind,'COMMITTED');
  });
  await check('lost response after commit recovers original receipt',async()=>{
    await assert.rejects(a("run('lost',5,'u','LOSE_RESPONSE_AFTER_COMMIT')"),/INJECTED_RESPONSE_LOSS/);
    const e=await b("store.read('u')");assert.equal(e.revision,6);assert.equal(e.state.n,6);assert.equal(e.log.length,6);
    const replay=await b("run('lost',5)");assert.equal(replay.kind,'REPLAY');assert.deepEqual(replay.receipt,e.receipts.find(r=>r.commandId==='lost'));
    assert.deepEqual(await a("store.read('u')"),e);
  });
  await check('universe isolation and duplicate create',async()=>{
    await b("store.create('v',initial)");assert.equal((await a("run('same',0,'v')")).kind,'COMMITTED');
    await assert.rejects(b("store.create('u',initial)"));assert.equal((await a("store.read('u')")).revision,6);assert.equal((await a("store.read('v')")).revision,1);
  });
  await check('invalid JSON and incompatible manifest do not mutate',async()=>{
    const before=await a("store.read('u')");
    await assert.rejects(a("store.execute(cmd('bad',6,'u',{text:String.fromCharCode(0xd800)}),advance)"),/INVALID_UNICODE/);
    await assert.rejects(b("(async()=>{const s=await api.openPersistence('urba-test',{...manifest,engineVersion:'v2'});try{return await s.read('u')}finally{s.close()}})()"),/MANIFEST_MISMATCH/);
    assert.deepEqual(await b("store.read('u')"),before);
  });
  await check('close both handles and restart browser profile, recover exact envelope',async()=>{
    const before=await a("store.read('u')");await a("store.close()");await b("store.close()");await stop();await start();
    const c=await tab();assert.deepEqual(await c("store.read('u')"),before);
    assert.equal((await c("run('lost',5)")).kind,'REPLAY');
    await c("store.close()");
  });
  await check('tampered stored state with stale checksum is rejected on load and execute',async()=>{
    const c=await tab();
    await c("new Promise((resolve,reject)=>{const r=indexedDB.open('urba-test',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('universes','readwrite'),s=tx.objectStore('universes'),g=s.get('u');g.onsuccess=()=>{const e=g.result;e.state.n=999;s.put(e,'u')};tx.oncomplete=()=>{db.close();resolve(true)};tx.onabort=()=>reject(tx.error)};r.onerror=()=>reject(r.error)})");
    await assert.rejects(c("store.read('u')"),/CHECKSUM_MISMATCH/);await assert.rejects(c("run('bad',6)"),/CHECKSUM_MISMATCH/);
  });
  console.log('BROWSER PASS '+count+'/'+count+' (real native IndexedDB, two tabs, browser restart)');
}finally{await stop();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true});}
