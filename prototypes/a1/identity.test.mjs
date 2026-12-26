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

import {conditions,ovalImpact,aerialRead} from './match/ball-physics.mjs';
import {strike} from './match/place-kick.mjs';
test('V12 · orientación y suelo modifican el pique, sin crear energía',()=>{
  for(const wet of [false,true]){
    const impacts=[.15,1.2,2.4].map(spin=>{
      const b={vx:12,vy:0,vz:-8,spin};
      ovalImpact(b,{wet,firm:.65});
      assert.ok(b.vz>0&&Math.hypot(b.vx,b.vy,b.vz)<Math.hypot(12,8));
      return b.vy;
    });
    assert.equal(new Set(impacts).size,3);
    assert.ok(impacts[1]*impacts[2]<0);
  }
});
test('V12 · la misma patada se desvía en el sentido del viento',()=>{
  const kick=y=>strike({x:60,y:35},1,{skill:{kicking:14,goalKicking:13},load:0},'PENALTY',()=>.5,false,{x:0,y});
  assert.ok(kick(-6).land.y<35&&kick(6).land.y>35);
  assert.deepEqual(conditions(2222,400),conditions(2222,400));
});
test('V12 · alcance aéreo, posición, carga y habilitación',()=>{
  const p={x:35,y:15,build:{height:1},down:0,checked:0,skill:{passing:15},profile:{balance:13,decisions:14,agility:13},load:.1};
  const ball={x:35,y:15,z:2.3};
  assert.ok(aerialRead(p,ball,10));
  for(const diff of [{load:.68},{offside:true},{x:37},{checked:14}])assert.equal(aerialRead({...p,...diff},ball,10),null);
});

import {clearGate} from './match/continuity.mjs';
test('V12 · apoyo temprano, disputa y llegada de un segundo limpiador',()=>{
  const a={x:45,y:18,vx:1,skill:{ruck:14},profile:{balance:14},load:.12};
  const c=()=>({mark:{x:45,y:18},p:a,secured:1});
  const open=c(),heavy=c(),late=c();
  for(let tick=0;tick<9;tick++){
    clearGate(open,[a],[],1,.64);
    clearGate(heavy,[a],[a,a],1,.64);
    clearGate(late,tick<4?[a]:[a,a],[a,a],1,.64);
  }
  assert.equal(open.cleared,1);
  assert.ok(heavy.cleared<late.cleared&&late.cleared<1);
});
