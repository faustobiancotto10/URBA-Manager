// Optional Chromium smoke test. Same local environment as mobile-choices.cjs.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function test(){
  const {makeServer}=await import('../playable/server.mjs');
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url=process.env.URBA_URL||'http://127.0.0.1:'+server.address().port+'/';
  const proxy=url.startsWith('https')&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined;
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-gpu'],proxy});
  try{
    const page=await browser.newPage({viewport:{width:852,height:393},hasTouch:true,isMobile:true,ignoreHTTPSErrors:true});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const session=await page.context().newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.setBlockedURLs",{urls:["https://urba.org.ar/*"]});
    const tap=s=>page.locator(s).first().tap({timeout:20000});
    const action=a=>tap('[data-action="'+a+'"]');
    const tab=t=>tap('.sidebar [data-tab="'+t+'"]');
    const shot=key=>page.screenshot({path:'/tmp/'+key+'.png'});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await tap('[data-view=new][data-action=entry]');
    await tap('input[value=urba-san-cirano-first]');
    await action('create');
    page.on('dialog',dialog=>dialog.accept());
    const idle=async()=>{
      await page.waitForSelector('#app[aria-busy=false]');
      const feedback=page.locator('#feedback');
      if(await feedback.getAttribute('data-tone')==='error')throw Error(await feedback.textContent());
    };
    const op=async(k,v)=>{
      await tap('[data-op="'+k+'"]'+(v==null?'':'[data-value="'+v+'"]'));
      await idle();
    };
    const choice=async(k,value)=>{
      await tap('urba-choice:has([data-camp="'+k+'"])');
      await page.locator('.choice-options button').filter({hasText:value}).first().tap();
    };
    await tab('Staff');
    await shot('crew');
    await op('staffTab',3);
    await shot('offers');
    assert.match(await page.locator('.offer-grid').textContent(),/Santiago Rico/);
    assert.match(await page.locator('.camp-list').textContent(),/Socio · Ad honorem/);
    await op('person',7);
    await op('join',7);
    await tab('Finanzas');
    assert.match(await page.locator('#app').textContent(),/Emilio Cabrera/);
    await tab('Instalaciones');
    await tab('Staff');
    await op('staffTab',2);
    await op('level','M17');
    await op('youth','M17');
    await op('staffTab',1);
    await op('task','fw');
    await choice('mode','Delegado');
    await op('rule','fw');
    await shot('responsible');
    await tab('Entrenamiento');
    await op('trainingTab',1);
    await op('day',1);
    await shot('week');
    await op('edit',3);
    await shot('block');
    await choice('b-minutes','35 min');
    await op('done');
    await choice('template','Base 1');
    await op('save');
    await op('day',1);
    assert.match(await page.locator('.camp-list').innerText(),/35 min/);
    await op('execute');
    await page.reload({waitUntil:'domcontentloaded'});
    await action('slot');
    await tab('Entrenamiento');
    await idle();
    assert.match(await page.locator('.camp-list').innerText(),/35 min/);
    for(let i=0;i<4;i++){await action('advance');await idle()}
    await op('trainingTab',2);
    await shot('progress');
    assert.equal(await page.locator('.camp-list details').count(),5);
    await tab('Táctica');
    await action('play');
    await action('replay-end');
    await shot('jump');
    const clock=page.locator('#replay-clock');
    const paused=await clock.textContent();
    await page.waitForTimeout(160);
    assert.equal(await clock.textContent(),paused);
    await action('jump-cancel');
    assert.equal(await page.locator('#final-score').count(),0);
    await action('replay-end');await action('jump-confirm');
    await action('report-back');
    await tab('Calendario');
    await action('simulate-rival');
    await idle();
    await action('close');
    await idle();
    await tab('Staff');
    await op('staffTab',4);
    await shot('weeklyreport');
    assert.match(await page.locator('.camp-detail').textContent(),/2027 · F1/);
    assert.deepEqual(errors,[]);
    console.log('PASS staff, PF, delegation, editing, template, reload, week, match and closure');
  }catch(err){console.error(err);
    for(const p of browser.contexts()[0].pages()){
      await p.screenshot({path:'/tmp/staff-error.png'}).catch(()=>{});
      console.error((await p.locator('body').innerText()).slice(-450));
    }
    throw err;
  }finally{await browser.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
