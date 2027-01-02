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
    const pane=i=>tap('[data-group=clubFile][data-index="'+i+'"]');
    const body='.club-tabs .pane-body:not([hidden])';
    const rows='.competitions [data-team-row]';
    await tab('Competencias');
    const teams=await page.locator(rows).evaluateAll(list=>list.map(r=>r.dataset.teamRow));
    assert.equal(teams.length,14);
    for(const id of teams){
      await tap('[data-team-row="'+id+'"] td:last-child');
      assert.equal(await page.locator('.club-file').getAttribute('data-club-file'),id);
      assert.equal(await page.locator(body+' tbody tr').count(),23);
      assert.match(await page.locator('.club-identity').innerText(),/San Cirano/);
      await pane(1);
      assert.match(await page.locator(body).innerText(),/Reputación/);
      await pane(2);
      assert.match(await page.locator(body).innerText(),/2026/);
      await pane(3);
      assert.match(await page.locator(body+' a').getAttribute('href'),/^https:\/\/(www\.)?uar\.com\.ar\//);
      await pane(4);
      assert.equal(await page.locator(body+' tbody tr').count(),26);
      assert.equal(await page.locator(body+' tr.own-row').count(),1);
      await action('club-return');
    }
    const top=selector=>page.locator(selector).evaluate(el=>el.scrollTop);
    const table='.competitions .pane-body:not([hidden]) .tablewrap';
    await page.locator(table).evaluate(el=>el.scrollTop=el.scrollHeight);
    const before=await top(table);
    assert.ok(before>0);
    await tap(rows+':last-child .club-link');
    const list=body+' .tablewrap';
    await page.locator(list).evaluate(el=>el.scrollTop=el.scrollHeight);
    const playerTop=await top(list);
    await tap(list+' tr:last-child .player-link');
    await action('profile-back');
    assert.equal(await top(list),playerTop);
    await action('club-return');
    assert.equal(await top(table),before);
    await tab('Juveniles');
    await tap('[data-youth-team=urba-san-cirano-first] .club-link');
    assert.match(await page.locator('.file-count').innerText(),/2\.500/);
    for(const [width,height] of [[852,393],[369,800],[667,320],[1366,768]]){
      await page.setViewportSize({width,height});
      await pane(0);
      await shot('clubs-'+width);
      await pane(4);
      await shot('calendar-'+width);
      await pane(3);
      await shot('idols-'+width);
    }
    await action('club-return');
    assert.equal(await page.locator('[data-youth-team]').count(),14);
    assert.deepEqual(errors,[]);
    console.log('PASS club files, player profiles, scroll, youth and viewport changes');
  }catch(e){
    for(const page of browser.contexts()[0].pages())await page.screenshot({path:'/tmp/club-error.png'}).catch(()=>{});
    throw e;
  }finally{await browser.close();server.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
