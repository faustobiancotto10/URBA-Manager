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
const server=makeServer();server.listen(0,'127.0.0.1');await once(server,'listening');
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
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++n,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method))},90000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))});
 return {call,close:()=>ws.close()};
}
async function start(){
 proc=spawn(exe,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;for(let i=0;i<150;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];break}catch{if(proc.exitCode!==null)throw Error('CHROMIUM_EXITED');await delay(100)}}
 assert.ok(port);endpoint='http://127.0.0.1:'+port;console.log('Browser',await(await fetch(endpoint+'/json/version')).json().then(x=>x.Browser));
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
 console.log('PLAYABLE BROWSER PASS',count);
}finally{for(const c of clients)c.close();if(proc&&proc.exitCode===null){const exited=once(proc,'exit');proc.kill();await exited}await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true})}
