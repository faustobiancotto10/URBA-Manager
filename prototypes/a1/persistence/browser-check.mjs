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
  await evaluate("(async()=>{window.api=await import('/persistence/indexeddb.mjs');window.manifest=Object.fromEntries(['schemaVersion','catalogVersion','contractsVersion','engineVersion','rulesetId','rulesetVersion','rngVersion','configVersion','calibrationVersion','hashVersion'].map(k=>[k,'v1']));window.store=await api.openPersistence('urba-test',manifest);window.initial={simDate:'2027-01-01',seed:'00112233445566778899aabbccddeeff',state:{n:0}};window.cmd=(id,rev=0,u='u',payload={})=>({universeId:u,commandId:id,expectedRevision:rev,type:'advance',payload});window.advance=e=>({accepted:true,state:{n:e.state.n+1},simDate:e.simDate,appendEvents:[{n:e.state.n+1}],cursors:{window:e.state.n+1},resultRef:null});window.run=(id,rev=0,u='u',fault='NONE')=>store.execute(cmd(id,rev,u),advance,fault);return true})()");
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
async function check(name,fn){await fn();console.log('PASS '+(++count)+': '+name);}
try{
  await start();
  const a=await tab(),b=await tab();
  await check('upgrade old replays, evict only the oldest key at capacity and isolate slots',async()=>{
    const result=await a('('+async function(){
      const name='urba-migrate';
      const db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open(name+':replays',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('replays');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('replays','readwrite');
        for(let n=0;n<12;n++){
          const universeId=n===0?'other':'team',fixtureId=String(n);
          tx.objectStore('replays').put({version:1,universeId,fixtureId,savedAt:n===8?1:100+n,segments:[[n]]},universeId+':'+fixtureId);
        }
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
      });
      db.close();
      const target=await api.openPersistence(name,manifest);
      const previous=await target.getReplay('team','8');
      const original=IDBObjectStore.prototype.openCursor;
      let fullReads=0;
      IDBObjectStore.prototype.openCursor=function(...args){
        if(this.name==='replays')fullReads++;
        return original.apply(this,args);
      };
      try{
        const ok=await target.putReplay({universeId:'team',fixtureId:'12',segments:[[12]]});
        const replaced=await target.putReplay({universeId:'team',fixtureId:'12',segments:[[120]]});
        const removed=await target.getReplay('team','8'),next=await target.getReplay('team','12');
        const kept=await target.getReplay('team','1');
        await target.clearReplays('team');
        const other=await target.getReplay('other','0');
        const cleared=await target.getReplay('team','12');
        return [previous.segments,ok,replaced,removed,next.segments,kept.segments,other.segments,cleared,fullReads];
      }finally{IDBObjectStore.prototype.openCursor=original;target.close()}
    }.toString()+')()');
    assert.deepEqual(result,[[[8]],true,true,null,[[120]],[[1]],[[0]],null,0]);
  });
  await check('blocked replay upgrade recovers and a failed timestamp write rolls back the tape',async()=>{
    const result=await a('('+async function(){
      const name='urba-replay-recovery';
      const req=indexedDB.open(name+':replays',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('replays');
      const held=await new Promise((resolve,reject)=>{
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const target=await api.openPersistence(name,manifest);
      const tape={universeId:'slot',fixtureId:'one',segments:[[1]]};
      const blocked=await target.putReplay(tape);
      held.close();
      // The upgrade must finish and release its late connection before retry.
      await new Promise((resolve,reject)=>{
        const ready=indexedDB.open(name+':replays',2);
        ready.onsuccess=()=>{ready.result.close();resolve()};
        ready.onerror=()=>reject(ready.error);
      });
      const first=await target.putReplay(tape);
      const put=IDBObjectStore.prototype.put;
      let failed;
      try{
        IDBObjectStore.prototype.put=function(...args){
          if(this.name==='replayTimes')throw Error('INJECTED_INDEX_FAILURE');
          return put.apply(this,args);
        };
        failed=await target.putReplay({...tape,segments:[[2]]});
      }finally{IDBObjectStore.prototype.put=put}
      const kept=await target.getReplay('slot','one');
      target.close();
      return [blocked,first,failed,kept?.segments];
    }.toString()+')()');
    assert.deepEqual(result,[false,true,false,[[1]]]);
  });
  await check('two tabs same universe, one CAS winner',async()=>{
    const base=await a("store.create('u',initial)");const {outcomes}=await race(a,b,'a','b',"run('a')","run('b')",base);
    assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','STALE_REVISION']);
    const e=await b("store.read('u')");assert.equal(e.revision,1);assert.equal(e.state.n,1);assert.equal(e.log.length,1);assert.equal(e.receipts.length,1);assert.equal(e.cursors.window,1);
    const loser=outcomes[0].kind==='STALE_REVISION'?'a':'b';assert.equal((await a("run('"+loser+"',1)")).kind,'COMMITTED');
  });
  await check('same ID concurrent retry returns identical receipt',async()=>{
    const base=await a("store.read('u')");const {outcomes}=await race(a,b,'same','same',"run('same',2)","run('same',2)",base);
    assert.deepEqual(outcomes.map(x=>x.kind).sort(),['COMMITTED','REPLAY']);assert.deepEqual(outcomes[0].receipt,outcomes[1].receipt);
    const e=await a("store.read('u')");assert.equal(e.revision,3);assert.equal(e.log.length,3);
    assert.equal((await b("run('same',3)")).kind,'IDEMPOTENCY_CONFLICT');
    assert.equal((await b("store.execute(cmd('same',2,'u',{changed:1}),advance)")).kind,'IDEMPOTENCY_CONFLICT');
  });
  await check('rejection and accepted command race without receipt loss',async()=>{
    const base=await a("store.read('u')");const {outcomes}=await race(a,b,'reject','advance',"store.execute(cmd('reject',3),()=>({accepted:false,reasonCodes:['DENIED']}))","run('advance',3)",base);
    assert.equal(outcomes[1].kind,'COMMITTED');
    if(outcomes[0].kind==='STALE_REVISION')assert.equal((await a("store.execute(cmd('reject',4),()=>({accepted:false,reasonCodes:['DENIED']}))")).kind,'REJECTED');
    else assert.equal(outcomes[0].kind,'REJECTED');
    const e=await a("store.read('u')");assert.equal(e.revision,4);assert.equal(e.log.length,4);assert.equal(e.receipts.length,5);
  });
  await check('two rejections collide at same revision without losing either receipt',async()=>{
    await a("store.create('reject-race',initial)");
    const base=await a("store.read('reject-race')");
    const {outcomes,traces}=await race(a,b,'r1','r2',"store.execute(cmd('r1',0,'reject-race'),()=>({accepted:false,reasonCodes:['DENIED']}))","store.execute(cmd('r2',0,'reject-race'),()=>({accepted:false,reasonCodes:['DENIED']}))",base);
    assert.deepEqual(outcomes.map(x=>x.kind),['REJECTED','REJECTED']);
    assert.deepEqual(traces.map(t=>t.length).sort(),[1,2],'loser must reattempt CAS');
    assert.ok(traces.flat().every(t=>t.revision===0));
    const e=await b("store.read('reject-race')");assert.equal(e.revision,0);assert.deepEqual(e.state,base.state);assert.deepEqual(e.log,[]);
    assert.deepEqual(e.receipts.map(x=>x.commandId).sort(),['r1','r2']);
    assert.equal((await a("store.execute(cmd('r1',0,'reject-race'),advance)")).kind,'REPLAY');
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
    const before=await a("store.read('u')");await a("store.close()");await b("store.close()");const shutdown=await stop();assert.deepEqual(shutdown,{forced:false,code:0,signal:null},'graceful restart must not use SIGKILL');await start();
    const c=await tab();assert.deepEqual(await c("store.read('u')"),before);
    assert.equal((await c("run('lost',5)")).kind,'REPLAY');
    await c("store.close()");
  });
  await check('tampered stored state with stale checksum is rejected on load and execute',async()=>{
    const c=await tab();
    await c("new Promise((resolve,reject)=>{const r=indexedDB.open('urba-test',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('universes','readwrite'),s=tx.objectStore('universes'),g=s.get('u');g.onsuccess=()=>{const e=g.result;e.state.n=999;s.put(e,'u')};tx.oncomplete=()=>{db.close();resolve(true)};tx.onabort=()=>reject(tx.error)};r.onerror=()=>reject(r.error)})");
    await assert.rejects(c("store.read('u')"),/CHECKSUM_MISMATCH/);await assert.rejects(c("run('bad',6)"),/CHECKSUM_MISMATCH/);
  });
  await check('blocked open and cancelled open close late native connection',async()=>{
    const c=await tab();
    const result=await c('('+async function(){
      const native=indexedDB.open.bind(indexedDB);
      const open=(name,version)=>new Promise((resolve,reject)=>{
        const req=native(name,version);req.onupgradeneeded=()=>req.result.createObjectStore('universes');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const results=[];
      for(const mode of ['blocked','cancelled']){
        const name='late-'+mode,held=await open(name,1);
        // v1 cannot normally upgrade an existing DB. The harness routes the
        // adapter request to v2 to exercise native blocked/late-success events.
        // Do not change the production database version.
        let finish;
        const late=new Promise(resolve=>{finish=resolve;});
        indexedDB.open=function(n,v){
          const req=native(n,2);
          // A separate task observes the connection after all success handlers.
          req.addEventListener('success',()=>setTimeout(()=>{
            let closed=false;try{req.result.transaction('universes');}catch(e){closed=e.name==='InvalidStateError';}
            if(!closed)req.result.close();
            finish({closed,success:true});
          },0));
          req.addEventListener('error',()=>finish({closed:true,success:false,error:req.error?.name}));
          return req;
        };
        const ac=new AbortController();
        try{
          if(mode==='cancelled'){
            // Cancel while request is queued, before native blocked event.
            // Adapter must reject immediately even while held remains open.
            const opening=api.openPersistence(name,manifest,{signal:ac.signal});
            const outcome=opening.then(s=>{s.close();return 'resolved';},e=>e.message);
            ac.abort();
            const reason=await Promise.race([outcome,new Promise(resolve=>setTimeout(()=>resolve('TIMEOUT'),1000))]);
            // If aborted before native open, no late handle can exist. Also
            // exercise a pending request below using an explicit open barrier.
            results.push({mode:'pre-cancel',reason});
          }
          // A separate controller allows cancellation at an already pending open.
          const ctrl=new AbortController();
          let observed;
          if(mode==='cancelled'){
            // Hold cancellation until the native open has been issued, but
            // before the browser dispatches its blocked event to the adapter.
            const wrapped=indexedDB.open;
            indexedDB.open=function(...args){const req=wrapped.apply(this,args);queueMicrotask(()=>ctrl.abort());return req;};
          }
          const opening=api.openPersistence(name,manifest,{signal:ctrl.signal});
          const outcome=opening.then(s=>{s.close();return 'resolved';},e=>e.message);
          observed=await Promise.race([outcome,new Promise(resolve=>setTimeout(()=>resolve('TIMEOUT'),1500))]);
          held.close();
          const final=await Promise.race([late,new Promise(resolve=>setTimeout(()=>resolve({closed:false,timeout:true}),3000))]);
          results.push({mode,reason:observed,...final});
        }finally{held.close();indexedDB.open=native;}
      }
      return results;
    }.toString()+')()');
    console.log('LATE_OPEN',JSON.stringify(result));
    assert.deepEqual(result,[{mode:'blocked',reason:'DB_BLOCKED',closed:true,success:true},{mode:'pre-cancel',reason:'DB_CANCELLED'},{mode:'cancelled',reason:'DB_CANCELLED',closed:true,success:true}]);
  });
  console.log('BROWSER PASS '+count+'/'+count+' (real native IndexedDB, two tabs, browser restart)');
}finally{await stop();await new Promise(resolve=>server.close(resolve));await rm(profile,{recursive:true,force:true});}
