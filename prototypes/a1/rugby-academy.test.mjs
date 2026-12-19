import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeEdition,buildMatch,TOP14,seasonDays} from './competition/catalog.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {simulateMatch} from './match/engine.mjs';
import {academyReadModel} from './players/academy.mjs';
import {preparePlayerFixture} from './players/cycle.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {RUGBY_PHASE_MODEL,validateSportLog} from './sport-validation.mjs';

const seed='00112233445566778899aabbccddeeff';

test('enhanced rugby logs resolve air contests, penalties and passing through contact',async()=>{
  const edition=makeEdition({universeId:'rugby-test',mode:TOP14});
  const match=buildMatch(edition,edition.fixtures[0].fixtureId,seed);
  match.input.phaseModel=match.pins.phaseModel=RUGBY_PHASE_MODEL;
  match.input.penaltyPlan={teamId:match.pins.homeTeamId,choice:'GOAL'};
  const game=await simulateMatch(match);
  assert.equal(game.status,'COMPLETED');
  assert.equal((await simulateMatch(match)).logHash,game.logHash);
  for(const type of ['BOX_KICK','GOAL_ATTEMPT','CONVERSION_ATTEMPT','OFFLOAD']){
    assert.ok(game.events.some(event=>event.type===type),type);
  }
  assert.ok(game.events.some(event=>event.type==='TACKLE'&&event.payload.outcome==='DOMINANT'));
  assert.ok(game.events.some(event=>event.type==='HIGH_BALL'&&event.payload.outcome==='REGAINED'));
  assert.ok(game.events.some(event=>event.type==='HIGH_BALL'&&event.payload.outcome==='RECEIVED'));
  const bad=structuredClone(game.events);
  const highBall=bad.find(event=>event.type==='HIGH_BALL');
  highBall.payload.contenderId=highBall.payload.winnerId;
  assert.throws(()=>validateSportLog(match.input,match.pins,game,bad),/HIGH_BALL_PAYLOAD/);
  match.input.penaltyPlan.choice='TOUCH';
  const touch=await simulateMatch(match);
  assert.ok(touch.events.some(event=>event.type==='PENALTY_TOUCH'&&event.teamId===match.pins.homeTeamId));
  assert.ok(touch.events.some((event,index)=>event.type==='LINEOUT'&&touch.events[index-1]?.type==='PENALTY_TOUCH'&&event.payload.feedTeamId===touch.events[index-1].teamId));
  match.input.penaltyPlan.choice='TAP';
  const tap=await simulateMatch(match);
  const decisions=tap.events.filter(event=>event.type==='PENALTY_DECISION'&&event.teamId===match.pins.homeTeamId);
  assert.ok(decisions.length&&decisions.every(event=>event.payload.choice==='TAP'));
});

test('M19 is saved, develops players, and promotes an eligible player into a selectable XV',async()=>{
  const universeId='academy-test',managedTeamId='urba-san-cirano-first';
  let save=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({edition:{mode:TOP14,universeId},seed,constraints:[],managedTeamId}));
  const edition=save.state.edition;
  const days=seasonDays(edition);
  const view=()=>academyReadModel(save.state.cycle,edition,managedTeamId);
  const issue=(type,payload)=>({universeId,type,payload,expectedRevision:save.revision,commandId:'cmd-'+save.revision});
  async function step(type,payload){
    const prepared=await prepareCommand(issue(type,payload));
    const decision=await transition(save,prepared.command);
    assert.equal(decision.accepted,true,decision.reasonCodes?.join(','));
    save=(await prepareNext(save,prepared,decision,MANIFEST)).envelope;
  }
  const fixture=round=>edition.fixtures.find(row=>row.round===round&&[row.homeTeamId,row.awayTeamId].includes(managedTeamId));
  assert.equal(view().players.length,15);
  const original=view().players.find(player=>player.age===18);
  await step('ACADEMY_PLAY',{round:1,focus:'SKILLS'});
  assert.deepEqual((await transition(save,issue('ACADEMY_PLAY',{round:1,focus:'SKILLS'}))).reasonCodes,['ACADEMY_FIXTURE']);
  await step('PLAY',{fixtureId:fixture(1).fixtureId});
  await step('RIVALS',{round:1});
  await step('CLOSE_WEEK',{day:days[0]+1,dispositions:[]});
  await step('ACADEMY_PLAY',{round:2,focus:'DEFENSE'});
  const group=view(),prospect=group.players.find(player=>player.playerId===original.playerId);
  assert.equal(prospect.appearances,2);
  assert.ok(prospect.attributes.passing>original.attributes.passing&&prospect.attributes.defense>original.attributes.defense);
  assert.equal(group.results.length,2);
  const replacesId=prospect.replacements[0];
  const underage=group.players.find(player=>player.age===17);
  assert.deepEqual((await transition(save,issue('ACADEMY_PROMOTE',{prospectId:underage.playerId,replacesId}))).reasonCodes,['ACADEMY_PROMOTION']);
  await step('ACADEMY_PROMOTE',{prospectId:prospect.playerId,replacesId});
  assert.equal(view().players.find(player=>player.playerId===prospect.playerId).promoted,true);
  assert.equal(save.state.cycle.players[replacesId],undefined);
  assert.equal(Object.values(save.state.cycle.players).filter(player=>player.teamId===managedTeamId).length,23);
  const fixtureId=fixture(2).fixtureId;
  const {match}=preparePlayerFixture(save.state.cycle,edition,fixtureId);
  const team=match.input.teams.find(row=>row.teamId===managedTeamId);
  const starters=team.starters.map(row=>row.playerId),bench=team.bench.map(row=>row.playerId);
  if(bench.includes(prospect.playerId)){
    const index=bench.indexOf(prospect.playerId);
    [starters[prospect.position-1],bench[index]]=[bench[index],starters[prospect.position-1]];
  }
  assert.equal(starters[prospect.position-1],prospect.playerId);
  await step('PLAY',{fixtureId,selection:{starters,bench},tactic:'territory',phaseModel:RUGBY_PHASE_MODEL,penalty:'AUTO'});
  assert.ok(save.state.cycle.players[prospect.playerId].matchMs>0);
  assert.ok(save.state.cycle.confirmed[fixture(1).fixtureId].pinned.input.snapshots.some(row=>row.playerId===replacesId));
  const cold=await createVerifier()(JSON.parse(JSON.stringify(save)));
  assert.equal(cold.totals.results.filter(row=>row.detail==='FULL').length,2);
  assert.deepEqual(cold.envelope.state.cycle.academy,save.state.cycle.academy);
});
