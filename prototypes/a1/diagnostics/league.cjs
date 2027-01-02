// Optional Chromium smoke test. Same local environment as mobile-choices.cjs.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function test(){
  const {makeServer}=await import('../playable/server.mjs');
  const {effects}=await import('../playable/ambience.mjs');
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
    const audio=[];
    page.on('response',r=>{if(r.url().endsWith('.mp3'))audio.push([r.status(),r.url().split('/').pop()])});
    await page.addInitScript(()=>{
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration>27){
          window.bandStarted=true;
          window.trackNodes=this;
        }
        if(!this.loop&&this.buffer?.duration>4&&this.buffer.duration<5)window.cheered=true;
        return start.apply(this,args);
      };
      window.decoded=[];
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=async function(...args){
        const b=await decode.apply(this,args);
        window.decoded.push(b);
        return b;
      };
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await tap('[data-view=new][data-action=entry]');
    await tap('input[value=urba-san-cirano-first]');
    await action('create');
    await page.waitForSelector('.dt-badge');
    await tab('Competencias');
    const league=page.locator('.league-panel');
    await league.waitFor();
    for(const [zone,n] of [['qualified',4],['relegation',2]])
      assert.equal(await league.locator('[data-zone='+zone+']').count(),n);
    await shot('table');
    await league.locator('.tablewrap').evaluate(e=>e.scrollTop=e.scrollHeight);
    await shot('drop');
    await tap('[data-group=competition][data-index="3"]');
    await page.waitForSelector('.cup-grid');
    await shot('semis');
    await page.waitForFunction(n=>window.decoded.length>=n,effects.length+2,{timeout:35000});
    for(const id of effects)assert.ok(audio.some(([status,file])=>status===200&&file==='tribuna-'+id+'.mp3'),id);
    const levels=await page.evaluate(()=>decoded.map(clip=>{
      const data=clip.getChannelData(0).slice(0,2*clip.sampleRate);
      return Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length);
    }));
    assert(levels.every(n=>n>.005));
    console.log(audio,levels);
    if(process.env.CHECK_MATCH){
      const idle=()=>page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
      page.on('dialog',d=>d.accept());
      for(let i=0;i<8&&!await page.locator('[data-action=play]').count();i++){
        await action('advance');await idle();
      }
      await action('play-live');
      await page.waitForSelector('#replay-score',{timeout:60000});
      await page.waitForFunction(()=>window.bandStarted);
      assert.equal(await page.evaluate(()=>window.trackNodes.context.state),'running');
      await page.waitForFunction(()=>/^\d+ · \S/.test(document.querySelector('#phase-title')?.textContent));
      if(await page.locator('[data-action=replay-toggle]').innerText()==='Pausar')await action('replay-toggle');
      const orders='[data-action=match-panel][data-panel=shouts]';
      await tap(orders);
      await shot('calls');
      await tap('[data-call="0"]');
      await idle();
      console.log(await page.locator('#feedback').textContent(),await page.locator('#order-clock').textContent());
      assert.match(await page.locator('#order-clock').textContent(),/ciego/i);
      await shot('order');
      await tap(orders);
      if(process.env.CHECK_STAND){
        await page.selectOption('#replay-speed','8',{force:true});
        await action('replay-toggle');
        await page.waitForFunction(()=>window.cheered&&document.querySelector('[data-scene=stand]')&&!document.querySelector('#replay-try').hidden,null,{timeout:120000});
        await shot('tryfans');
        const id=await page.locator('.match-canvas').getAttribute('data-supporters');
        assert.ok(id);
        assert.ok(await page.evaluate(()=>window.cheered));
        console.log('Festejo',id);
      }
      await action('replay-half');
      await action('jump-confirm');
      await page.waitForFunction(()=>document.querySelectorAll('.round-board [data-half]').length===6);
      console.log(await page.locator('.round-board h3').innerText());
      await shot('round');
      await tap(orders);
      await tap('[data-call="6"]');await idle();
      assert.match(await page.locator('#order-clock').textContent(),/al 10/i);
      await tap(orders);
      await action('replay-end');await action('jump-confirm');
      await action('confirm-live');
      await page.waitForSelector('[data-action=confirm-live]',{state:'detached',timeout:60000});
      await page.waitForSelector('#final-score');
      console.log('Acta',await page.locator('#final-score').innerText());
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});
