// Optional Playwright regression. Use CHROME_BIN and the setup for board.cjs.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function test(){
  const {makeServer}=await import('../playable/server.mjs');
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://urba.org.ar/**',r=>r.abort());
    const tap=s=>page.locator(s).first().tap({timeout:8000});
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await tap('[data-view=new][data-action=entry]');
    await tap('input[value=urba-san-cirano-first]');
    await tap('[data-action=create]');
    await tap('[data-tab="Táctica"]');
    const slot='[data-slot="2"]';
    const player=()=>page.locator(slot).inputValue();
    const before=await player();
    const trigger='urba-choice:has('+slot+')';
    await tap(trigger);
    const list=page.locator('.choice-options');
    assert.deepEqual(await list.locator('button').allTextContents(),await page.locator(slot+' option').allTextContents());
    assert.match(await list.innerText(),/Aznar/);
    assert.match(await list.innerText(),/Leandro Paz/);
    assert.match(await page.locator('#choice-heading').innerText(),/Pilar derecho/);
    assert.equal(await page.evaluate(()=>document.activeElement.tagName),'BUTTON');
    assert.equal(await page.evaluate(()=>document.querySelector('.choice-sheet').closest('#game-frame')!==null),true);
    await page.screenshot({path:'/tmp/choices-portrait.png'});
    for(const [width,height] of [[852,393],[667,375],[375,667],[393,852]]){
      await page.setViewportSize({width,height});
      const rect=await page.locator('.choice-sheet').boundingBox();
      assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1);
      assert.equal(await page.evaluate(()=>visualViewport.scale),1);
      if(width===852)await page.screenshot({path:'/tmp/choices-landscape.png'});
    }
    await tap('.choice-head button');
    assert.equal(await player(),before);
    await tap('[data-action=position][data-position="3"]');
    assert.match(await page.locator('.starter-card').innerText(),/Aznar/);
    await tap(trigger);
    await tap('.choice-options button:has-text("Leandro Paz")');
    assert.match(await page.locator('.starter-card').innerText(),/Leandro Paz/);
    assert.notEqual(await player(),before);
    await tap(trigger);
    assert.match(await list.locator('[aria-pressed=true]').innerText(),/Leandro Paz/);
    await page.keyboard.press('Escape');
    assert.equal(await list.count(),0);
    await tap('[data-group=lineup][data-index="3"]');
    await tap('urba-choice:has(#xv-chapter)');
    await tap('.choice-options button:has-text("Pizarra")');
    await tap('[data-action=board]');
    await tap('urba-choice:has([data-k=job])');
    await tap('.choice-options button:has-text("Señuelo")');
    assert.equal(await page.locator('[data-k=job]').inputValue(),'1');
    assert.deepEqual(errors,[]);
    console.log('PASS horizontal selection, rotate, cancel, change XV, reopen, tactics and board');
  }finally{
    await browser.close();
    server.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
