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
    page.on('pageerror',e=>{console.error(e);errors.push(String(e))});
    await page.route('https://urba.org.ar/**',r=>r.abort());
    await page.addInitScript(()=>{
      let serial=1+Number(sessionStorage.n??0);sessionStorage.n=serial+100;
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
    {
      await click('[data-tab="Táctica"]');
      await click('[data-group=lineup][data-index="3"]');
      await page.selectOption('#xv-chapter','4');
      await action('line-add');
      await page.selectOption('#xv-call-0-0','2');
      await page.selectOption('#xv-call-0-1','1');
      await page.selectOption('#xv-call-0-6','1');
      await page.selectOption('#xv-call-0-7','2');
      await page.selectOption('#xv-restart','1');
      await page.selectOption('#xv-chapter','5');
      const font=selector=>page.locator(selector).evaluateAll(fields=>Math.min(...fields.map(e=>parseFloat(getComputedStyle(e).fontSize))));
      assert.ok(await font('#xv-chapter')>=16);
      await page.locator('[data-action=board]').tap();
      assert.ok(await font('.back-board [data-k]')>=16);
      const field=page.locator('.bfield svg');
      const baseView=await field.getAttribute('viewBox');
      assert.equal(baseView,'-37 -19 74 40');
      const client=await page.context().newCDPSession(page);
      const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((x,id)=>({x,y:145,id}))});
      await touch('touchStart',[150,300]);
      await touch('touchMove',[151,302]);
      assert.equal(await field.getAttribute('viewBox'),baseView);
      await touch('touchMove',[120,340]);
      await touch('touchEnd',[]);
      assert.notEqual(await field.getAttribute('viewBox'),baseView);
      await page.locator('[data-do=reset]').tap();
      assert.equal(await field.getAttribute('viewBox'),baseView);
      assert.equal(await page.evaluate(()=>visualViewport.scale),1);
      await client.detach();
      const press=id=>page.click('[data-do="'+id+'"]',{timeout:3500});
      await page.screenshot({path:'/tmp/draw.png'});
      await press('tab3');await press('new0');
      await press('tool1');
      const box=await page.locator('.bfield svg').boundingBox();
      await page.mouse.move(box.x+box.width*.61,box.y+box.height*.57);
      await page.mouse.down();await page.mouse.move(box.x+box.width*.68,box.y+box.height*.36,{steps:15});await page.mouse.up();
      await page.setViewportSize({width:393,height:852});
      await page.locator('[data-do=accept]').tap();
      await page.setViewportSize({width:852,height:393});await press('undo');await press('redo');
      await press('mirror');await press('mirror');
      await press('tool3');await press('shirt1');await press('shirt4');
      await press('tab1');await press('mode');
      await page.selectOption('[data-k=condition]','2');await page.selectOption('[data-k=branch]','4');
      await press('fork');await press('tab0');await page.selectOption('[data-k=node]','1');
      await page.fill('[data-k=bend]','2');await page.keyboard.press('Tab');
      await press('tab1');await press('closeFork');
      assert.equal(await page.locator('[data-do=unfork]').count(),1);
      await press('tab2');
      await page.selectOption('[data-k=plan1]','3');
      await page.fill('[data-k=name]','Doble salida');await page.keyboard.press('Tab');
      await press('tab4');await press('trial');
      await page.waitForFunction(()=>!document.querySelector('.back-board').inert);
      console.log('Ensayo',await page.locator('.bhint').textContent());
      await page.screenshot({path:'/tmp/trial.png'});
      assert.ok(await page.locator('[data-k=clip]').count());
      await press('save');
      await page.waitForSelector('.back-board',{state:'detached',timeout:4500});
      console.log('Guardado');
      assert.ok(await page.locator('[data-action=coach-clear]').count());
    }
    await click('[data-tab=Entrenamiento]');
    await page.selectOption('#xv-study','5');
    const split=process.argv.includes('--split');
    if(split)await page.selectOption('#xv-split','1');
    await action('train');
    await action('skip-training');
    await page.reload();
    await page.waitForSelector('.entry-link[data-action=slot]');
    await action('slot');
    await click('[data-tab="Táctica"]');
    await click('[data-group=lineup][data-index="3"]');
    await page.selectOption('#xv-chapter','5');
    await action('board');await page.click('[data-do=tab1]');
    await page.selectOption('[data-k=act]','1');
    assert.equal(await page.locator('[data-do=unfork]').count(),1);
    await page.click('[data-do=tab4]');
    assert.match(await page.locator('.back-board strong').innerText(),/Doble salida/);
    assert.match(await page.locator('.back-board aside').textContent(),split?/45 min juntos/:/60 min juntos/);
    assert.match(await page.locator('.back-board aside').textContent(),/Coordinación por pareja/);
    console.log('Trabajo',await page.locator('.back-board aside').textContent().then(t=>t.slice(0,260)));
    await page.click('[data-do=exit]');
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
    {
      await page.evaluate(()=>advance(8));
      await page.evaluate(()=>{document.querySelector('#xv-during-width').value='4'});
      await action('live-adjust');await action('live-call');
      assert.match(await page.locator('.xv-live+small').textContent(),/Última orden · A/);
    }
    let reviews=0,returns=0,half=0;
    for(let i=0;i<60;i++){
      const state=await page.evaluate(()=>advance());
      assert.equal(state.seek,false);
      if(state.phase){
        if(state.phase.includes('Final'))break;
        half++;
        {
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
    assert.equal(await page.locator('.team-sheet img').count(),2);
    const halves=await page.locator('.split-score b').allTextContents();
    assert.deepEqual([+halves[0]+ +halves[2],+halves[1]+ +halves[3]],final.score.split(':').map(Number));
    await action('confirm-live');
    const archive=await page.evaluate(()=>board());
    assert.equal(archive.mode,'archive');
    assert.equal(archive.score,final.score);
    assert.equal(archive.seek,true);
    {
      assert.equal(await page.locator('.xv-heat').count(),2);
      const detail=await page.locator('.xv-analysis').allTextContents();
      assert.match(detail.join(' '),/Pod 1 · [0-9.]+ m/);
      assert.ok(detail.every(text=>text.includes('Acciones por jugador')&&text.includes('acarreos, ')));
      assert.match(detail.join(' '),/Motivos de corte/);
      assert.ok((await page.locator('.xv-analysis').last().textContent()).includes('Banco'));
      await page.selectOption('[data-filter-drill=period]','1',{force:true});
      assert.equal(await page.locator('.drill-list [data-period="0"]:not([hidden])').count(),0);
      await page.selectOption('[data-filter-drill=period]','',{force:true});
      await action('drill-clip');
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
