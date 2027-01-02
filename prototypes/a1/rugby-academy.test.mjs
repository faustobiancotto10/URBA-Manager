import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeEdition,buildMatch,TOP14,TOP14_RATED,seasonDays,validateEdition} from './competition/catalog.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {simulateMatch} from './match/engine.mjs';
import {academyLeague,setYouthPath} from './players/academy-league.mjs';
import {urbaForm} from './competition/urba-ratings.mjs';
import {matchHighlights} from './playable/replay.mjs';
import {academyReadModel,settleM19} from './players/academy.mjs';
import {preparePlayerFixture} from './players/cycle.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {BREAKAWAY_PHASE_MODEL,RUGBY_PHASE_MODEL,validateSportLog} from './sport-validation.mjs';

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

test('2024–2026 results seed new Top 14 careers without changing the old catalog',()=>{
  const edition=validateEdition(makeEdition({mode:TOP14_RATED}));
  const legacy=validateEdition(makeEdition({mode:TOP14}));
  const rated=id=>edition.clubs.find(club=>club.teamId==='urba-'+id+'-first');
  assert.ok(rated('newman').strength>rated('san-cirano').strength);
  assert.equal(legacy.clubs.find(club=>club.teamId==='urba-casi-first').strength,-3);
  for(const {teamId} of edition.clubs){
    assert.deepEqual(urbaForm(teamId).map(row=>row[0]),[2024,2025,2026]);
    for(const category of ['M15','M16','M17','M19']){
      const years=urbaForm(teamId,category).map(row=>row[0]);
      assert.deepEqual(years,teamId==='urba-atletico-del-rosario-first'?[]:[2024,2025,2026]);
    }
  }
});

test('juvenile paths change results and development without rewriting earlier rounds',()=>{
  const edition=makeEdition({mode:TOP14_RATED});
  const teamId='urba-sic-first';
  const baseline={seed,day:0,revision:0,players:{}};
  const read=(state,level='M17',club=teamId)=>academyLeague(state,edition,club,level,academyReadModel(state,edition,club,level),true);
  const results=setYouthPath(baseline,'M17','RESULTS');
  const development=setYouthPath(baseline,'M17','DEVELOPMENT');
  const after=seasonDays(edition)[2]+1;
  const a=read({...results,day:after}).squads;
  const b=read({...development,day:after}).squads;
  assert.deepEqual(Object.keys(a),['A','B','C','D']);
  assert.deepEqual(Object.keys(read(baseline,'M17','urba-san-cirano-first').squads),['A','B']);
  assert.deepEqual(Object.keys(read(baseline,'M19','urba-san-cirano-first').squads),['A','B','C']);
  for(const letter of Object.keys(a)){
    assert.ok(a[letter].results[0].score>=b[letter].results[0].score);
    assert.ok(b[letter].players[0].attributes.passing>a[letter].players[0].attributes.passing);
    assert.equal(a[letter].table.reduce((sum,row)=>sum+row.difference,0),0);
  }
  const switched=setYouthPath({...development,day:after},'M17','RESULTS');
  assert.deepEqual(read(switched).squads,b);
});

test('a logged breakaway has a playable highlight from before the run',async()=>{
  const edition=makeEdition({universeId:'rugby-test',mode:TOP14_RATED});
  const match=buildMatch(edition,edition.fixtures[0].fixtureId,seed);
  match.input.phaseModel=match.pins.phaseModel=BREAKAWAY_PHASE_MODEL;
  match.input.penaltyPlan={teamId:match.pins.homeTeamId,choice:'AUTO'};
  for(const tactic of Object.values(match.tactics))tactic.width=.9;
  const game=await simulateMatch(match);
  assert.equal(game.status,'COMPLETED');
  const frames=game.events.map(event=>({
    x:event.fieldAfter.x,fromX:event.fieldBefore.x,period:event.period,clockMs:event.clockMs,
    events:[{type:event.type,teamId:event.teamId,actorIds:event.actorIds,...event.payload}]
  }));
  const highlights=matchHighlights(frames);
  const run=highlights.find(item=>item.title.startsWith('Escapada de '));
  assert.ok(run,'the fixed fixture has a long carry ending in a try');
  assert.equal(frames[run.index].events[0].kind,'TRY');
  assert.equal(frames[run.index+1].events[0].type,'CONVERSION_ATTEMPT');
  assert.ok(run.end>run.index);
  assert.ok(run.start<run.end-1);
  assert.ok(highlights.filter(item=>item.group==='break').length<=4);
  assert.ok(highlights.filter(item=>item.group==='steal').length<=2);
  assert.equal(highlights.filter(item=>frames[item.index].events[0].kind==='TRY').length,
    game.events.filter(event=>event.type==='SCORE'&&event.payload.kind==='TRY').length);
});

test('M19 A recupera huecos históricos una sola vez, conserva actas y respeta la fecha libre',async()=>{
  const edition=makeEdition({clubCount:3}),teamId=edition.clubs[0].teamId;
  const state={seed,universeId:edition.universeId,day:seasonDays(edition).at(-1)+1,revision:10,players:{}};
  const first=await settleM19(state,edition,teamId);
  const own=edition.fixtures.filter(f=>[f.homeTeamId,f.awayTeamId].includes(teamId));
  assert.deepEqual(first.academy.results.map(r=>r.round),own.map(f=>f.round));
  const existing=first.academy.results[1];
  const legacy={...state,academy:{...first.academy,players:academyReadModel(state,edition,teamId).players,
    results:[existing]}};
  const recovered=await settleM19(legacy,edition,teamId);
  assert.equal(recovered.academy.results.length,own.length);
  assert.deepEqual(recovered.academy.results[1],existing);
  assert.equal(await settleM19(recovered,edition,teamId),recovered);
  assert.equal(recovered.revision,state.revision);
});
