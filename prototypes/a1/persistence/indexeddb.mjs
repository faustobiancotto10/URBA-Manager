// Native IndexedDB adapter. One envelope per universe, atomic read/compare/write.
// No crypto, network or external await inside a live IDB transaction.
import {canonicalJSON} from '../deterministic.ts';
import {snapshot,requireThat,initialEnvelope,verifyEnvelope,prepareCommand,classify,prepareNext} from './envelope.mjs';
const STORE='universes';
const faults=['NONE','ABORT_AFTER_PUT','LOSE_RESPONSE_AFTER_COMMIT'];
// IndexedDB open requests cannot be cancelled by the platform. Reject promptly,
// but retain terminal handlers so a connection delivered later is closed.
function openDB(name,signal){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(Error('DB_CANCELLED'));return;}
    const request=indexedDB.open(name,1);
    let settled=false;
    const cleanup=()=>signal?.removeEventListener('abort',cancel);
    const fail=error=>{if(!settled){settled=true;cleanup();reject(error);}};
    const cancel=()=>fail(Error('DB_CANCELLED'));
    signal?.addEventListener('abort',cancel,{once:true});
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);
    };
    request.onerror=()=>fail(request.error);
    request.onblocked=()=>fail(Error('DB_BLOCKED'));
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      if(settled){db.close();return;}
      settled=true;cleanup();resolve(db);
    };
  });
}
// Resolve only after transaction completion, not request success.
function transaction(db,mode,run){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode);
    let value,failure;
    tx.oncomplete=()=>resolve(value);
    tx.onabort=()=>reject(failure||tx.error||Error('TX_ABORTED'));
    const fail=e=>{failure=e;try{tx.abort();}catch{}};
    try{run(tx.objectStore(STORE),v=>{value=v;},fail);}catch(e){fail(e);}
  });
}
function getRaw(db,id){
  return transaction(db,'readonly',(store,finish)=>{
    const request=store.get(id);request.onsuccess=()=>finish(request.result);
  });
}
// IDB has already cloned the data. Compare every field against the private,
// verified JSON tree. A checksum string alone does not detect edited content.
function sameStored(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  if(Array.isArray(b)){
    if(!Array.isArray(a)||a.length!==b.length||Object.keys(a).length!==b.length)return false;
    for(let i=0;i<b.length;i++)if(!Object.hasOwn(a,i)||!sameStored(a[i],b[i]))return false;
    return true;
  }
  if(Object.getPrototypeOf(a)!==Object.prototype)return false;
  const keys=Object.keys(a);
  if(keys.length!==Object.keys(b).length)return false;
  for(const k of keys)if(!Object.hasOwn(b,k)||!sameStored(a[k],b[k]))return false;
  return true;
}
function immutable(value){
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const item of Object.values(value))immutable(item);
    Object.freeze(value);
  }
  return value;
}
function cas(db,id,expected,next,fault){
  return transaction(db,'readwrite',(store,finish,fail)=>{
    const get=store.get(id);
    get.onsuccess=()=>{
      try{
        // Compare all stored bytes semantically, not revision alone: a rejected
        // command can add a receipt at the SAME revision. A race is retried
        // from a freshly checksum-verified snapshot outside this transaction.
        if(get.result===undefined||!sameStored(get.result,expected)){finish(false);return;}
        const put=store.put(next,id);
        put.onsuccess=()=>{
          if(fault==='ABORT_AFTER_PUT'){fail(Error('INJECTED_ABORT'));return;}
          finish(true);
        };
      }catch(e){fail(e);}
    };
  });
}
const REPLAY_STORE='replays',REPLAY_TIMES='replayTimes',REPLAY_VERSION=1,MAX_REPLAYS=12;
// Only the optional tape database gains an index. The upgrade is atomic and
// leaves v1 tape values, primary keys and the separate career database intact.
function openReplayDB(name,invalidate){
  if(typeof indexedDB==='undefined')return Promise.resolve(null);
  return new Promise(resolve=>{
    try{
      let blocked=false;
      const req=indexedDB.open(name+':replays',2);
      req.onupgradeneeded=()=>{
        // Keep the index on tiny records. Some browsers clone a complete
        // spatial tape again on every put when the index lives on the tape.
        const times=req.result.createObjectStore(REPLAY_TIMES);
        times.createIndex('savedAt','savedAt');
        if(!req.result.objectStoreNames.contains(REPLAY_STORE)){
          req.result.createObjectStore(REPLAY_STORE);
          return;
        }
        // Backfill at most the existing 12 timestamps inside the upgrade.
        const old=req.transaction.objectStore(REPLAY_STORE).openCursor();
        old.onsuccess=()=>{
          const c=old.result;
          if(!c)return;
          times.put({savedAt:c.value?.savedAt??0},c.key);
          c.continue();
        };
      };
      req.onerror=()=>{invalidate();resolve(null)};
      req.onblocked=()=>{blocked=true;resolve(null)};
      req.onsuccess=()=>{
        const rdb=req.result;
        // A blocked request can still succeed after another tab closes.
        // Its caller already fell back to reconstructing the match.
        const release=()=>{rdb.close();invalidate()};
        if(blocked){release();return}
        rdb.onversionchange=release;
        rdb.onclose=invalidate;
        resolve(rdb);
      };
    }catch{resolve(null);}
  });
}
function replayTx(rdb,mode,run){
  if(!rdb)return Promise.resolve(null);
  return new Promise(resolve=>{
    try{
      const tx=rdb.transaction(mode==='readwrite'?[REPLAY_STORE,REPLAY_TIMES]:REPLAY_STORE,mode);
      let val=null;
      tx.oncomplete=()=>resolve(val);
      tx.onabort=()=>resolve(null);
      try{run(tx.objectStore(REPLAY_STORE),v=>{val=v;})}
      catch{tx.abort()}
    }catch{resolve(null);}
  });
}

export async function openPersistence(name,expectedManifest,{signal}={}){
  const manifest=snapshot(expectedManifest);
  // Validate shape even when opening an empty database.
  const {validateManifest}=await import('../deterministic.ts');
  validateManifest(manifest);
  requireThat(typeof name==='string'&&name.length>0,'INVALID_DB_NAME');
  const db=await openDB(name,signal);
  let replayDbPromise=null;
  const replayDb=()=>replayDbPromise??=openReplayDB(name,()=>{replayDbPromise=null});
  async function getReplay(universeId,fixtureId){
    const rdb=await replayDb();
    const rec=await replayTx(rdb,'readonly',(s,finish)=>{
      const req=s.get(universeId+':'+fixtureId);req.onsuccess=()=>finish(req.result??null);
    });
    return rec&&rec.version===REPLAY_VERSION?rec:null;
  }
  async function putReplay(record){
    const rdb=await replayDb();
    if(!rdb||!record?.universeId||!record?.fixtureId)return false;
    const key=record.universeId+':'+record.fixtureId;
    const entry={version:REPLAY_VERSION,...record,savedAt:Date.now()};
    return Boolean(await replayTx(rdb,'readwrite',(s,finish)=>{
      const times=s.transaction.objectStore(REPLAY_TIMES);
      s.put(entry,key);
      times.put({savedAt:entry.savedAt},key);
      // The index orders ties by primary key, matching the old stable sort.
      // Read only the excess keys. Never deserialize 12 full spatial tapes.
      const count=times.count();
      count.onsuccess=()=>{
        const excess=count.result-MAX_REPLAYS;
        if(excess<=0){finish(true);return}
        const oldest=times.index('savedAt').getAllKeys(null,excess);
        oldest.onsuccess=()=>{
          for(const key of oldest.result){s.delete(key);times.delete(key)}
          finish(true);
        };
      };
    }));
  }
  async function clearReplays(universeId){
    const rdb=await replayDb();
    if(!rdb)return;
    await replayTx(rdb,'readwrite',(s,finish)=>{
      const cur=s.openKeyCursor();
      cur.onsuccess=()=>{
        const c=cur.result;
        if(!c){finish(true);return;}
        if(String(c.key).startsWith(universeId+':')){
          s.delete(c.key);
          s.transaction.objectStore(REPLAY_TIMES).delete(c.key);
        }
        c.continue();
      };
    });
  }
  async function read(id){
    requireThat(typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id),'INVALID_UNIVERSE');
    const raw=await getRaw(db,id);
    requireThat(raw!==undefined,'UNIVERSE_NOT_FOUND');
    return verifyEnvelope(raw,manifest,id);
  }
  // One immutable working set per connection. Keep normal read() detached
  // for callers that own and edit their results. The async domain transaction
  // may carry out work before CAS, but cannot mutate its verified base.
  let current;
  async function inspect(id){
    requireThat(typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(id),'INVALID_UNIVERSE');
    const raw=await getRaw(db,id);
    requireThat(raw!==undefined,'UNIVERSE_NOT_FOUND');
    if(current?.universeId===id&&raw?.checksum===current.checksum&&sameStored(raw,current))return current;
    return current=immutable(await verifyEnvelope(raw,manifest,id));
  }
  async function update(input,decide,fault='NONE'){
    requireThat(typeof decide==='function'&&faults.includes(fault),'INVALID_EXECUTION');
    const prepared=immutable(await prepareCommand(input)), id=prepared.command.universeId;
    for(let tries=0;tries<16;tries++){
      const base=await inspect(id);
      const decision=await decide(base,prepared);
      const gate=classify(base,prepared);
      if(gate.kind!=='READY')return {outcome:gate};
      const next=await prepareNext(base,prepared,decision,manifest);
      if(!await cas(db,id,base,next.envelope,fault))continue;
      if(fault==='LOSE_RESPONSE_AFTER_COMMIT')throw Error('INJECTED_RESPONSE_LOSS');
      current=immutable(next.envelope);
      return {envelope:current,outcome:{kind:next.receipt.accepted?'COMMITTED':'REJECTED',receipt:next.receipt}};
    }
    throw Error('CAS_RETRY_LIMIT');
  }
  async function create(id,initial){
    const e=await initialEnvelope(manifest,id,initial);
    await transaction(db,'readwrite',(store,finish)=>{
      const req=store.add(e,id);req.onsuccess=()=>finish(true);
    });
    // Release any previous slot only after a successful insert.
    current=immutable(e);
    return snapshot(e);
  }
  async function execute(input,decide,fault='NONE'){
    requireThat(typeof decide==='function'&&faults.includes(fault),'INVALID_EXECUTION');
    const prepared=await prepareCommand(input), id=prepared.command.universeId;
    for(let tries=0;tries<16;tries++){
      const base=await read(id);
      const gate=classify(base,prepared);
      if(gate.kind!=='READY')return gate;
      // Synchronous pure reducer only. Promise/invalid decision rejected by snapshot.
      const decision=decide(snapshot(base),snapshot(prepared.command));
      const next=await prepareNext(base,prepared,decision,manifest);
      if(!await cas(db,id,base,next.envelope,fault))continue;
      if(fault==='LOSE_RESPONSE_AFTER_COMMIT')throw Error('INJECTED_RESPONSE_LOSS');
      return {kind:next.receipt.accepted?'COMMITTED':'REJECTED',receipt:next.receipt};
    }
    throw Error('CAS_RETRY_LIMIT');
  }
  // Keep only the projected metadata, never an array of full match logs.
  function catalog(project){
    return transaction(db,'readonly',(store,finish,fail)=>{
      const list=[],request=store.openCursor();
      request.onsuccess=()=>{
        const c=request.result;
        if(!c){finish(list);return;}
        try{list.push(project(c.key,c.value));c.continue();}catch(e){fail(e);}
      };
    });
  }
  async function remove(id,checksum){
    const base=await read(id);
    requireThat(base.checksum===checksum,'STALE_SLOT');
    const expected=canonicalJSON(base);
    const removed=await transaction(db,'readwrite',(store,finish,fail)=>{
      const req=store.get(id);
      req.onsuccess=()=>{
        try{
          requireThat(req.result&&canonicalJSON(req.result)===expected,'STALE_SLOT');
          store.delete(id).onsuccess=()=>finish(true);
        }catch(e){fail(e);}
      };
    });
    if(current?.universeId===id)current=null;
    await clearReplays(id);
    return removed;
  }
  return {catalog,remove,create,read,inspect,update,execute,getReplay,putReplay,clearReplays,close:()=>{db.close();replayDbPromise?.then(r=>r?.close());}};
}
