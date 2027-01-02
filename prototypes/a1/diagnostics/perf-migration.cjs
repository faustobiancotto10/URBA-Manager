const fs=require('node:fs'),pw=require('playwright'),http=require('node:http'),assert=require('node:assert/strict');
const engine=process.argv[2];
const [,base,candidate]=process.argv.slice(2);
let dir=base;
const server=http.createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!/^(media\/)?[\w.-]+$/.test(file)||!fs.existsSync(dir+'/'+file)){res.writeHead(404).end();return}
  res.setHeader('content-type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');
  res.setHeader('Cache-Control','no-store');res.end(fs.readFileSync(dir+'/'+file));
});
(async()=>{
  const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox']}:{});let p;
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const page=p=await browser.newPage({viewport:{width:874,height:402},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    page.setDefaultTimeout(240000);
    const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(String(e))});
    page.on('worker',()=>console.log('Worker created'));
    await page.route('https://urba.org.ar/**',r=>r.abort());
    await page.addInitScript(()=>{
      let serial=1;crypto.randomUUID=()=>(serial++).toString(16).padStart(32,'0');crypto.getRandomValues=a=>a.map((_,i)=>17*i);
    });
    const url='http://127.0.0.1:'+server.address().port+'/index.html';
    const wait=async()=>page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
    const click=async s=>{
      await page.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error(s+' '+document.querySelector('#feedback').textContent);el.click()},s);
      await wait();console.log(s,await page.locator('#feedback').textContent());
    };
    const act=name=>click('[data-action="'+name+'"]'),tab=name=>click('[data-tab="'+name+'"]');
    const save=()=>page.evaluate(()=>new Promise(resolve=>{
      const req=indexedDB.open('urba-playable-v1');
      req.onsuccess=()=>{const q=req.result.transaction('universes').objectStore('universes').openCursor();
        q.onsuccess=()=>{const x=q.result.value;resolve([x.revision,x.checksum,x.state.cycle.academy.results.length,x.log.length]);req.result.close()}};
    }));
    console.log(browser.version());await page.goto(url);await page.waitForSelector('#universe');
    await click('input[value="urba-san-cirano-first"]');await act('create');
    await tab('Entrenamiento');await act('train');await act('skip-training');
    await tab('Calendario');await act('selection');await act('play');await act('replay-end');await act('jump-confirm');
    const final=await page.locator('#final-score').textContent();console.log(final);
    await tab('Calendario');await act('simulate-rival');await act('close');
    const old=await save();console.log('old',old);
    dir=candidate;await page.reload();await page.waitForSelector('[data-current]',{state:'attached'});
    await click('[data-current]');assert.match(await page.locator('#app').innerText(),/Fecha 2/);
    assert.deepEqual(await save(),old);
    await tab('Configuración');assert.equal(await page.locator('#graphics-quality').inputValue(),'auto');
    for(const profile of ['high','balanced','auto','battery']){
      await page.selectOption('#graphics-quality',profile);
      assert.equal(await page.evaluate(()=>localStorage.getItem('urba-graphics')),profile);
    }
    await tab('Captación');
    await page.evaluate(()=>{let i=10;while(i--&&document.querySelector('[data-action=more-scout]'))document.querySelector('[data-action=more-scout]').click()});
    assert.equal(await page.locator('tbody tr').count(),299);
    await tab('Centro de datos');await act('report');
    if(!await page.locator('.match-canvas').count())await act('replay-toggle');
    if((await page.locator('[data-action=replay-toggle]').textContent())!=='Pausar')await act('replay-toggle');
    await page.waitForTimeout(650);
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    const clock=()=>page.locator('#replay-clock').textContent();
    const t=await clock();await page.waitForTimeout(350);assert.equal(await clock(),t);
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await page.waitForFunction(t=>document.querySelector('#replay-clock').textContent!==t,t);
    await act('replay-toggle');await act('cinema');
    for(const [width,height] of [[390,844],[844,390],[932,430],[667,375],[874,402]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(([w,h])=>{
        const c=document.querySelector('canvas');
        return Math.abs(c.width/c.height-w/h)<.03;
      },[width,height],{timeout:10000}).catch(()=>{});

      const size=await page.evaluate(()=>{const c=document.querySelector('canvas');return [c.width,c.height,innerWidth,innerHeight,c.clientWidth,c.clientHeight]});
      console.log(width,height,size);assert(Math.abs(size[0]/size[1]-width/height)<.03);
    }
    await act('cinema');await act('replay-end');await act('jump-confirm');assert.equal(await page.locator('#final-score').textContent(),final);
    await tab('Juveniles');assert.equal(await page.locator('[data-academy-result]').count(),1);
    assert.deepEqual(await save(),old);assert.deepEqual(errors,[]);
    if(process.env.SAMPLE_FRAMES){
      // Each draw sets data-action, even during a referee meeting or toss.
      // Count updates to the pitch, not empty display callbacks.
      const cdp=engine==='chromium'?await page.context().newCDPSession(page):null;
      for(const profile of ['auto','battery','balanced','high','auto']){
        await tab('Configuración');await page.selectOption('#graphics-quality',profile);
        await tab('Centro de datos');await act('report');await act('replay-toggle');
        await page.locator('.match-canvas[data-players="30"]').waitFor();
        const frames=await page.evaluate(async()=>{
          const intervals=[];
          let prev;
          const observer=new MutationObserver(records=>{
            if(!records.some(r=>r.target.matches('.match-canvas')))return;
            const now=performance.now();
            if(prev!==undefined)intervals.push(now-prev);
            prev=now;
          });
          observer.observe(document.querySelector('#app'),{subtree:true,attributes:true,attributeFilter:['data-action']});
          const t=performance.now();
          await new Promise(r=>setTimeout(r,5000));
          observer.disconnect();
          const seconds=(performance.now()-t)/1000;
          intervals.sort((a,b)=>a-b);
          const canvas=document.querySelector('.match-canvas');
          return {fps:+((intervals.length+1)/seconds).toFixed(1),
            p95:+intervals[Math.floor(.95*intervals.length)].toFixed(1),over50:intervals.filter(v=>v>50).length,
            pixels:[canvas.width,canvas.height],players:Number(canvas.dataset.players)};
        });
        assert.equal(frames.players,30);
        await act('replay-end');await act('jump-confirm');
        assert.equal(await page.locator('#final-score').textContent(),final);
        await tab('Inicio');
        assert.equal(await page.locator('.match-canvas').count(),0);
        if(cdp){
          await cdp.send('HeapProfiler.collectGarbage');
          frames.heapAfter=(await cdp.send('Runtime.getHeapUsage')).usedSize;
          frames.dom=await cdp.send('Memory.getDOMCounters');
        }
        console.log('FRAMES '+JSON.stringify({engine,browser:browser.version(),profile,final,...frames}));
      }
      assert.deepEqual(await save(),old);
      assert.deepEqual(errors,[]);
    }
    await tab('Entrenamiento');await act('train');assert.equal((await save())[0],old[0]+1);
    console.log('PASS',engine,final,await save());
  }catch(e){console.error(e,await p?.locator('#feedback').textContent().catch(()=>''));process.exitCode=1}
  finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
