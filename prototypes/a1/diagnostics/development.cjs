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
    await tap('.dt-editor summary');
    await page.fill('[data-dt=first]','Ariel');
    await page.fill('[data-dt=last]','Luna');
    await page.selectOption('[data-dt=hair]',{value:'3'},{force:true});
    await page.locator('.dt-grid').evaluate(e=>e.scrollIntoView({block:'center'}));
    await shot('living-dt');
    await action('create');
    await page.waitForFunction(()=>document.querySelector('.dt-badge')?.textContent.includes('Ariel Luna'));
    await tab('Vestuario');
    await page.waitForSelector('.mood-total');
    await shot('spirit');
    assert.equal(await page.locator('.leader-row').count()>=2,true);
    await tab('Plantel');
    await page.waitForSelector('.roster .projection');
    await shot('pot');
    const path=await page.locator('.roster tr:has(.projection) .player-link').first();
    await path.tap();
    await page.waitForSelector('.pathway');
    await shot('pathway');
    await tab('Juveniles');
    await tap('[data-group="youth"][data-index="1"]');
    await page.waitForSelector('.academy-board .projection');
    await shot('pot-youth');
    const ratings=await page.locator('.academy-board .projection').allTextContents();
    assert.ok(ratings.length&&ratings.every(x=>Number(x)>=1&&Number(x)<=99));
    assert.deepEqual(errors,[]);
    console.log('Trayectorias en móvil',ratings);
  }finally{await browser.close();server.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});
