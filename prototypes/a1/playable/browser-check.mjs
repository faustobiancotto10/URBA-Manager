import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {makeServer} from './server.mjs';
import {clubMedia} from './club-media.mjs';
import {realClubs} from '../competition/top14-data.mjs';
const exe=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(existsSync);
if(!exe)throw Error('CHROMIUM_UNAVAILABLE');
const server=makeServer({appTransform(source){
 const needle='outcome=await game.execute(command)';
 assert.ok(source.includes(needle),'test fault boundary moved');
 return source.replace(needle,needle+";if(window.__loseNextResponse){window.__loseNextResponse=false;throw Error('UI_POSTCOMMIT_RESPONSE_LOST')}");
}});server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'urba-playable-'));
let proc,endpoint,clients=[],count=0;
const errors=[],external=[];
const approvedImages=new Set(Object.values(clubMedia).map(media=>new URL(media.crest).href));
async function cdp(url){
 const ws=new WebSocket(url);await once(ws,'open');let n=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);
 if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);
 if(m.method==='Network.requestWillBeSent'&&!m.params.request.url.startsWith(origin)&&!m.params.request.url.startsWith('data:')&&!approvedImages.has(m.params.request.url))external.push(m.params.request.url);
 const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)});
 ws.addEventListener('close',()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('CDP_CLOSED'))}pending.clear()});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++n,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method))},90000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))});
 return {call,close:()=>ws.close()};
}
async function start(){
 proc=spawn(exe,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
 let stderr='';proc.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-6000)});
 let port;for(let i=0;i<400;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{if(proc.exitCode!==null)throw Error('CHROMIUM_EXITED '+proc.exitCode+' '+stderr);await delay(100)}}
 assert.ok(port,'Chromium did not publish DevToolsActivePort: '+stderr);endpoint='http://127.0.0.1:'+port;console.log('Browser',await(await fetch(endpoint+'/json/version')).json().then(x=>x.Browser));
}
async function tab(){
 const t=await(await fetch(endpoint+'/json/new?'+encodeURIComponent('about:blank'),{method:'PUT'})).json();const c=await cdp(t.webSocketDebuggerUrl);clients.push(c);
 await c.call('Runtime.enable');await c.call('Network.enable');await c.call('Page.enable');
 await c.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
 // Only fullscreen requires user activation. Giving it to fault injection
 // would open Chrome's native beforeunload prompt on a pending transaction.
 const evaluate=async(expression,userGesture=false)=>{const r=await c.call('Runtime.evaluate',{expression,userGesture,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const wait=async(expr)=>{
  for(let i=0;i<1800;i++){
   try{if(await evaluate(expr))return}
   catch(error){if(!/Inspected target navigated or closed|Cannot find context with specified id|Execution context was destroyed/.test(error.message))throw error}
   await delay(50);
  }
  throw Error('wait '+expr);
 };
 await c.call('Page.navigate',{url:origin+'/'});await wait("!!document.querySelector('#universe')");
 const click=async(selector)=>{const q=JSON.stringify(selector);await evaluate("(()=>{const b=document.querySelector("+q+");if(!b||b.disabled)throw Error('unavailable '+ "+q+");b.click();return true})()",selector==='[data-action="cinema"]')};
 const fill=async(selector,value)=>evaluate("(()=>{const x=document.querySelector("+JSON.stringify(selector)+");x.value="+JSON.stringify(value)+";x.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 const idle=()=>wait("document.querySelector('#app')?.getAttribute('aria-busy')==='false'");
 const action=async(a)=>{const start=performance.now();await click('[data-action="'+a+'"]');await idle();console.log('UI_ACTION',a,Math.round(performance.now()-start),'ms',await evaluate("document.querySelector('#feedback').textContent"))};
 const go=async(t)=>click('[data-tab="'+t+'"]');
 return {c,evaluate,wait,click,fill,idle,action,go};
}
async function check(label,fn){await fn();console.log('PLAYABLE PASS '+(++count)+': '+label)}
const text=(t,selector)=>t.evaluate('document.querySelector('+JSON.stringify(selector)+')?.textContent');
const ids=new Map();
async function resume(t){
 await t.wait("!!document.querySelector('[data-current]')");
 await t.click('[data-current]');await t.idle();
}
async function load(t,id,create=false){
 if(create){
  await t.action('create');
  const key=await t.evaluate("localStorage.getItem('urba-playable-last')");
  assert.match(key,/^[a-f0-9]{32}$/);assert.ok(![...ids.values()].includes(key));
  ids.set(id,key);return;
 }
 await t.evaluate("localStorage.setItem('urba-playable-last',"+JSON.stringify(ids.get(id)??id)+")");
 await t.evaluate("document.body.replaceChildren()");await t.c.call('Page.reload');await resume(t);
}
try {
 await start();
 const a=await tab();
 assert.match(await text(a,'#app'),/URBA Manager · XV16/);
 const openLegacyCareer=async(t,id,club='fictional-club-01-first')=>{
  const options={edition:{universeId:id,clubCount:4},seed:'00112233445566778899aabbccddeeff',constraints:[],managedTeamId:club};
  await t.evaluate(`(async()=>{
    const {openCareer}=await import('/career/career.mjs');
    const store=await openCareer('urba-playable-v1');
    try{await store.create(${JSON.stringify(options)});}finally{store.close();}
  })()`);
  await load(t,id);
 };
 const plan=async(t,rest=false)=>{
  await t.go('Entrenamiento');
  await t.action(rest?'skip-training':'train');
  assert.match(await text(t,'#feedback'),/Guardado confirmado/);
 };
 const playDate=async(t,round,exerciseReplay=false)=>{
  await t.go('Calendario');await t.action('selection');
  assert.equal(await t.evaluate("document.querySelectorAll('#lineup select').length"),15);
  if(exerciseReplay){
   const before=await t.evaluate("document.querySelectorAll('#lineup select')[0].value");
   const alternate=await t.evaluate("[...document.querySelectorAll('#lineup select')[0].options].map(o=>o.value).find(v=>v!=="+JSON.stringify(before)+")");
   await t.fill('[data-slot="0"]',alternate);
   await t.click('[data-action=bench][data-step="1"]');
   await t.fill('#tactic-preset','territory');
   await t.c.call('Page.reload');await t.wait("!!document.querySelector('#universe')");
   await resume(t);await t.go('Calendario');await t.action('selection');
   assert.equal(await t.evaluate("document.querySelectorAll('#lineup select')[0].value"),alternate);
   assert.equal(await t.evaluate("document.querySelector('#tactic-preset').value"),'territory');
  }
  await t.action('play');
  await t.wait("!!document.querySelector('#replay-score')");
  await t.action('replay-end');await t.action('jump-confirm');
  assert.match(await text(t,'#final-score'),/^Final \d+ : \d+$/);
  await t.go('Calendario');await t.action('simulate-rival');
  assert.ok(await t.evaluate("[...document.querySelectorAll('[data-result]')].every(x=>/^\\d+ – \\d+$/.test(x.textContent))"));
  await t.action('close');
  assert.match(await text(t,'#app'),round===6?/Temporada finalizada/:new RegExp('Fecha '+(round+1)));
 };
 await check('saved classic career still loads and exposes a fictional adult profile',async()=>{
  assert.equal(await a.evaluate("document.querySelectorAll('input#universe').length"),0);
  assert.equal(await a.evaluate("document.querySelectorAll('[data-action=slot]').length"),0);
  await openLegacyCareer(a,'demo','fictional-club-02-first');
  assert.match(await text(a,'.club-identity'),/Club ficticio 02/);
  assert.equal(await a.evaluate("!!document.querySelector('#managed')"),false);
  await a.go('Plantel');
  assert.equal(await a.evaluate("document.querySelectorAll('tbody tr').length"),23);
  await a.fill('#position','1');assert.equal(await a.evaluate("document.querySelectorAll('tbody tr').length"),2);
  await a.action('profile');assert.match(await text(a,'#app'),/JUGADOR FICTICIO/);
  assert.doesNotMatch(await text(a,'#app'),/potential|journal|catalogHash|exposureMs/i);
  await a.action('profile-back');
 });
 await check('restored landscape menu follows the visible height without clipping the fourth action',async()=>{
  const t=await tab();
  await t.c.call('Page.bringToFront');
  await t.c.call('Emulation.setDeviceMetricsOverride',{width:852,height:393,deviceScaleFactor:2,mobile:true});
  await t.wait("innerWidth===852 && document.querySelectorAll('.entry-link').length===4");
  // Model the shortened viewport and safe area, not iOS itself.
  await t.evaluate(`(()=>{
    const s=document.querySelector('#game-frame').style;
    s.setProperty('--bottom','21px');
    s.setProperty('--left','59px');
    s.setProperty('--right','59px');
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    Object.defineProperty(visualViewport,'height',{value:334,configurable:true});
    return true;
  })()`);
  for(const height of [334,280,393]){
   if(height!==334)await t.evaluate(`(()=>{
     delete visualViewport.height;
     if(${height}!==393)Object.defineProperty(visualViewport,'height',{value:${height},configurable:true});
     visualViewport.dispatchEvent(new Event('resize'));
     return true;
   })()`);
   await t.wait("document.querySelector('#app').clientHeight==="+height);
   assert.ok(await t.evaluate(`[...document.querySelectorAll('.entry-link')].every(b=>{
     const r=b.getBoundingClientRect();
     return r.top>=0&&r.bottom<=visualViewport.height-21&&r.left>=59&&r.right<=innerWidth-59&&r.height>=40;
   })`));
  }
  await t.click('.entry-link[data-view=settings]');
  assert.ok(await t.evaluate("document.querySelector('#graphics-quality').offsetHeight>0"));
 });
 const b=await tab();await load(b,'demo');
 await check('one training form, automatic rivals and stale revision in second tab',async()=>{
  await a.go('Entrenamiento');await b.go('Entrenamiento');
  assert.equal(await a.evaluate("document.querySelectorAll('#training-focus').length"),1);
  assert.match(await text(a,'#training-attendance'),/Estudio/);
  assert.doesNotMatch(await text(a,'#training-attendance'),/Club ficticio/);
  await a.fill('#minutes','0');await a.action('train');assert.match(await text(a,'#feedback'),/Ingresá/);
  await a.fill('#minutes','60');await plan(a);await b.action('train');assert.match(await text(b,'#feedback'),/otra pestaña/);
  await plan(a,true);
 });
 await check('manual XV, saved tactic, two results, replay and standings',async()=>{
  await playDate(a,1,true);await a.go('Competencias');
  const rows=await a.evaluate("[...document.querySelectorAll('[data-team-row]')].map(r=>[...r.cells].map(c=>c.textContent))");
  assert.equal(rows.length,4);assert.ok(rows.every(r=>r[2]==='1'));
  assert.equal(rows.reduce((s,r)=>s+Number(r.at(-1)),0),8);
  await a.go('Centro de datos');assert.equal(await a.evaluate("document.querySelectorAll('[data-action=report]').length"),2);
 });
 await check('scouting filters rivals and persists the shortlist',async()=>{
  await a.go('Captación');
  await a.fill('#scout-team','fictional-club-01-first');await a.fill('#scout-position','1');
  assert.equal(await a.evaluate("document.querySelectorAll('tbody tr').length"),2);
  await a.action('shortlist');
  await a.c.call('Page.reload');await a.wait("!!document.querySelector('#universe')");await resume(a);
  await a.go('Captación');await a.click('#scout-shortlist');
  assert.equal(await a.evaluate("document.querySelectorAll('tbody tr').length"),1);
  assert.equal(await a.evaluate("document.querySelector('[data-action=shortlist]').getAttribute('aria-pressed')"),'true');
 });
 await check('official schedule filters a date or a full club calendar',async()=>{
  await a.go('Competencias');await a.fill('#official-round','26');
  assert.equal(await a.evaluate("document.querySelectorAll('[aria-label^=Fixture] tbody tr').length"),7);
  await a.fill('#official-club','10');
  assert.equal(await a.evaluate("document.querySelectorAll('[aria-label^=Fixture] tbody tr').length"),26);
  assert.ok(await a.evaluate("[...document.querySelectorAll('[aria-label^=Fixture] tbody tr')].every(row=>row.textContent.includes('San Cirano'))"));
  assert.equal(await a.evaluate("document.querySelectorAll('[data-team-row]').length"),4);
 });
 await check('mobile width and keyboard navigation',async()=>{
  // The stale-save scenario left tab b in front. Background Chrome tabs can
  // defer resize and media query events until their next rendering update.
  await a.c.call('Page.bringToFront');
  await a.wait("document.visibilityState==='visible'");
  await a.c.call('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:1,mobile:true});
  await a.wait("!document.querySelector('#app').inert&&document.querySelector('#app').clientWidth===800");
  assert.equal(await a.evaluate('!!document.querySelector("#rotate-screen")'),false);
  await a.c.call('Emulation.setDeviceMetricsOverride',{width:800,height:360,deviceScaleFactor:1,mobile:true});
  await a.wait("!document.querySelector('#app').inert && innerWidth===800");
  await a.click('[data-action=menu]');await a.go('Plantel');
  assert.ok(await a.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await a.c.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await a.c.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.ok(await a.evaluate("document.activeElement!==document.body"));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await a.c.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
 });
 await check('native write abort and exact retry without duplicate command',async()=>{
  // Exercise the no-Worker fallback in this tab so fault injection reaches
  // the native put. The other tabs continue to use the worker.
  await b.c.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.Worker=undefined'});
  await b.action('leave');await openLegacyCareer(b,'recovery');await b.go('Entrenamiento');
  await b.evaluate(`(()=>{const put=IDBObjectStore.prototype.put;window.attemptIds=[];let first=true;IDBObjectStore.prototype.put=function(value,...rest){const req=put.call(this,value,...rest);if(this.name==='universes'){window.attemptIds.push(value.receipts.at(-1).commandId);if(first){first=false;req.addEventListener('success',()=>req.source.transaction.abort(),{once:true})}}return req};window.restorePut=()=>{IDBObjectStore.prototype.put=put};return true})()`);
  try{
   await b.action('train');assert.match(await text(b,'#feedback'),/No se pudo confirmar/);
   await b.action('retry');assert.match(await text(b,'#feedback'),/Guardado confirmado/);
   const ids=await b.evaluate('attemptIds');assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);
  }finally{await b.evaluate('restorePut()')}
  await b.go('Calendario');await b.evaluate('window.confirm=()=>true');await b.action('close');
  await b.action('all-dates');assert.equal(await b.evaluate("[...document.querySelectorAll('[data-result]')].filter(x=>x.textContent==='No jugado').length"),2);
 });
 await check('postcommit response loss survives reload, blocks a second tab and replays',async()=>{
  await b.action('leave');await openLegacyCareer(b,'postcommit');await b.go('Entrenamiento');
  const prior=await tab();await load(prior,'postcommit');await prior.go('Entrenamiento');
  await b.evaluate('window.__loseNextResponse=true');await b.action('train');
  assert.match(await text(b,'#feedback'),/No se pudo confirmar/);
  await prior.action('train');assert.match(await text(prior,'#feedback'),/Ya existe una operación/);
  await b.c.call('Page.reload');await b.wait("!!document.querySelector('#universe')");await resume(b);
  assert.match(await text(b,'#feedback'),/pendiente recuperada/i);
  await b.action('retry');assert.match(await text(b,'#feedback'),/ya registrada/);
  assert.equal(await b.evaluate("localStorage.getItem('urba-playable-attempts:postcommit')"),null);
 });
 await check('all six dates persist and reload without a phantom seventh date',async()=>{
  await a.action('leave');await load(a,'demo');
  assert.match(await text(a,'.club-identity'),/Club ficticio 02/);
  const started=performance.now();
  for(let round=2;round<=6;round++){await plan(a);await plan(a,true);await playDate(a,round)}
  console.log('MANAGER_FULL_SEASON_MS',Math.round(performance.now()-started));
  await a.c.call('Page.reload');await a.wait("!!document.querySelector('#universe')");await resume(a);
  assert.match(await text(a,'#app'),/Temporada finalizada/);
  await a.go('Calendario');await a.action('all-dates');
  assert.equal(await a.evaluate("document.querySelectorAll('[data-result]').length"),12);
  assert.ok(await a.evaluate("[...document.querySelectorAll('[data-result]')].every(x=>/^\\d+ – \\d+$/.test(x.textContent))"));
  await a.go('Competencias');
  assert.ok(await a.evaluate("[...document.querySelectorAll('[data-team-row]')].every(r=>r.cells[2].textContent==='6')"));
  await a.go('Juveniles');
  assert.equal(await a.evaluate("document.querySelectorAll('[data-squad]').length"),1);
  assert.equal(await a.evaluate("document.querySelectorAll('[data-academy-result]').length"),6);
  // The classic career used only senior commands. Its six youth games must
  // survive a cold load, and watching an old score must leave the table intact.
  const final=await text(a,'[data-academy-result] [data-round="1"]');
  assert.match(final,/^\d+ – \d+$/);
  await a.action('review-game');
  await a.fill('#review-round','1');
  assert.equal(await a.evaluate("document.querySelectorAll('.youth-log details div').length"),15);
  for(const [minute,score] of [[0,'0 – 0'],[70,final]]){
    await a.evaluate("(()=>{const m=document.querySelector('#review-minute');m.value="+minute+";m.dispatchEvent(new Event('input',{bubbles:true}))})()");
    assert.equal(await text(a,'#youth-score'),score);
  }
  await a.click('[data-group="youth"][data-index="0"]');
  assert.equal(await a.evaluate("document.querySelectorAll('[data-academy-result]').length"),6);
  assert.ok(await a.evaluate("[...document.querySelectorAll('[data-youth-team]')].every(r=>r.cells[1].textContent==='6')"));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
 await check('Top 14 starts with real clubs, verifies a full match and simulates six rivals',async()=>{
  const t=await tab();
  assert.deepEqual(await t.evaluate("[...document.querySelectorAll('input[name=career-team]')].map(input=>input.value)"),
    realClubs.map(club=>'urba-'+club.url.split('/').at(-1)+'-first'));
  assert.equal(await t.evaluate("document.querySelectorAll('.club-option img').length"),14);
  assert.equal(await t.evaluate("document.querySelectorAll('.club-option .team-grades').length"),14);
  assert.equal(await t.evaluate("document.querySelector('input[value=urba-buenos-aires-crc-first]').closest('label').querySelector('.team-grades').ariaLabel"),'Forwards 83, backs 82, general 82');
  assert.equal(await t.evaluate("!!document.querySelector('#career-mode')"),false);
  await t.click('input[value="urba-buenos-aires-crc-first"]');
  await load(t,'biei-top14',true);
  assert.match(await text(t,'.club-identity'),/Buenos Aires Cricket/);
  assert.equal(await t.evaluate("document.querySelectorAll('.dashboard .front-story').length"),7);
  await t.click('.front-news [data-step="1"]');
  await t.wait("document.querySelector('.front-tools small').textContent==='2 / 7'");
  await t.click('.front-story:nth-child(2)');await t.idle();
  await t.wait("!!document.querySelector('.reading')");
  await t.action('news-back');
  assert.match(await text(t,'.archive'),/0 sin leer/);
  await t.go('Vestuario');
  assert.match(await text(t,'.club-life'),/Padres externos/);
  await t.click('[data-op="answer"][data-value="1"]');await t.idle();
  assert.match(await text(t,'.club-life'),/Historial.*Gente del club/s);
  await t.go('Noticias');await t.idle();assert.match(await text(t,'.archive'),/0 sin leer/);await t.click('[data-filter="Juveniles"]');
  assert.match(await text(t,'.archive'),/Nueva dupla/);
  await t.action('article');assert.match(await text(t,'.reading'),/calidad formativa/);
  await t.action('news-back');assert.match(await text(t,'.archive'),/0 sin leer/);
  await t.go('Competencias');
  assert.equal(await t.evaluate("document.querySelectorAll('[data-team-row]').length"),14);
  await t.action('leave');
  await t.click('input[value="urba-san-cirano-first"]');
  await load(t,'top14-browser',true);
  assert.match(await text(t,'.club-identity'),/San Cirano/);
  await t.go('Finanzas');await t.click('[data-decision="SCHOOL"]');await t.idle();
  assert.match(await text(t,'#app'),/ARS\s+76\.000\.000/g);
  assert.match(await text(t,'#app'),/50\/100/);
  await t.go('Staff');assert.match(await text(t,'#app'),/Preparación física/);
  await t.go('Instalaciones');assert.match(await text(t,'#app'),/Mejorar el predio/);
  await t.go('Juveniles');
  assert.deepEqual(await t.evaluate("[...document.querySelectorAll('[data-level]')].map(o=>o.dataset.level)"),['M15','M16','M17','M19']);
  for(const level of ['M15','M16','M17','M19']){
    await t.click('[data-level="'+level+'"]');
    assert.equal(await t.evaluate("document.querySelectorAll('[data-squad]').length"),level==='M19'?3:2);
    assert.equal(await t.evaluate("document.querySelectorAll('[data-youth-team]').length"),14);
    if(level==='M15'){
      await t.action('academy-intake');
      assert.match(await text(t,'#academy-intake-status'),/Ingresó/);
    }
    if(level!=='M19'){
      await t.click('[data-path="DEVELOPMENT"]');await t.idle();
      assert.match(await text(t,'#academy-path-detail'),/mejora técnica/);
      await t.click('[data-squad="B"]');
      assert.match(await text(t,'#app'),new RegExp('Plantel · '+level+' B'));
      continue;
    }
    await t.fill('#academy-focus','DEFENSE');await t.action('academy-play');
    assert.equal(await t.evaluate("document.querySelectorAll('[data-academy-result]').length"),1);
    assert.equal(await t.evaluate("!!document.querySelector('[data-action=academy-promote]')"),false);
  }
  await t.go('Club');assert.equal(await t.evaluate("document.querySelectorAll('.kit svg').length"),2);
  await t.fill('#club-detail','urba-cuba-first');
  assert.equal(await t.evaluate("document.querySelectorAll('.kit svg').length"),2);
  assert.match(await text(t,'#app'),/Alternativa histórica/);
  await t.fill('#club-detail','urba-buenos-aires-crc-first');
  assert.equal(await t.evaluate("document.querySelectorAll('.kit svg').length"),2);
  assert.equal(await text(t,'[data-kit-pattern=biei-topography] figcaption'),'Alternativa');
  assert.match(await text(t,'#app'),/Alternativa blanca de Biei.*trama topográfica/);
  await t.go('Plantel');assert.match(await text(t,'#app'),/Patricio Crovella/);
  assert.equal(await t.evaluate("document.querySelector('.roster .figure-tag').closest('tr').querySelector('.player-link').textContent"),'Francisco Calello');
  await t.click('[data-player="urba-san-cirano-first-x15"]');
  assert.match(await text(t,'.dossier'),/★ Figura/);
  await t.action('profile-back');
  await plan(t);await plan(t,true);
  await t.go('Calendario');assert.match(await text(t,'#app'),/Belgrano Athletic/);
  await t.action('selection');
  // The OS picker cannot follow a CSS-rotated surface. Check San Cirano's
  // third jersey through the same in-frame dialog a touch user sees.
  await t.c.call('Page.bringToFront');
  await t.c.call('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:2,mobile:true});
  await t.wait("!!document.querySelector('urba-choice [data-slot=\"2\"]')");
  await t.click('[data-action=position][data-position="3"]');
  assert.match(await text(t,'.starter-card'),/Aznar/);
  assert.match(await text(t,'.starter-card'),/Valoración/);
  assert.equal(await t.evaluate("document.querySelectorAll('.starter-card meter').length"),14);
  await t.action('roles');
  assert.equal(await t.evaluate("document.querySelector('#xv-job').value"),'2');
  await t.click('[data-action=position][data-position="10"]');
  assert.equal(await t.evaluate("document.querySelector('#xv-job').value"),'9');
  await t.click('.role-head button');
  await t.click('[data-action=position][data-position="3"]');
  await t.click('.starter-card urba-choice');
  assert.match(await text(t,'#game-frame .choice-sheet'),/Aznar/);
  assert.match(await text(t,'.choice-options'),/Leandro Paz/);
  await t.c.call('Emulation.setDeviceMetricsOverride',{width:852,height:393,deviceScaleFactor:2,mobile:true});
  await t.wait("innerWidth===852 && document.querySelector('.choice-sheet').getBoundingClientRect().bottom<=393");
  await t.click('.choice-head button');
  assert.equal(await t.evaluate("document.querySelector('.choice-overlay')"),null);
  await t.c.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  const vice=await t.evaluate("document.querySelector('#vice').value");
  await t.fill('#captain',vice);
  assert.equal(await t.evaluate("document.querySelector('#captain').value"),vice);
  assert.notEqual(await t.evaluate("document.querySelector('#vice').value"),vice);
  await t.fill('#launcher','12');await t.fill('#tactic-preset','wide');await t.fill('#penalty-choice','GOAL');
  await t.fill('[data-replace="0"]','40');
  await t.action('bench-auto');
  await t.fill('[data-replace="0"]','40');
  await t.action('play');
  assert.doesNotMatch(await text(t,'#feedback')??'',/No se pudo confirmar/);
  await t.wait("!!document.querySelector('#replay-score')");
  assert.equal(await t.evaluate("Number(document.querySelector('.match-canvas').dataset.players)"),30);
  assert.deepEqual(await t.evaluate("[...document.querySelectorAll('.clip-controls button')].map(b=>b.dataset.action)"),
    ['replay-toggle','cinema','replay-half','replay-end']);
  assert.equal(await t.evaluate("!!document.querySelector('#replay-jump')"),false);
  assert.equal(await text(t,'.broadcast-label'),'EN JUEGO');
  const crowd=await text(t,'.live-gate');
  assert.match(crowd,/^[1-9][.0-9]*$/);
  assert.equal(await t.evaluate("!!document.querySelector('#phase-outcome, #clip-time, [data-highlight]')"),false);
  assert.equal(await t.evaluate("!!document.querySelector('#final-score')"),false);
  await t.click('[data-action="match-panel"][data-panel="stats"]');
  assert.ok(await t.evaluate("document.querySelector('#live-stats').offsetHeight>0 && !document.querySelector('.sidebar').offsetHeight"));
  await t.click('[data-action="match-panel"][data-panel="stats"]');
  await t.fill('#replay-speed','8');
  assert.equal(await t.evaluate("document.querySelector('#replay-speed').value"),'8');
  const position=await t.evaluate("document.querySelector('.match-canvas').dataset.ball");
  await t.wait("document.querySelector('.match-canvas').dataset.ball!=="+JSON.stringify(position));
  await t.action('replay-toggle');
  await t.fill('#replay-camera','full');
  assert.equal(await t.evaluate("document.querySelector('#replay-camera').value"),'full');
  await t.fill('#replay-speed','2');
  assert.equal(await t.evaluate("document.querySelector('#replay-speed').value"),'2');
  await t.fill('#replay-speed','1');
  const paused=await text(t,'#replay-clock');
  await delay(180);
  assert.equal(await text(t,'#replay-clock'),paused);
  assert.equal(await t.evaluate("document.querySelector('.match-canvas').dataset.model"),'rugby-spatial-v16c');
  await t.c.call('Page.bringToFront');
  assert.equal(await t.evaluate("document.fullscreenEnabled"),true);
  for(const mode of ['native','rejected','disabled']){
    if(mode==='rejected')await t.evaluate("document.documentElement.requestFullscreen=()=>Promise.reject(new TypeError('not granted'));true");
    if(mode==='disabled')await t.evaluate("Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true});true");
    try{
      await t.action('cinema');
      await t.wait("document.body.classList.contains('cinema')");
      if(mode==='native')await t.wait("!!document.fullscreenElement");
      else {
        assert.equal(await t.evaluate("!!document.fullscreenElement"),false);
        // A late fullscreenchange from the previous native exit must not
        // collapse the new CSS session.
        assert.ok(await t.evaluate("document.dispatchEvent(new Event('fullscreenchange'));document.body.classList.contains('cinema')"));
      }
      for(const [width,height] of [[390,844],[844,390],[390,844]]){
        await t.c.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
        await t.wait("Math.abs(document.querySelector('.match-canvas').width/document.querySelector('.match-canvas').height-"+Math.max(width,height)/Math.min(width,height)+")<.03");
        assert.equal(await text(t,'#replay-clock'),paused);
      }
      await t.action('cinema');
      await t.wait("!document.body.classList.contains('cinema')&&!document.fullscreenElement");
    }finally{
      await t.evaluate("delete document.documentElement.requestFullscreen;delete document.fullscreenEnabled;true");
    }
  }
  await t.c.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  // CDP returns before the browser delivers the orientation change. A
  // synthetic click can reach an inert button while a real tap cannot.
  await t.wait("!document.hidden&&innerWidth===1280&&innerHeight===900&&!document.querySelector('#app').inert");
  await t.action('replay-half');await t.action('jump-confirm');
  assert.equal(await text(t,'#replay-clock'),'40:00');
  assert.equal(await t.evaluate("document.querySelectorAll('.round-board [data-half]').length"),6);
  assert.equal(await t.evaluate("!!document.querySelector('[data-action=report-back]')"),false);
  // Drive the real animation callbacks with a virtual clock. Only the
  // half-time button is used to seek. The replay must reach 80 on its own.
  await t.evaluate(`(()=>{
    // A late viewport fit and replay can request the same browser frame.
    // Preserve both callbacks, with independent cancellation as in a browser.
    let serial=0;
    const pending=new Map();
    window.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial};
    window.cancelAnimationFrame=id=>pending.delete(id);
    window.runReplay=()=>{
      let time=performance.now(),late=false,fast=false,normal=false,tries=[];
      let previous=null,skipped=false;
      for(let i=0;pending.size&&i<7500;i++){
        time+=100;
        for(const id of [...pending.keys()]){
          const frame=pending.get(id);
          pending.delete(id);
          frame?.(time);
        }
        const clock=document.querySelector('#replay-clock').textContent;
        const instant=!!document.querySelector('.clip-review:not(:has(#review-speed))');
        const score=document.querySelector('#replay-score').textContent;
        if(previous&&(previous.score!==score||clock<previous.clock))throw Error('Replay rolled back the live broadcast');
        previous=instant?{score,clock}:null;
        if(instant&&document.querySelector('#replay-jump,[data-action=rewind],[data-action=confirm-live],[data-action=live-sub]'))throw Error('Replay is not read-only');
        if(instant&&!skipped){
          const jump=document.querySelector('[data-action=review-back]');
          if(jump?.textContent.trim()!=='Saltar repetición'||document.querySelector('.clip-review [data-action=replay-toggle]'))throw Error('Controles de replay automático');
          const r=jump.getBoundingClientRect();
          if(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')!==jump)throw Error('Saltar repetición tapado');
          jump.click();
          if(document.querySelector('.clip-review')||document.querySelector('#replay-clock').textContent!==clock)throw Error('Retorno en vivo incorrecto');
          previous=null;skipped=true;
        }
        const seconds=Number(clock.split(':')[0]);
        late||=seconds>=70&&seconds<80;
        fast||=document.querySelector('#replay-pace')?.textContent==='Cámara rápida';
        normal||=document.querySelector('#replay-pace')?.textContent==='';
        const banner=document.querySelector('#replay-try:not([hidden])');
        if(banner&&!banner.textContent.includes('TRY PENAL')&&!banner.querySelector('span')?.textContent.trim())
          throw Error('Try without scorer');
        if(banner&&!tries.includes(banner.dataset.tone))tries.push(banner.dataset.tone);
      }
      return {late,fast,normal,tries,clock:document.querySelector('#replay-clock').textContent};
    };
  })()`);
  await t.action('replay-toggle');
  assert.equal(await text(t,'[data-action="replay-toggle"]'),'Pausar');
  const replay=await t.evaluate('window.runReplay()');
  assert.equal(replay.clock,'80:00');
  assert.ok(replay.late&&replay.fast&&replay.normal,JSON.stringify(replay));
  assert.ok(replay.tries.every(tone=>['own','rival'].includes(tone)),JSON.stringify(replay));
  assert.match(await text(t,'#final-score'),/^Final \d+ : \d+$/);
  assert.match(await text(t,'#app'),/Cambios realizados/);
  assert.equal(await text(t,'.final-gate'),crowd+' espectadores');
  assert.equal(await text(t,'.crowd-report strong'),crowd+' espectadores');
  assert.equal(await text(t,'[data-action=report-back]'),'Salir del informe');
  const final=await text(t,'#final-score');
  await t.fill('#replay-jump','0');
  assert.ok(await t.evaluate("!!document.querySelector('.match-canvas')"));
  assert.equal(await text(t,'.broadcast-label'),'REPETICIÓN');
  assert.equal(await t.evaluate("!!document.querySelector('[data-action=rewind],#replay-jump')"),false);
  await t.fill('#review-speed','0.5');
  await t.evaluate('window.runReplay()');
  assert.equal(await text(t,'[data-action="replay-toggle"]'),'Repetir');
  await t.action('replay-toggle');
  assert.equal(await text(t,'[data-action="replay-toggle"]'),'Pausar');
  await t.action('review-back');
  assert.equal(await text(t,'#final-score'),final);
  await t.action('rewind');assert.equal(await text(t,'.broadcast-label'),'ARCHIVO');
  await t.action('replay-toggle');await t.action('replay-end');await t.action('jump-confirm');
  assert.equal(await text(t,'#replay-clock'),'80:00');
  await t.go('Táctica');
  assert.match(await text(t,'.field-board'),/XV de referencia/);
  assert.equal(await t.evaluate("document.querySelectorAll('button.pitch-player').length"),15);
  assert.equal(await t.evaluate("document.querySelectorAll('[data-slot]').length"),0);
  await t.click('[data-group=lineup][data-index="3"]');
  await t.click('[data-action=position][data-position="10"]');
  // The reference XV excludes injured players. The role must belong to
  // the actual fly-half shown on the pitch, including a replacement.
  const ten=await t.evaluate(`document.querySelector('.pitch-player[data-position="10"]').ariaLabel.split(' · ')[2]`);
  assert.ok(['Nicolás Sánchez','Lucas Gordillo','Vacante'].includes(ten));
  assert.equal((await text(t,'.role-head button[data-position="10"]')).trim(),'10 · '+ten+' Ver atributos');
  await t.go('Calendario');
  assert.equal(await t.evaluate("document.querySelectorAll('[data-action=simulate-rival]').length"),0);
  assert.ok(await t.evaluate("document.querySelectorAll('[data-result]').length===7&&[...document.querySelectorAll('[data-result]')].every(x=>/^\\d+ – \\d+$/.test(x.textContent))"));
  await t.action('close');await t.c.call('Page.reload');await t.wait("!!document.querySelector('#universe')");await load(t,'top14-browser');
  assert.match(await text(t,'#app'),/Fecha 2 de 26/);
  // The school left ARS 76M. San Cirano visited Belgrano. Confirming
  // once and reopening the replay must charge exactly one ARS 1.2M trip.
  await t.go('Finanzas');
  assert.match(await text(t,'.cash-total'),/^ARS\s+74\.800\.000$/);
  await t.go('Competencias');
  assert.equal(await t.evaluate("document.querySelectorAll('[data-team-row]').length"),14);
  assert.ok(await t.evaluate("[...document.querySelectorAll('[data-team-row]')].every(row=>row.cells[2].textContent==='1')"));
  const standingsScroll=await t.evaluate(`(()=>{
    const table=document.querySelector('.competitions .tablewrap');
    table.scrollTop=table.scrollHeight;
    return table.scrollTop;
  })()`);
  await t.click('[data-team-row=urba-newman-first] td:last-child');
  assert.match(await text(t,'.club-lockup'),/Newman/);
  assert.match(await text(t,'.club-identity'),/San Cirano/);
  const visible='.club-tabs .pane-body:not([hidden])';
  await t.click(visible+' .player-link');await t.action('profile-back');
  assert.match(await text(t,'.club-lockup'),/Newman/);
  await t.click('[data-group=clubFile][data-index="4"]');
  assert.match(await text(t,visible+' tbody tr td:last-child'),/^\d+ – \d+$/);
  assert.equal(await text(t,visible+' tr.own-row td:first-child'),'2');
  await t.action('club-return');
  assert.equal(await t.evaluate("document.querySelector('.competitions .tablewrap').scrollTop"),standingsScroll);
  await t.go('Juveniles');
  assert.equal(await t.evaluate("document.querySelectorAll('[data-academy-result]').length"),1);
  await t.click('[data-level="M15"]');
  assert.equal(await t.evaluate("document.querySelector('[data-path=DEVELOPMENT]').getAttribute('aria-pressed')"),'true');
  assert.equal(await t.evaluate("document.querySelector('[data-youth-team=urba-san-cirano-first]').cells[1].textContent"),'1');
  await t.click('[data-level="M19"]');
  await t.fill('#academy-focus','CONTACT');await t.action('academy-play');
  assert.equal(await t.evaluate("document.querySelectorAll('[data-academy-result]').length"),2);
  const promoted=await t.evaluate("document.querySelector('[data-action=academy-promote]').dataset.player");
  await t.evaluate('window.confirm=()=>true');await t.action('academy-promote');
  assert.match(await text(t,'#app'),/En el plantel superior/);
  await t.c.call('Page.reload');await t.wait("!!document.querySelector('#universe')");await load(t,'top14-browser');
  await t.go('Plantel');assert.match(await text(t,'#app'),/De juveniles/);
  assert.equal(await t.evaluate("document.querySelectorAll('tbody tr').length"),23);
  await t.go('Calendario');await t.action('selection');
  assert.ok(await t.evaluate("[...document.querySelectorAll('#lineup option')].some(o=>o.value==="+JSON.stringify(promoted)+")"));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
 console.log('PLAYABLE BROWSER PASS',count);
}finally{
 for(const c of clients)c.close();
 if(proc&&proc.exitCode===null&&proc.signalCode===null){
  const exited=once(proc,'exit');let browser;
  try{if(endpoint){const v=await(await fetch(endpoint+'/json/version')).json();browser=await cdp(v.webSocketDebuggerUrl);await Promise.race([browser.call('Browser.close').catch(()=>{}),delay(3000)])}}catch{}finally{browser?.close()}
  await Promise.race([exited,delay(5000)]);
  if(proc.exitCode===null&&proc.signalCode===null){proc.kill('SIGKILL');await exited}
 }
 await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:12,retryDelay:250});
}
