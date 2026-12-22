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
