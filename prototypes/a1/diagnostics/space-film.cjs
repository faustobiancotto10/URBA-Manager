// CHROME_BIN=... node --experimental-strip-types diagnostics/space-film.cjs output.html
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
async function film(){
 const {scenario}=await import('./phase-audit.mjs');
 const {simulateMatch}=await import('../match/engine.mjs');
 const {makeServer}=await import('../playable/server.mjs');
 const {officiate,trackedMotion,motionAt}=await import('../playable/match-motion.mjs');
 const match=scenario(0,'wide',13);
 const phaseModel=match.input.phaseModel=match.pins.phaseModel='rugby-spatial-v14';
 match.seed='2c0'.padStart(32,'0');
 const teams=match.input.teams;
 const {events,segments}=await simulateMatch(match,{capture:true,continuous:true});
 const frames=events.map(e=>({period:e.period,clockMs:e.clockMs,tick:e.payload.tick,x:e.fieldAfter.x,y:e.fieldAfter.y,fromX:e.fieldBefore.x,
   teamId:e.possessionAfter,priorTeamId:e.possessionBefore,events:[{...e.payload,type:e.type,teamId:e.teamId,actorIds:e.actorIds}]}));
 officiate(segments,frames,teams);
 const shots=[];
 const line=events.find(e=>e.type==='SET_PIECE_FEED'&&(e.payload.from.y<0||e.payload.from.y>70));
 const dive=events.find(e=>e.type==='SCORE'&&e.payload.finish?.includes('DIVE'));
 function take(event,offset,label){
   if(!event)return;
   const time=event.payload.tick+offset;
   const clip=segments.find(c=>c.period===event.period&&time*200>=(c.startMs??c.samples[0][6])&&time*200<=(c.startMs??c.samples[0][6])+c.durationMs);
   const motion=trackedMotion(clip),at=time/5-motion.samples[0].playMs/1000;
   const samples=[];
   for(let k=24;k>=0;k--)if(at>=k/30)samples.push(motionAt(motion,at-k/30));
   const s=samples.at(-1);
   console.log(label,event.period,time,s.motion,s.ball);
   shots.push({label:label+' · '+event.period+'T · '+time,samples});
 }
 assert(line&&dive);
 take(line,-1,'Preparación');
 take(line,line.payload.airMs/400,'Lanzamiento');
 take(line,line.payload.airMs/200-.15,'Disputa');
 take(events.find(e=>e.type==='KICK_TOUCH'&&e.payload.contact),0,'Touch');
 take(events.find(e=>e.type==='MAUL'),3,'Maul');
 // Find the first visible low point and rise while the angular state is live.
 let bounce,overlaps=0,pairs=0;
 for(const c of segments)for(const [i,row] of c.samples.entries()){
   const j=(c.startMs??c.samples[0][6])/200+i;
   if(!bounce&&i>0&&c.motion?.[i]?.rotation&&c.motion?.[i+1]?.rotation&&
     row[3]<.32&&c.samples[i-1][3]>row[3]&&c.samples[i+1][3]>row[3]&&row[2]>5&&row[2]<65)
     bounce={period:c.period,payload:{tick:j}};
   if(i%5||!['PASS','CARRY'].includes(events[row[0]].type))continue;
   for(let a=7;a<97;a+=3)for(let b=a+3;b<97;b+=3){
     if((row[a+2]|row[b+2])&0x23fd)continue;
     pairs++;
     if(Math.hypot(row[a]-row[b],row[a+1]-row[b+1])<.3)overlaps++;
   }
 }
 console.log({pairs,overlaps});
 assert(bounce);
 take(bounce,-1,'Caída');take(bounce,0,'Pique');take(bounce,1,'Rebote');
 take(events.find(e=>e.payload.reason==='TOUCH_DOWN'),0,'Anulada');
 take(dive,-1,'Palomita');
 take(dive,0,'Apoyo');
 take(dive,.95,'Inercia');
 const server=makeServer();
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try{
   const page=await browser.newPage({viewport:{width:852,height:393}});
   await page.goto('http://127.0.0.1:'+server.address().port+'/playable/style.css');
   const images=await page.evaluate(async({frames,teams,phaseModel,shots})=>{
     const {pitchMarkup,bindPitch}=await import('/playable/pitch.mjs');
     document.body.innerHTML=pitchMarkup();
     const canvas=document.querySelector('canvas');
     canvas.style='width:852px;height:393px';
     return shots.map(({samples,label})=>{
       const draw=bindPitch(document,{frames,teams,phaseModel},id=>id.split('-').pop(),'high');
       for(const s of samples)draw(s,'close');
       draw.dispose();
       const img=document.createElement('canvas');img.width=688;img.height=317;
       img.getContext('2d').drawImage(canvas,0,0,img.width,img.height);
       return {label,img:img.toDataURL('image/jpeg',.83)};
     });
   },{frames,teams,phaseModel,shots});
   const html='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>XV14 | Cancha</title><style>body{font:16px system-ui;background:#08162a;color:white;margin:2vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:1rem}figure{margin:0;background:#162839}img{display:block;width:100%}figcaption{padding:.55rem;color:#bcf569}</style><h1>XV14 · La Plata y Atlético del Rosario</h1><p>Primer escenario abierto · semilla 704 · capturas del visor a 852 × 393. Cada rótulo indica tiempo y paso de simulación (200 ms).</p><main>'+images.map(({label,img})=>'<figure><img alt="'+label+'" src="'+img+'"><figcaption>'+label+'</figcaption></figure>').join('')+'</main></html>';
   fs.writeFileSync(process.argv[2]||'/tmp/film.html',html);
   await page.setViewportSize({width:1430,height:1160});
   await page.goto('about:blank');await page.setContent(html);
   await page.screenshot({path:'/tmp/film.jpg',fullPage:true});
 }finally{await browser.close();server.close()}
}
film().catch(e=>{console.error(e);process.exitCode=1});
