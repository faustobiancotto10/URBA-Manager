async function openLocal(db){
  const {openCareer}=await import('../career/career.mjs');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{return await openCareer(db,{signal:controller.signal})}
  finally{clearTimeout(timer)}
}

const methods=['slots','read','create','execute','remove','selection','previewMatch','matchReport'];

// Keep all doubles, signed flags, substituted shirts and overlapping endpoints.
// Only ruck coordinates can be null. The wire representation never enters IDB.
export function packReport(value){
  const transfer=[];
  for(const part of value?.segments??[]){
    const rows=part.samples;
    const packed=new Float64Array(rows.reduce((n,row)=>n+1+row.length,0));
    let at=0;
    for(const row of rows){
      packed[at++]=row.length;
      for(const x of row)packed[at++]=x===null?NaN:x;
    }
    part.samples=packed;
    transfer.push(packed.buffer);
  }
  return transfer;
}
export function unpackReport(value){
  for(const part of value?.segments??[]){
    const data=part.samples, rows=[];
    for(let at=0;at<data.length;){
      const n=data[at++];
      if((n!==97&&n!==127)||at+n>data.length)throw Error('INVALID_REPLAY_SAMPLE');
      rows.push(data.subarray(at,at+n));
      at+=n;
    }
    part.samples=rows;
  }
  return value;
}

export function serveCareer(openCareer){
  let game;
  self.onmessage=async({data:{id,method,args}})=>{
    try{
      if(method==='open'){
        game=await openCareer(args[0]);
        self.postMessage({id});return;
      }
      if(!methods.includes(method))throw Error('UNKNOWN_CAREER_ACTION');
      const value=await game[method](...args);
      const transfer=packReport(value);
      self.postMessage({id,value},transfer);
    }catch(e){self.postMessage({id,error:e.message||String(e)})}
  };
}

export async function connectCareer(db,url){
  if(typeof Worker!=='function')return openLocal(db);
  let worker,serial=0,fallback;
  const pending=new Map();
  function fail(){
    worker?.terminate();
    worker=null;
    for(const entry of pending.values()){
      clearTimeout(entry.timer);
      entry.reject(Error('CAREER_WORKER_STOPPED'));
    }
    pending.clear();
  }
  function call(method,args){
    // A command may have committed before a worker crash. Never auto-replay
    // an in-flight write. Let the existing pending-command UI resolve it.
    if(!worker)return (fallback??=openLocal(db)).then(game=>game[method](...args));
    return new Promise((resolve,reject)=>{
      const id=++serial;
      // A suspended iOS worker may never report an error. Release the
      // menu on a lost response without retrying or cancelling a write.
      const deadline={slots:15000,read:60000,create:60000}[method];
      const timer=deadline&&setTimeout(()=>{
        pending.delete(id);
        if(!pending.size)fail();
        reject(Error('CAREER_TIMEOUT'));
      },deadline);
      pending.set(id,{resolve,reject,timer});
      try{worker.postMessage({id,method,args})}
      catch(error){clearTimeout(timer);pending.delete(id);reject(error)}
    });
  }
  let timer;
  try{
    worker=new Worker(url,{type:'module',name:'URBA Manager'});
    worker.onerror=event=>{event.preventDefault();fail()};
    worker.onmessageerror=fail;
    worker.onmessage=({data:{id,value,error}})=>{
      const entry=pending.get(id);
      if(!entry)return;
      clearTimeout(entry.timer);
      pending.delete(id);
      try{if(error)throw Error(error);entry.resolve(unpackReport(value))}
      catch(e){entry.reject(e)}
    };
    timer=setTimeout(fail,15000);
    await call('open',[db]);
    return Object.fromEntries(methods.map(method=>[method,(...args)=>call(method,args)]));
  }catch{
    fail();
    return openLocal(db);
  }finally{clearTimeout(timer)}
}
