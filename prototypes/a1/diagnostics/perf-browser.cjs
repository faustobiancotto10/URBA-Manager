// Run on the packaged Pages directory with Playwright in NODE_PATH.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir=process.argv[2];
const server=createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!/^(media\/)?[\w.-]+$/.test(file)||!fs.existsSync(dir+'/'+file)){res.writeHead(404).end();return}
  res.setHeader('content-type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');
  res.end(fs.readFileSync(dir+'/'+file));
});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']});
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const page=await browser.newPage({viewport:{width:874,height:402},deviceScaleFactor:2,hasTouch:true});
    page.setDefaultTimeout(180000);
    const errors=[],workers=[];
    page.on('worker',worker=>workers.push(worker.url().split('/').pop()));
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('https://urba.org.ar/**',r=>r.abort());
    await page.addInitScript(()=>{
      let serial=1;
      crypto.randomUUID=()=>(serial++).toString(16).padStart(32,'0');
      crypto.getRandomValues=a=>a.map((_,i)=>17*i);
      window.tasks=[];
      new PerformanceObserver(l=>tasks.push(...l.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask'});
      new MutationObserver((_,ob)=>{
        if(document.querySelector('#universe')){window.ready=performance.now();ob.disconnect()}
      }).observe(document,{childList:true,subtree:true});
    });
    const cdp=await page.context().newCDPSession(page);
    const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize};
    const m={browser:browser.version()}, timings={};
    const url=process.argv[3]||'http://127.0.0.1:'+server.address().port+'/index.html';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForLoadState('load');
    await page.waitForFunction(()=>window.ready);
    Object.assign(m,await page.evaluate(()=>({menu:Math.round(ready),load:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
      resources:performance.getEntriesByType('resource').map(r=>[r.name.split('/').pop(),r.encodedBodySize]).filter(x=>x[1])})));
    const click=async s=>{
      const t=performance.now();
      await page.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error(s+' '+document.querySelector('#feedback').textContent);el.click()},s);
      await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
      return Math.round(performance.now()-t);
    };
    const act=async name=>{timings[name]=await click('[data-action="'+name+'"]');console.error(name,timings[name])};
    const tab=name=>click('[data-tab="'+name+'"]');
    await click('input[value="urba-san-cirano-first"]');
    await act('create');
    if(process.env.CREATE_ONLY){
      assert.match(await page.locator('#app').innerText(),/Fecha 1/);
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({browser:m.browser,create:timings.create,workers:workers.length}));
      return;
    }
    m.navigation=await page.evaluate(async()=>{
      const samples=[];
      for(let i=0;i<3;i++)for(const name of ['Plantel','Táctica','Calendario','Competencias','Captación','Juveniles','Staff','Instalaciones','Finanzas','Club','Centro de datos','Inicio']){
        const t=performance.now();
        document.querySelector('[data-tab="'+name+'"]').click();
        const handler=performance.now()-t;
        while(document.querySelector('#app').getAttribute('aria-busy')==='true')await new Promise(requestAnimationFrame);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        samples.push([name,+handler.toFixed(1),Math.round(performance.now()-t)]);
      }
      return samples;
    });
    m.heapStart=await heap();
    m.workers=workers.slice();
    if(process.env.EXPECT_WORKER)assert.equal(workers.length,1);
    await tab('Entrenamiento');await act('train');await act('skip-training');
    await tab('Calendario');await act('selection');await act('play');
    await page.waitForSelector('#replay-score',{state:'attached'});
    assert.equal(await page.locator('.match-canvas').getAttribute('data-players'),'30');
    m.heapMatch=await heap();
    m.workerHeap=await Promise.all(page.workers().map(w=>w.evaluate(()=>performance.memory?.usedJSHeapSize??null)));
    m.frames=await page.evaluate(()=>new Promise(resolve=>{
      let prev,start,delta=[];
      function tick(t){
        start??=t;if(prev)delta.push(t-prev);prev=t;
        if(t-start<5000)return requestAnimationFrame(tick);
        delta.sort((a,b)=>a-b);
        resolve({fps:+(delta.length*1000/(t-start)).toFixed(1),p95:+delta[Math.floor(.95*delta.length)].toFixed(1),
          over50:delta.filter(t=>t>50).length,clock:document.querySelector('#replay-clock').textContent});
      }
      requestAnimationFrame(tick);
    }));
    // A try may have been scored within the five-second sampling window.
    if(await page.locator('[data-action=review-back]').count())await act('review-back');
    await act('replay-end');await act('jump-confirm');m.score=await page.locator('#final-score').textContent();
    await tab('Calendario');await act('simulate-rival');await act('close');
    m.heapAfter=await heap();
    m.tasks=await page.evaluate(()=>tasks);
    m.bytes=await page.evaluate(async()=>new Promise(resolve=>{
      const req=indexedDB.open('urba-playable-v1');
      req.onsuccess=()=>{const q=req.result.transaction('universes').objectStore('universes').openCursor();
        q.onsuccess=()=>resolve(new Blob([JSON.stringify(q.result.value)]).size)};
    }));
    await page.reload();await page.waitForSelector('[data-current]',{state:'attached'});
    timings.resume=await click('[data-current]');
    assert.match(await page.locator('#app').innerText(),/Fecha 2/);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({...m,timings}));
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
