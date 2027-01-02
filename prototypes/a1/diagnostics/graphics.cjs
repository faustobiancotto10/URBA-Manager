// Fixed attendance for visual comparisons only. Live games read their own report.
// CHROME_BIN=... node --experimental-strip-types diagnostics/graphics.cjs /tmp/frames [pair-coached|coached]
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
async function run(){
  const {setup}=await import('./balance.mjs');
  const {simulateMatch}=await import('../match/engine.mjs');
  const {makeServer}=await import('../playable/server.mjs');
  const {officiate,trackedMotion,motionAt}=await import('../playable/match-motion.mjs');
  const version=['16b','16c'].includes(process.argv[4])?process.argv[4]:Number(process.argv[4]||15);
  const match=setup(0,version,process.argv[3]||'pair-coached',true);
  const {teams,phaseModel}=match.input;
  const {events,segments}=await simulateMatch(match,{capture:true,continuous:true});
  const frames=events.map(e=>({period:e.period,clockMs:e.clockMs,tick:e.payload.tick,x:e.fieldAfter.x,y:e.fieldAfter.y,fromX:e.fieldBefore.x,
    teamId:e.possessionAfter,priorTeamId:e.possessionBefore,events:[{...e.payload,shot:e.payload,type:e.type,teamId:e.teamId,actorIds:e.actorIds}]}));
  officiate(segments,frames,teams);
  const shots=[];
  function take(name,event,offset=0,view='close'){
    assert.ok(event,name);
    const time=(event.payload.tick+offset)*200;
    const clip=segments.find(c=>c.period===event.period&&time>=(c.startMs??c.samples[0][6])&&time<=(c.startMs??c.samples[0][6])+c.durationMs);
    assert.ok(clip,name);
    const motion=trackedMotion(clip),at=(time-motion.samples[0].playMs)/1000;
    const samples=[];
    for(let k=30;k>=0;k--)if(at>=k/30)samples.push(motionAt(motion,at-k/30));
    shots.push({name,samples,view});
  }
  const first=type=>events.find(e=>e.type===type);
  const line=events.find(e=>e.type==='SET_PIECE_FEED'&&(e.payload.from.y<0||e.payload.from.y>70));
  take('line',line,line.payload.airMs/200-.2);
  take('scrum',first('SCRUM'),3);
  take('ruck',first('RUCK'),1);
  take('pass',first('PASS'),1);
  take('full',first('PASS'),1,'full');
  take('kick',first('KICK'),3,'auto');
  const dive=events.find(e=>e.payload.finish?.includes('DIVE')&&e.type==='SCORE');
  if(dive)take('dive',dive);
  if(version===16||['16b','16c'].includes(version)){
    const tackle=events.find(e=>e.type==='TACKLE'&&e.payload.contact?.shock>.5);
    for(const n of [0,2,5,10])take('contact-'+n,tackle,n);
    const attempt=events.find(e=>e.type==='POSTS_KICK'&&e.payload.kind==='CONVERSION');
    take('huddle',attempt,-9,'full');
    if(['16b','16c'].includes(version)){
      take('bench',attempt,-56,'auto');
      if(version==='16c'){
        const second=events.filter(e=>e.type==='POSTS_KICK'&&e.payload.kind==='CONVERSION')[1];
        if(second)take('stand',second,-57,'auto');
      }
      take('talk',attempt,-36,'auto');
      take('talk-signal',attempt,-32,'auto');
      take('line-up',attempt,-17,'auto');
      take('charge',attempt,-1,'auto');
    }
    take('restart',attempt,65,'full');
    const partial=events.find(e=>e.type==='EVASION'&&e.payload.response==='PARTIAL');
    if(partial)take('partial',partial,2);
  }
  take('conversion',first('POSTS_KICK'),5);
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:852,height:393},deviceScaleFactor:2});
    await page.goto('http://127.0.0.1:'+server.address().port+'/playable/style.css');
    await page.evaluate(async report=>{
      const {pitchMarkup,bindPitch}=await import('/playable/pitch.mjs');
      document.body.innerHTML=pitchMarkup();
      const canvas=document.querySelector('canvas');
      Object.defineProperties(canvas,{clientWidth:{value:852},clientHeight:{value:393}});
      window.capture=({samples,view})=>{
        const draw=bindPitch(document,report,()=>'', 'high');
        for(const s of samples)draw(s,view);
        const start=performance.now();
        for(let i=0;i<2;i++)for(const s of samples)draw(s,view);
        canvas.getContext('2d').getImageData(0,0,1,1);
        const cost=(performance.now()-start)/(2*samples.length);
        const png=canvas.toDataURL();
        draw.dispose();
        return {png,cost,scene:canvas.dataset.scene,state:canvas.dataset.ballState};
      };
    },{frames,teams,phaseModel,crowd:{total:1731,local:1656,visitors:75}});
    const folder=process.argv[2];
    fs.mkdirSync(folder,{recursive:true});
    for(const shot of shots){
      const {png,state,scene,cost}=await page.evaluate(s=>window.capture(s),shot);
      assert.ok(state&&png.length>10000,shot.name);
      fs.writeFileSync(folder+'/'+shot.name+'.png',Buffer.from(png.split(',')[1],'base64'));
      if(shot.name==='bench')assert.equal(scene,'bench');
      if(shot.name==='stand')assert.equal(scene,'stand');
      if(shot.name==='talk')assert.equal(scene,'huddle');
      console.log('ms/frame',cost);
      console.log(shot.name,state);
    }
  }finally{await browser?.close();server.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});
