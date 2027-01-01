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
    const audio=[];
    page.on('response',r=>{if(r.url().endsWith('.mp3'))audio.push([r.status(),r.url().split('/').pop()])});
    await page.addInitScript(()=>{
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer?.duration>59){
          window.bandStarted=true;
          window.trackNodes=this;
        }
        return start.apply(this,args);
      };
      const buffer=AudioContext.prototype.createBuffer;
      AudioContext.prototype.createBuffer=function(...args){
        const b=buffer.apply(this,args);
        if(b.duration>59)window.loop=b;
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
    await page.waitForFunction(()=>window.loop?.duration>59,null,{timeout:20000});
    assert.equal(audio.filter(([status])=>status===200).length,2);
    const levels=await page.evaluate(()=>[5,42].map(t=>{
      const data=loop.getChannelData(0).slice(t*loop.sampleRate,(t+1)*loop.sampleRate);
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
      await action('play');
      await page.waitForSelector('#replay-score',{timeout:60000});
      await page.waitForFunction(()=>window.bandStarted);
      assert.equal(await page.evaluate(()=>window.trackNodes.context.state),'running');
      await action('replay-half');
      await action('jump-confirm');
      await page.waitForFunction(()=>document.querySelectorAll('.round-board [data-half]').length===6);
      console.log(await page.locator('.round-board h3').innerText());
      await shot('round');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});
