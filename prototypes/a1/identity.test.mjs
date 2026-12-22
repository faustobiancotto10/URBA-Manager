import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';

test('V11 · el historial de la partida previa conserva el hash',async()=>{
  assert.equal((await simulateMatch(scenario(0,'territory',11))).logHash,'96313f12960033c76e6189e6638ee72565e2abd88b74183958c90ff911cc3c01');
});
test('V12 · La Plata vs Atlético, sin bloqueo del reinicio después de un penal fallado',async()=>{
  const r=await simulateMatch(scenario(0,'territory',12));
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  for(const [i,e] of r.events.entries())if(i&&e.period===r.events[i-1].period)
    assert.ok(e.clockMs-r.events[i-1].clockMs<90000,'interrupción tras '+r.events[i-1].type);
});

import {planPhase} from './match/collective.mjs';
import {TACTICS} from './career/career.mjs';
test('V12 · el lanzador cambia sin perder segundo distribuidor, ancho ni forwards',()=>{
  const group=Array.from({length:15},(_,i)=>({slot:i+1,x:45,y:36,speed:7,down:0,checked:0,load:0,
    profile:{vision:12,decisions:12},skill:{passing:12}}));
  for(const slot of [10,12,13,15]){
    const {roles}=planPhase(group,[],{x:50,y:30},1,TACTICS.balanced,10,null,true,true,slot);
    assert.equal(roles.size,15);
    assert.equal(roles.get(group[slot-1]).job,'pivot');
    const jobs=[...roles.values()].map(r=>r.job);
    for(const job of ['sweep','width','unders','strike'])assert.ok(jobs.includes(job));
  }
});
