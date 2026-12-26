// CHROME_BIN=/usr/bin/chromium node --experimental-strip-types diagnostics/mobile-entry.cjs
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
 const {makeServer}=await import('../playable/server.mjs');
 const server=makeServer();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=process.env.URBA_WEBKIT==='1'?await webkit.launch({executablePath:webkit.executablePath()}):
   await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://**/*',route=>route.abort());
  await page.addInitScript(()=>{
   // Hold the slot list until the initial menu is interactive.
   Object.defineProperty(document,'fullscreenEnabled',{value:false});
   const post=Worker.prototype.postMessage;
   Worker.prototype.postMessage=function(data,...args){
    if(data.method==='slots'&&!window.sent){
     window.sent=true;
     this.addEventListener('message',e=>{
      if(e.data.id===data.id)window.slotsReady=true;
     });
     window.releaseSlots=()=>post.call(this,data,...args);
     return;
    }
    return post.call(this,data,...args);
   };
  });
  const url=process.env.URBA_URL||'http://127.0.0.1:'+server.address().port+'/';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.releaseSlots);
  const fresh=page.locator('[data-view=new][data-action=entry]');
  const first=await fresh.elementHandle();
  await page.evaluate(()=>window.releaseSlots());
  await page.waitForFunction(()=>window.slotsReady);
  assert.ok(await first.evaluate(b=>b.isConnected));
  await fresh.tap();
  await page.locator('input[value=urba-san-cirano-first]').tap();
  await page.locator('[data-action=create]').tap();
  await page.locator('.sidebar [data-tab=Staff]').tap();
  await page.locator('[data-op=staffTab][data-value="1"]').tap();
  for(const [width,height] of [[393,852],[852,393],[320,667],[393,852]]){
   await page.setViewportSize({width,height});
   await page.waitForFunction(()=>Math.abs(document.querySelector('#game-frame').getBoundingClientRect().height-innerHeight)<1);
   const list=page.locator('.personnel .camp-list');
   const y=await list.evaluate(el=>el.scrollTop=el.scrollHeight-el.clientHeight);
   const row=list.locator('[data-op=task][data-value=search]');
   await row.tap();
   assert.equal(await row.getAttribute('aria-pressed'),'true');
   const after=await list.evaluate(el=>el.scrollTop);
   console.log({width,height,y,after});
   if(process.env.URBA_SHOTS)await page.screenshot({path:process.env.URBA_SHOTS+'/tasks-'+width+'.png'});
   await list.locator('[data-op=task][data-value=budget]').tap();
   assert.ok(Math.abs(y-await list.evaluate(el=>el.scrollTop))<=1);
   await page.locator('[data-op=staffTab][data-value="0"]').tap();
   await page.locator('[data-op=staffTab][data-value="1"]').tap();
   assert.ok(Math.abs(y-await list.evaluate(el=>el.scrollTop))<=1);
   assert.ok(y>0&&Math.abs(y-after)<=1);
  }
  // Restore an existing save through a late worker reply.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.releaseSlots);
  await page.evaluate(()=>window.releaseSlots());
  await page.locator('.main-choices [data-action=slot]').tap();
  await page.locator('.sidebar [data-tab=Staff]').tap();
  assert.ok(await page.locator('.personnel').isVisible());
  assert.deepEqual(errors,[]);
 }finally{server.close();await browser?.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
