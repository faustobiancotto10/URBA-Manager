// Rebuild the comparison from the raw measurements. No simulated timing thresholds.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=resolve(process.argv[2]||fileURLToPath(new URL('../../../docs/perf/',import.meta.url)));
function read(name,n){
  const data=readFileSync(resolve(dir,name+'.jsonl'),'utf8').trim().split(/\r?\n/).map(row=>JSON.parse(row));
  assert.equal(data.length,n,name);
  return data;
}
const range=n=>Array.from({length:n},(_,i)=>i);
function median(values){
  assert.ok(values.length&&values.every(Number.isFinite));
  const a=values.slice().sort((a,b)=>a-b);
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}
const sum=values=>values.reduce((x,y)=>x+y,0);
function metric(label,a,b){
  const fmt=n=>n.toLocaleString('es-AR',{maximumFractionDigits:2});
  const change=a===0?'—':((b/a-1)*100).toLocaleString('es-AR',{signDisplay:'exceptZero',maximumFractionDigits:1})+' %';
  console.log(`| ${label} | ${fmt(a)} | ${fmt(b)} | ${change} |`);
}
const pair=(label,data,fn)=>metric(label,...data.map(d=>median(d.flatMap(fn))));

const games=['xv-before','xv-final'].map(name=>read(name,100).sort((a,b)=>a.i-b.i));
const baseline=games[0];
assert.deepEqual(baseline.map(g=>g.i),range(100));
assert.deepEqual(baseline.filter(g=>g.tape).map(g=>g.i),[0,1,2,3]);
for(const [i,match] of baseline.entries()){
  assert.ok(match.events>0&&match.full&&match.log&&match.score);
  const payload=({cpu,ms,...data})=>data;
  assert.deepEqual(payload(games[1][i]),payload(match),'XV '+i);
}
console.log('XV',baseline.length,'eventos',sum(baseline.map(r=>r.events)),'cintas',baseline.filter(r=>r.tape).length);
pair('CPU, ms',games,m=>m.cpu);
pair('Partido, ms',games,m=>m.ms);
metric('Suma de CPU, s',...games.map(matches=>sum(matches.map(g=>g.cpu))/1000));

const years=['career-before','career-after'].map(name=>read(name,20));
for(const [i,row] of years[0].entries()){
  const other=years[1][i];
  assert.equal(row.year,i+1);
  assert.equal(other.year,i+1);
  assert.equal(row.rounds.length,26);
  assert.equal(other.rounds.length,26);
  assert.equal(row.events,other.events);
  if([1,5,10,20].includes(i+1)){
    assert.ok(row.checksum&&row.bytes);
    assert.equal(row.checksum,other.checksum);
    assert.equal(row.bytes,other.bytes);
    metric('Temporada '+(i+1)+', s',row.ms/1000,other.ms/1000);
  }
}
pair('Temporada, s',years,y=>y.ms/1000);
pair('Transición, ms',years,y=>y.transition);
pair('Fecha en reductor, ms',years,y=>y.rounds);

const variants=['replay-trials','replay-final'].map(name=>read(name,4));
for(const engine of ['chromium','webkit']){
  const [[trial,index],[first,last]]=variants.map(v=>v.filter(d=>d.engine===engine));
  for(const sample of [trial,index,first,last]){
    assert.equal(sample.ms.length,18);
    assert.equal(sample.intact,true);
    assert.deepEqual(sample.retained,range(12).map(i=>i+6));
    assert.equal(sample.logHash,first.logHash);
    assert.equal(sample.samples,first.samples);
    assert.equal(sample.score,first.score);
  }
  for(const [label,start,end] of [['1–12',0,12],['13–18',12,18]]){
    const stat=d=>median(d.ms.slice(start,end));
    metric(engine+' '+label+' (PR 39 → final), ms',stat(first),stat(last));
    metric(engine+' '+label+' (sin índice → directo), ms',stat(trial),stat(index));
    metric(engine+' '+label+' (sin índice → separado), ms',stat(trial),stat(last));
  }
}

const creation=read('create',3);
for(const row of creation)assert.equal(row.create.length,9);
metric('Creación en frío, ms',median(creation[0].create),median(creation[2].create));

const frames=read('frames',10);
for(const engine of ['chromium','webkit']){
  const runs=frames.filter(r=>r.engine===engine);
  assert.deepEqual(runs.map(r=>r.profile),['auto','battery','balanced','high','auto']);
  for(const r of runs){
    assert.equal(r.players,30);
    assert.equal(r.final,variants[1].find(v=>v.engine===engine).score);
    assert.ok(r.fps>0&&r.p95>0);
  }
}

const browser=['packaged-before','packaged-after'].map(name=>read(name,3));
const steps=['train','skip-training','selection','play','replay-end','simulate-rival','close'];
for(const [i,visits] of browser.entries())for(const row of visits){
  assert.equal(row.browser,browser[0][0].browser);
  assert.equal(row.score,browser[0][0].score);
  assert.equal(row.bytes,browser[0][0].bytes);
  assert.equal(row.navigation.length,36);
  assert.equal(row.workers.length,i);
}
const compare=(label,fn)=>pair(label,browser,fn);
compare('Menú montado, ms',r=>r.menu);
compare('Evento load, ms',r=>r.load);
compare('Crear carrera, ms',r=>r.timings.create);
compare('Manejador de navegación, ms',r=>r.navigation.map(n=>n[1]));
compare('Navegación hasta dos callbacks, ms',r=>r.navigation.map(n=>n[2]));
compare('Abrir Captación, ms',r=>r.navigation.filter(n=>n[0]==='Captación').map(n=>n[2]));
for(const [i,text] of ['Entrenar','Descansar','Elegir XV','Jugar y abrir el visor','Ir al final','Seis rivales','Cerrar fecha'].entries()){
  compare(text+', ms',r=>r.timings[steps[i]]);
}
compare('Fecha completa, ms',r=>sum(steps.map(key=>r.timings[key])));
compare('Reabrir después de recargar, ms',r=>r.timings.resume);
compare('Tareas largas de la ventana',r=>r.tasks.length);
compare('Duración total de esas tareas, ms',r=>sum(r.tasks));
compare('Tarea más larga, ms',r=>Math.max(0,...r.tasks));
compare('Callbacks por segundo',r=>r.frames.fps);
compare('Intervalo p95, ms',r=>r.frames.p95);
compare('Heap JS de la ventana durante el partido, MB',r=>r.heapMatch/1e6);
compare('Heap JS de la ventana al cerrar la fecha, MB',r=>r.heapAfter/1e6);
compare('Guardado de la fecha, bytes',r=>r.bytes);
compare('Recursos al evento load, bytes',r=>sum(r.resources.map(([,n])=>n)));
