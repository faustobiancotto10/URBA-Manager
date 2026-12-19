import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp,readFile,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {makeServer} from './server.mjs';
const exe=process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(existsSync);
if(!exe)throw Error('CHROMIUM_UNAVAILABLE');
const server=makeServer({appTransform(source){
 const needle='out=await game.execute(command)';
 assert.ok(source.includes(needle),'test fault boundary moved');
 return source.replace(needle,needle+";if(window.__loseNextResponse){window.__loseNextResponse=false;throw Error('UI_POSTCOMMIT_RESPONSE_LOST')}");
}});server.listen(0,'127.0.0.1');await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const profile=await mkdtemp(join(tmpdir(),'urba-playable-'));
let proc,endpoint,clients=[],count=0;
const errors=[],external=[];
async function cdp(url){
 const ws=new WebSocket(url);await once(ws,'open');let n=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);
 if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);
 if(m.method==='Network.requestWillBeSent'&&!m.params.request.url.startsWith(origin)&&!m.params.request.url.startsWith('data:'))external.push(m.params.request.url);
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
 const evaluate=async(expression)=>{const r=await c.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const wait=async(expr)=>{for(let i=0;i<1800;i++){if(await evaluate(expr))return;await delay(50)}throw Error('wait '+expr)};
 await c.call('Page.navigate',{url:origin+'/'});await wait("!!document.querySelector('#universe')");
 const click=async(selector)=>{const q=JSON.stringify(selector);await evaluate("(()=>{const b=document.querySelector("+q+");if(!b||b.disabled)throw Error('unavailable '+ "+q+");b.click();return true})()")};
 const fill=async(selector,value)=>evaluate("(()=>{const x=document.querySelector("+JSON.stringify(selector)+");x.value="+JSON.stringify(value)+";x.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
 const idle=()=>wait("document.querySelector('#app')?.getAttribute('aria-busy')==='false'");
 const action=async(a)=>{const start=performance.now();await click('[data-action="'+a+'"]');await idle();console.log('UI_ACTION',a,Math.round(performance.now()-start),'ms',await evaluate("document.querySelector('#feedback').textContent"))};
 const go=async(t)=>click('[data-tab="'+t+'"]');
 return {c,evaluate,wait,click,fill,idle,action,go};
}
async function check(label,fn){await fn();console.log('PLAYABLE PASS '+(++count)+': '+label)}
const text=(t,selector)=>t.evaluate('document.querySelector('+JSON.stringify(selector)+')?.textContent');
async function capture(t,file){await mkdir('playable/screenshots',{recursive:true});const r=await t.c.call('Page.captureScreenshot',{format:'png'});await writeFile('playable/screenshots/'+file,Buffer.from(r.data,'base64'))}
async function load(t,id,create=false){await t.fill('#universe',id);await t.action(create?'create':'load')}
try{
 await start();const a=await tab();
 await check('missing universe distinct from existing; create and choose club',async()=>{
  assert.equal(await a.evaluate("document.querySelector('#universe').maxLength"),32);
  await load(a,'x'.repeat(33),true);assert.match(await text(a,'#feedback'),/ID válido/);
  await load(a,'missing');assert.match(await text(a,'#feedback'),/No existe/);await load(a,'demo',true);
  assert.equal(await a.evaluate("document.querySelector('#managed').options.length"),4);
  const second=await a.evaluate("document.querySelector('#managed').options[1].value");await a.fill('#managed',second);
  await a.go('Plantel');assert.equal(await a.evaluate("document.querySelectorAll('tbody tr').length"),23);
  await a.fill('#position','1');assert.ok(await a.evaluate("document.querySelectorAll('tbody tr').length")<23);
  assert.doesNotMatch(await text(a,'#app'),/potential|journal|catalogHash|exposureMs/i);
 });
 const b=await tab();await load(b,'demo');
 await check('invalid minutes, valid training, stale revision in second tab',async()=>{
  await a.go('Entrenamiento');await a.fill('#minutes','0');await a.action('train');assert.match(await text(a,'#feedback'),/Revisá/);
  await a.fill('#minutes','60');await a.action('train');assert.match(await text(a,'#feedback'),/Guardado confirmado/);
  await b.go('Entrenamiento');await b.action('train');assert.match(await text(b,'#feedback'),/otra pestaña/);
 });
 await check('automatic XV and two actual matches; displayed table derives from scores',async()=>{
  await a.go('Partidos');await a.action('selection');assert.equal(await a.evaluate("document.querySelectorAll('#lineup ol li').length"),30);
  await a.action('play');assert.match(await text(a,'#feedback'),/Guardado confirmado/);
  await a.action('play');assert.match(await text(a,'#feedback'),/Guardado confirmado/);
  const scores=await a.evaluate("[...document.querySelectorAll('[data-result]')].map(x=>x.textContent)");assert.equal(scores.length,2);assert.ok(scores.every(s=>/^\d+ – \d+$/.test(s)));
  const total=scores.reduce((s,x)=>s+x.split(' – ').map(Number).reduce((u,v)=>u+v,0),0);
  await a.go('Tabla');const rows=await a.evaluate("[...document.querySelectorAll('tbody tr')].map(r=>[...r.cells].map(c=>c.textContent))");assert.equal(rows.length,4);assert.ok(rows.every(r=>r[2]==='1'));assert.equal(rows.reduce((s,r)=>s+Number(r[3]),0),total);assert.equal(rows.reduce((s,r)=>s+Number(r[4]),0),total);assert.equal(rows.reduce((s,r)=>s+Number(r[6]),0),8);
  await capture(a,'desktop.png');
 });
 await check('weekly close, reload browser, continue week two, isolation',async()=>{
  await a.go('Partidos');await a.action('close');assert.match(await text(a,'#feedback'),/Guardado confirmado/);assert.match(await text(a,'#app'),/Fecha 2/);
  await a.c.call('Page.reload');await a.wait("!!document.querySelector('#universe')");await a.action('load');assert.match(await text(a,'#app'),/Semana 2/);
  await a.go('Entrenamiento');await a.action('train');assert.match(await text(a,'#feedback'),/Guardado confirmado/);
  await a.go('Partidos');await a.action('play');assert.match(await text(a,'#feedback'),/Guardado confirmado/);
  await a.action('play');assert.match(await text(a,'#feedback'),/Guardado confirmado/);await a.action('close');assert.match(await text(a,'#app'),/Fecha 3/);
  await b.action('leave');await load(b,'isolated',true);await b.go('Tabla');assert.ok(await b.evaluate("[...document.querySelectorAll('tbody tr')].every(r=>r.cells[2].textContent==='0')"));
  await b.action('leave');await load(b,'demo',true);assert.match(await text(b,'#feedback'),/ya existe/);await load(b,'demo');assert.match(await text(b,'#app'),/Semana 3/);
 });
 await check('mobile navigation, keyboard focus and no internal data',async()=>{
  await a.c.call('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:1,mobile:true});await a.go('Plantel');
  assert.ok(await a.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await a.c.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await a.c.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.ok(await a.evaluate("document.activeElement!==document.body"));assert.doesNotMatch(await a.evaluate('document.documentElement.innerHTML'),/potential|catalogHash|exposureMs|journal/i);
  await capture(a,'mobile.png');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
 await check('native write abort, exact retry, explicit unplayed closure and corruption safe load',async()=>{
  await b.action('leave');await load(b,'recovery',true);await b.go('Entrenamiento');
  await b.evaluate(`(()=>{const put=IDBObjectStore.prototype.put;window.attemptIds=[];let first=true;IDBObjectStore.prototype.put=function(value,...rest){const req=put.call(this,value,...rest);if(this.name==='universes'){window.attemptIds.push(value.receipts.at(-1).commandId);if(first){first=false;const tx=this.transaction;req.addEventListener('success',()=>tx.abort(),{once:true})}}return req};window.restorePut=()=>{IDBObjectStore.prototype.put=put};return true})()`);
  try{
   await b.action('train');assert.match(await text(b,'#feedback'),/No se pudo confirmar/);assert.match(await text(b,'#app'),/revisión 0/);
   assert.ok(await b.evaluate("document.querySelector('[data-action=train]').disabled"));
   await b.action('retry');assert.match(await text(b,'#feedback'),/Guardado confirmado/);assert.match(await text(b,'#app'),/revisión 1/);
   const ids=await b.evaluate('attemptIds');assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);
  }finally{await b.evaluate('restorePut()')}
  await b.go('Partidos');await b.evaluate('window.confirm=()=>false');await b.action('close');assert.match(await text(b,'#app'),/Fecha 1/);
  await b.evaluate('window.confirm=()=>true');await b.action('close');assert.match(await text(b,'#app'),/Fecha 2/);await b.go('Historial');
  assert.equal(await b.evaluate("[...document.querySelectorAll('[data-result]')].filter(x=>x.textContent==='No jugado').length"),2);
  await b.go('Tabla');assert.ok(await b.evaluate("[...document.querySelectorAll('tbody tr')].every(r=>r.cells[2].textContent==='0')"));
  await b.action('leave');
  await b.evaluate(`new Promise((resolve,reject)=>{const q=indexedDB.open('urba-playable-v1',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{const d=q.result,tx=d.transaction('universes','readwrite'),store=tx.objectStore('universes'),g=store.get('recovery');g.onsuccess=()=>{const x=g.result;x.checksum='0'.repeat(64);store.put(x,'recovery')};tx.oncomplete=()=>{d.close();resolve(true)};tx.onabort=()=>{d.close();reject(tx.error)}}})`);
  await load(b,'recovery');assert.match(await text(b,'#feedback'),/Error/);assert.doesNotMatch(await text(b,'#feedback'),/No existe/);
  await load(b,'recovery',true);assert.match(await text(b,'#feedback'),/Error/);assert.ok(await b.evaluate("!!document.querySelector('#universe')"));
  await load(b,'demo');assert.match(await text(b,'#app'),/Semana 3/);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
 await check('UI postcommit response loss survives reload and replays one command',async()=>{
  await b.action('leave');await load(b,'postcommit',true);await b.go('Entrenamiento');
  const previouslyOpen=await tab();await load(previouslyOpen,'postcommit');
  await previouslyOpen.go('Entrenamiento');
  await b.evaluate('window.__loseNextResponse=true');
  await b.action('train');
  assert.match(await text(b,'#feedback'),/No se pudo confirmar/);
  assert.match(await text(b,'#app'),/Reintentar misma operación/);
  assert.ok(await b.evaluate("!!localStorage.getItem('urba-playable-attempts:postcommit')"));
  await previouslyOpen.action('train');
  assert.match(await text(previouslyOpen,'#feedback'),/Ya existe una operación sin resolver/);
  assert.match(await text(previouslyOpen,'#app'),/revisión 0/);
  await b.c.call('Page.reload');await b.wait("!!document.querySelector('#universe')");
  await b.action('load');
  assert.match(await text(b,'#feedback'),/pendiente recuperada/);
  assert.match(await text(b,'#app'),/revisión 1/);
  await b.action('retry');assert.match(await text(b,'#feedback'),/ya registrada/);
  assert.match(await text(b,'#app'),/revisión 1/);
  assert.equal(await b.evaluate("localStorage.getItem('urba-playable-attempts:postcommit')"),null);
  await b.go('Entrenamiento');assert.equal(await b.evaluate("document.querySelector('[data-action=train]').disabled"),false);
 });
 await check('six-round twelve-match season closes without phantom seventh week',async()=>{
  await b.action('leave');await load(b,'full-season',true);
  const started=performance.now();
  for(let round=1;round<=6;round++){
   await b.go('Entrenamiento');await b.action('train');
   await b.go('Partidos');await b.action('play');await b.action('play');await b.action('close');
   assert.match(await text(b,'#app'),round===6?/Temporada finalizada/:new RegExp('Fecha '+(round+1)));
  }
  console.log('INSTANT_FULL_SEASON_MS',Math.round(performance.now()-started));
  assert.equal(await b.evaluate("document.querySelectorAll('[data-action=close]').length"),0);
  assert.equal(await b.evaluate("document.querySelectorAll('[data-action=play]').length"),0);
  await b.go('Inicio');assert.match(await text(b,'#app'),/Temporada finalizada/);
  assert.doesNotMatch(await text(b,'#app'),/Semana 7/);
  await b.go('Historial');
  assert.equal(await b.evaluate("document.querySelectorAll('[data-result]').length"),12);
  assert.ok(await b.evaluate("[...document.querySelectorAll('[data-result]')].every(x=>/^\\d+ – \\d+$/.test(x.textContent))"));
  await b.go('Tabla');const rows=await b.evaluate("[...document.querySelectorAll('tbody tr')].map(r=>[...r.cells].map(c=>c.textContent))");
  assert.equal(rows.length,4);assert.ok(rows.every(r=>r[2]==='6'));
  assert.equal(rows.reduce((sum,r)=>sum+Number(r[6]),0),48);
  await b.c.call('Page.reload');await b.wait("!!document.querySelector('#universe')");await b.action('load');
  assert.match(await text(b,'#app'),/Temporada finalizada/);
  console.log('PLAYABLE_SCREENSHOT_CAPTURE_START after verified reload');
  const screenshotStarted=Date.now();
  await capture(b,'instant-season.png');
  console.log('PLAYABLE_SCREENSHOT_MS',Date.now()-screenshotStarted);
  await b.go('Partidos');
  assert.equal(await b.evaluate("document.querySelectorAll('[data-action=close],[data-action=play]').length"),0);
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
