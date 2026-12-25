// Run only with the synthetic staff-test envelope. Fresh disposable browser, no personal saves.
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
    const sample=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
    assert.equal(sample.universeId,'staff-test');
    page.on('dialog',d=>d.accept());
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('[data-view=new]');
    async function slot(body){
      return page.evaluate(data=>new Promise((resolve,reject)=>{
        const req=indexedDB.open('urba-playable-v1',1);
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const db=req.result,tx=db.transaction('universes',data?'readwrite':'readonly');
          const store=tx.objectStore('universes');
          const result=data?store.add(data,data.universeId):store.get('staff-test');
          tx.onabort=()=>reject(tx.error);
          tx.oncomplete=()=>{db.close();resolve(result.result)};
        };
      }),body);
    }
    await slot(sample);
    async function resume(){
      await page.reload({waitUntil:'domcontentloaded'});
      await action('slot');
      await page.waitForSelector('.sidebar, #feedback[data-tone=error]');
      assert.equal(await page.locator('.sidebar').count(),1,await page.locator('#feedback').textContent());
      await tab('Staff');
      await tap('[data-op=staffTab][data-value="3"]');
    }
    await resume();
    assert.equal((await slot()).checksum,sample.checksum);
    await tap('[data-op=person][data-value="16"]');
    await tap('[data-op=join][data-value="16"]');
    await page.waitForSelector('[data-op=search][data-value=pf]');
    await resume();
    const saved=await slot();
    assert.equal(saved.revision,sample.revision+1);
    assert.equal(saved.state.cycle.staff.roles.pf,16);
    assert.deepEqual(saved.log,sample.log);
    assert.deepEqual(saved.state.cycle.confirmed,sample.state.cycle.confirmed);
    assert.deepEqual(saved.state.cycle.players,sample.state.cycle.players);
    assert.deepEqual(saved.receipts.slice(0,sample.receipts.length),sample.receipts);
    assert.deepEqual(saved.state.cycle.finances.ledger,sample.state.cycle.finances.ledger);
    assert.deepEqual(errors,[]);
    console.log('PASS resume, volunteer, reload, original events, players, receipts and finances',saved.log.length);
  }finally{await browser.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
