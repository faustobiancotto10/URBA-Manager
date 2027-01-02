// Optional browser diagnostic. Use the same Playwright setup as perf-browser.cjs.
// The virtual clock exercises playback, not rendering performance.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function run(){
  const {makeServer}=await import('../playable/server.mjs');
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:852,height:393},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('https://urba.org.ar/**',r=>r.abort());
    await page.addInitScript(()=>{
      let serial=1;
      crypto.randomUUID=()=>(serial++).toString(16).padStart(32,'0');
      crypto.getRandomValues=a=>a.map((_,i)=>17*i);
    });
    const click=async selector=>{
      await page.evaluate(s=>{
        const el=document.querySelector(s);
        if(!el||el.disabled)throw Error(s);
        el.click();
      },selector);
      await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false',null,{polling:50,timeout:120000});
    };
    const action=a=>click('[data-action="'+a+'"]');
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.waitForSelector('#universe',{state:'attached'});
    await click('[data-view=new][data-action=entry]');
    assert.equal(await page.locator('.team-grades').count(),14);
    await click('input[value=urba-san-cirano-first]');
    await action('create');
    if(process.argv.includes('--coach')){
      await click('[data-tab="Táctica"]');
      await click('[data-group=lineup][data-index="3"]');
      await page.selectOption('#xv-chapter','5');
      await page.selectOption('#xv-origin','4');
      await action('coach-save');
      assert.ok(await page.locator('[data-action=coach-clear]').count());
    }
    await click('[data-tab=Entrenamiento]');
    await action('train');
    await action('skip-training');
    await click('[data-tab="Táctica"]');
    await page.evaluate(()=>{
      let pending,time=performance.now();
      window.requestAnimationFrame=fn=>{pending=fn;return 1};
      window.cancelAnimationFrame=()=>{pending=null};
      window.board=()=>({
        score:document.querySelector('#replay-score').textContent,
        clock:document.querySelector('#replay-clock').textContent,
        mode:document.querySelector('.replay-layout').dataset.mode,
        phase:document.querySelector('.replay-checkpoint')?.textContent,
        seek:!!document.querySelector('[data-action=rewind],#replay-jump'),
        mutable:!!document.querySelector('[data-action=live-sub],[data-action=confirm-live]')
      });
      window.advance=(limit=800)=>{
        const before=board();
        let slow=false;
        for(let i=0;pending&&i<limit;i++){
          const frame=pending;
          pending=null;
          time=Math.max(time+159,performance.now()+159);
          frame(time);
          const state=board();
          if(before.mode==='review'&&(state.clock!==before.clock||state.score!==before.score))throw Error('Changed live scoreboard');
          if(state.mode==='review'&&(state.mutable||state.seek))throw Error('Interactive review');
          slow||=document.querySelector('#replay-pace')?.textContent==='Cámara lenta';
          if(state.mode!==before.mode||state.phase)break;
        }
        return {...board(),slow};
      };
    });
    await action('play-live');
    await page.evaluate(()=>{
      const speed=document.querySelector('#replay-speed');
      speed.value='8';
      speed.dispatchEvent(new Event('change',{bubbles:true}));
    });
    if(process.argv.includes('--coach')){
      await page.evaluate(()=>advance(8));
      await page.evaluate(()=>{document.querySelector('#xv-during-width').value='4'});
      await action('live-adjust');
      assert.match(await page.locator('.xv-live+small').textContent(),/Última orden · A/);
    }
    let reviews=0,returns=0,half=0;
    for(let i=0;i<60;i++){
      const state=await page.evaluate(()=>advance());
      assert.equal(state.seek,false);
      if(state.phase){
        if(state.phase.includes('Final'))break;
        half++;
        if(process.argv.includes('--coach')){
          await click('[data-action=live-plan][data-plan="1"]');
          assert.ok(await page.locator('.xv-live+small').textContent().then(text=>text.includes('Última orden · B')));
        }
        await action('replay-toggle');
      }else if(state.mode==='review'){
        reviews++;
        if(reviews===1){
          await page.evaluate(()=>advance(13));
          await action('replay-toggle');
          await action('review-back');
        }else{
          const resumed=await page.evaluate(()=>advance(150));
          assert.ok(resumed.slow);
          returns++;
        }
        const after=await page.evaluate(()=>board());
        assert.equal(after.mode,'direct');
        assert.equal(after.score,state.score);
        assert.equal(after.clock,state.clock);
      }
    }
    assert.equal(half,1);
    assert.ok(returns>0);
    const final=await page.evaluate(()=>board());
    assert.match(final.phase,/Final/);
    assert.equal(await page.locator('[data-action=replay-toggle]').count(),0);
    await action('confirm-live');
    const archive=await page.evaluate(()=>board());
    assert.equal(archive.mode,'archive');
    assert.equal(archive.score,final.score);
    assert.equal(archive.seek,true);
    if(process.argv.includes('--coach')){
      assert.equal(await page.locator('.xv-heat').count(),2);
      assert.ok((await page.locator('.xv-analysis').last().textContent()).includes('Banco'));
      await action('xv-clip');
      assert.equal((await page.evaluate(()=>board())).mode,'review');
      await action('review-back');
      assert.equal((await page.evaluate(()=>board())).score,final.score);
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({reviews,returns,final,archive}));
  }finally{
    await browser?.close();
    server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
