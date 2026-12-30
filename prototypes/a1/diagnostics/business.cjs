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
    const pane=i=>tap('.accounts .pane-switch [data-index="'+i+'"]');
    async function decide(a){
      await tap('[data-decision="'+a+'"]');
      await idle();
    }
    await tab('Plantel');
    const grade=await page.locator('.grade').first().innerText();
    await tap('.roster .player-link');
    assert.equal(await page.locator('.overall-grade b').innerText(),grade);
    assert.equal(await page.locator('.dossier .attribute meter[max="99"]').count(),14);
    await shot('grl');
    await action('profile-back');
    await tab('Finanzas');
    await shot('gestion');
    await pane(1);
    await shot('sponsors');
    assert.equal(await page.locator('.sponsor-card').count(),3);
    assert.equal(await page.locator('.sponsor-goal').filter({hasText:'Primer trimestre'}).count(),2);
    for(const [width,height] of [[852,393],[369,800],[667,320],[1280,720]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>document.querySelector('#app').clientWidth===w,Math.max(width,height));
      for(const i of [0,1,2,3,4,5]){
        await pane(i);
        const overflow=await page.locator('.accounts .pane-body:visible').evaluate(el=>el.scrollWidth-el.clientWidth);
        assert.ok(overflow<=1,'pane '+i+' overflows '+overflow+'px at '+width);
      }
    }
    await page.setViewportSize({width:852,height:393});
    await pane(1);await decide('SIGN_WINS');
    await shot('deal');
    await pane(2);await decide('FEE_2_2');
    await shot('dues');
    await pane(3);
    await tap('urba-choice:has(#reason-GYM)');
    await page.locator('.choice-options button').filter({hasText:'preparación física'}).tap();
    await decide('REQUEST_GYM');
    await shot('board');
    assert.match(await page.locator('.board-answer').innerText(),/Aprobado/);
    await pane(0);await decide('GYM');await decide('EVENT');
    await pane(4);await shot('projection');
    assert.equal(await page.locator('.budget-table tbody tr').count(),12);
    await pane(5);await shot('ledger');
    assert.match(await page.locator('.book-item').first().innerText(),/Fiesta/);
    await page.reload({waitUntil:'domcontentloaded'});await action('slot');
    await tab('Finanzas');await pane(1);
    assert.match(await page.locator('.accounts .pane-body:visible').innerText(),/Pampa Motor/);
    await tab('Instalaciones');
    assert.match(await page.locator('#app').innerText(),/Equipado/);
    assert.deepEqual(errors,[]);
    console.log('PASS grades, offers, fees, board, investment, forecast, mobile and reload');
  }catch(e){
    for(const page of browser.contexts()[0].pages())await page.screenshot({path:'/tmp/business-error.png'}).catch(()=>{});
    throw e;
  }finally{await browser.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
