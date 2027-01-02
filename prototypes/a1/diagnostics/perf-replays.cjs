// Profile insertion at capacity with a single real spatial tape, in a fresh browser.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const engine=process.argv[2]||'chromium';
(async()=>{
  const {makeServer}=await import('../playable/server.mjs');
  const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?{
    executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']
  }:{});
  const server=makeServer();
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const page=await browser.newPage({viewport:{width:852,height:393},hasTouch:true});
    page.setDefaultTimeout(120000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('https://urba.org.ar/**',r=>r.abort());
    await page.addInitScript(()=>{
      let serial=1;
      crypto.randomUUID=()=>(serial++).toString(16).padStart(32,'0');
      crypto.getRandomValues=a=>a.map((_,i)=>17*i);
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/playable/index.html');
    await page.waitForSelector('#universe');
    for(const s of ['input[value=urba-san-cirano-first]','[data-action=create]','[data-tab=Entrenamiento]',
      '[data-action=train]','[data-action=skip-training]','[data-tab=Calendario]','[data-action=selection]',
      '[data-action=play]','[data-action=replay-end]','[data-action=jump-confirm]']){
      await page.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error(s);el.click()},s);
      await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
    }
    const result=await page.evaluate(async()=>{
      const {openPersistence}=await import('/persistence/indexeddb.mjs');
      const {MANIFEST}=await import('/career/career.mjs');
      const request=req=>new Promise((resolve,reject)=>{
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const source=await request(indexedDB.open('urba-playable-v1:replays'));
      const {value:tape}=await request(source.transaction('replays').objectStore('replays').openCursor());
      source.close();
      const store=await openPersistence('perf-replays',MANIFEST);
      const ms=[];
      for(let i=0;i<18;i++){
        const start=performance.now();
        if(!await store.putReplay({...tape,fixtureId:String(i)}))throw Error('TAPE_WRITE');
        ms.push(Math.round(performance.now()-start));
      }
      const db=await request(indexedDB.open('perf-replays:replays'));
      const keys=await request(db.transaction('replays').objectStore('replays').getAllKeys());
      db.close();
      const last=await store.getReplay(tape.universeId,'17');
      store.close();
      return {score:document.querySelector('#final-score').textContent,logHash:tape.logHash,
        samples:tape.segments.reduce((n,s)=>n+s.samples.length,0),ms,
        retained:keys.map(k=>Number(k.slice(k.lastIndexOf(':')+1))).sort((a,b)=>a-b),
        intact:JSON.stringify(last.segments)===JSON.stringify(tape.segments)};
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(result.retained,Array.from({length:12},(_,i)=>i+6));
    assert.ok(result.samples>0&&result.intact);
    console.log(JSON.stringify({engine,browser:browser.version(),...result}));
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
