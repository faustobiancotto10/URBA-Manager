import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition,validateEdition,TOP14,TOP14_RATED} from './competition/catalog.mjs';
import {TOP14_SQUADS,squads,squadPlayers,squadBias} from './competition/top14-squads.mjs';
import {createPlayerCycle,preparePlayerFixture} from './players/cycle.mjs';
import {CONSOLIDATED} from './match/spatial-laws.mjs';
import {playerName} from './playable/desk.mjs';

const e=makeEdition({mode:TOP14_SQUADS});
test('the game edition pins the supplied Top 14 grades, stars and positions',()=>{
  assert.deepEqual(Object.values(squads).map(t=>[t.forwards,t.backs,t.overall]),[
    [94,96,95],[89,91,90],[93,91,92],[90,90,90],[85,85,85],[87,86,87],[84,82,83],
    [80,76,78],[84,85,85],[82,80,81],[92,94,93],[85,85,85],[83,83,83],[83,82,82]
  ]);
  const players=Object.values(squadPlayers);
  assert.equal(players.length,322);
  assert.equal(new Set(players.map(p=>p.name)).size,322);
  for(const {slots} of Object.values(squads)){
    assert.equal(slots.length,23);
    assert.equal(new Set(slots.slice(15).map(s=>s.position)).size,8);
  }
  assert.deepEqual(players.filter(p=>p.provisional).map(p=>p.playerId),[
    'urba-los-tilos-first-x23',
    ...Array.from({length:8},(_,i)=>'urba-san-cirano-first-x'+(16+i))
  ]);
  assert.equal(players.filter(p=>p.candidate).length,4);
  assert.deepEqual(players.filter(p=>p.star).map(p=>[p.number,p.name]),[
    [10,'Gonzalo Gutiérrez Taboada'],[9,'Mateo Albanese'],[15,'Juan Akemeier'],
    [8,'Santiago Montagner'],[9,'Marcos Joseph'],[10,'Joaquín Tuculet'],
    [11,'Pedro Addiechi'],[15,'Francisco Calello'],[8,'Benito Ortiz de Rosas'],[5,'Santiago Canal']
  ]);
  assert.equal(squads['urba-newman-first'].slots[9].nickname,'Scooby');
  for(const p of players){
    assert.ok(p.name?.trim()&&!/pendiente/i.test(p.name));
    assert.notEqual(playerName(p.playerId),p.playerId);
    assert.equal(playerName(p.playerId),p.name);
  }
  assert.deepEqual(validateEdition(structuredClone(e)),e);
  for(const mode of [TOP14,TOP14_RATED]){
    const old=makeEdition({mode});
    assert.ok(old.clubs.every(c=>c.players.every(p=>!squadPlayers[p.playerId])));
    assert.deepEqual(validateEdition(structuredClone(old)),old);
  }
});
test('opening week fields all 322 slots in shirt order, with legal replacements on both lines',async()=>{
  const cycle=await createPlayerCycle(e);
  for(const fixture of e.fixtures.filter(f=>f.round===1)){
    const manager={teamId:fixture.homeTeamId,phaseModel:CONSOLIDATED,penalty:'GOAL'};
    const prepared=preparePlayerFixture(cycle,e,fixture.fixtureId,manager);
    assert.equal(prepared.status,'READY');
    for(const {teamId,starters,bench} of prepared.match.input.teams){
      const {slots}=squads[teamId];
      assert.deepEqual([...starters,...bench].map(p=>p.playerId),slots.map(p=>p.playerId));
      assert.deepEqual(bench.map(p=>p.eligiblePositions[0]),slots.slice(15).map(p=>p.position));
      assert.deepEqual(bench.slice(0,3).map(p=>p.eligiblePositions[0]),[2,1,3]);
      assert.ok(bench.slice(5).every(p=>p.eligiblePositions[0]>8));
      const team=e.clubs.find(t=>t.teamId===teamId);
      for(const [i,p] of team.players.entries()){
        const expected=12+squadBias(teamId,p.position)+(i+1)%4-1;
        const bonus=slots[i].star&&![9,10].includes(p.position)?3:0;
        assert.equal(p.attributes.carry,Math.min(19,expected+bonus));
      }
    }
  }
});
