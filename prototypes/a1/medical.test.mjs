import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCareerInitial,MANIFEST,transition,createVerifier} from './career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {seasonDays} from './competition/catalog.mjs';
import {CONSOLIDATED} from './match/spatial-laws.mjs';
import {preparePlayerFixture,teamTrainingAvailability} from './players/cycle.mjs';

const teamId='urba-san-cirano-first',universeId='medical-test';
const setup=i=>createCareerInitial({edition:{universeId,mode:TOP14_SQUADS},managedTeamId:teamId,seed:i.toString(16).padStart(32,'0'),constraints:[]});
const fixture=(e,r)=>e.fixtures.find(x=>x.round===r&&[x.homeTeamId,x.awayTeamId].includes(teamId));
const selection=t=>({starters:t.starters.map(p=>p.playerId),bench:t.bench.map(p=>p.playerId),launcher:10});
const own=p=>p.match.input.teams.find(t=>t.teamId===teamId);
const manage={teamId,phaseModel:CONSOLIDATED,medical:1,penalty:'AUTO'};

test('Medical exits are versioned, covered and do not override an earlier substitution',async()=>{
 const {state:{edition:e,cycle:s}}=await setup(0);
 const id=fixture(e,1).fixtureId;
 const team=own(preparePlayerFixture(s,e,id));
 for(const [i,days] of [[6,6],[21,1],[47,29],[113,73]]){
  const state={...s,seed:i.toString(16).padStart(32,'0')};
  const plan=options=>own(preparePlayerFixture(state,e,id,{...manage,selection:selection(team),...options})).plannedSubstitutions.find(c=>c.injury);
  const exit=plan({});
  assert.equal(exit.injury.days,days);
  assert.equal(plan({medical:undefined}),undefined);
  const minutes=team.bench.map(x=>x.playerId===exit.inPlayerId?1:0);
  assert.equal(plan({selection:{...selection(team),minutes}}),undefined);
 }
});
test('New Top 14 career keeps an injury after reload, does not train or field the injured player and can finish the next date',async()=>{
 let save=await initialEnvelope(MANIFEST,universeId,await setup(47));
 const e=save.state.edition;
 const step=async(type,payload)=>{
  const p=await prepareCommand({universeId,type,payload,expectedRevision:save.revision,commandId:'m-'+save.revision});
  const d=await transition(save,p.command);
  assert.ok(d.accepted,JSON.stringify(d.reasonCodes));
  save=(await prepareNext(save,p,d,MANIFEST)).envelope;
 };
 const hurt=teamId+'-x15';
 for(const round of [1,2]){
  const fixtureId=fixture(e,round).fixtureId,day=seasonDays(e)[round-1];
  const squad=selection(own(preparePlayerFixture(save.state.cycle,e,fixtureId)));
  if(round===2){
   assert.equal(squad.bench.length,7);
   assert.ok(![...squad.starters,...squad.bench].includes(hurt));
   assert.ok(teamTrainingAvailability(save.state.cycle,e,teamId).every(t=>t.players.find(x=>x.playerId===hurt).reason==='INJURY'));
  }
  await step('PLAY',{fixtureId,tactic:'balanced',penalty:'AUTO',phaseModel:CONSOLIDATED,medical:1,selection:squad});
  const s=save.state.cycle;
  assert.equal(s.players[hurt].injury.days,29);
  if(round===2)assert.equal(s.confirmed[fixtureId].exposure[hurt].ms,0);
  await step('RIVALS',{round});
  await step('CLOSE_WEEK',{day:day+1,dispositions:[]});
 }
 const loaded=await createVerifier()(JSON.parse(JSON.stringify(save)));
 assert.deepEqual(loaded.envelope.state.cycle.players[hurt],save.state.cycle.players[hurt]);
});
test('Fitness clearance is inclusive on match day and forecasting does not heal the saved squad',async()=>{
 const {state:{edition:e,cycle:s}}=await setup(21);
 const id=fixture(e,1).fixtureId,day=seasonDays(e)[0];
 const hurt=teamId+'-x15';
 for(const until of [day+1,day]){
  const before=structuredClone(s);
  before.players[hurt].injury={kind:'Contractura',days:until,until};
  const team=own(preparePlayerFixture(before,e,id));
  assert.equal(team.bench.length,until===day?8:7);
  assert.equal(team.starters.some(p=>p.playerId===hurt),until===day);
  assert.equal(before.players[hurt].injury.until,until);
 }
});
