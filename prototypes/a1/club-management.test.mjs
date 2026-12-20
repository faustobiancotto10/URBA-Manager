import assert from 'node:assert/strict';
import {test} from 'node:test';
import {academyReadModel} from './players/academy.mjs';
import {financeAction,financeReadModel,settleFinances} from './club/finances.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {seasonDays,TOP14} from './competition/catalog.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {matchTimeline} from './playable/replay.mjs';

test('replay advances through every minute and preserves decisive events in order',()=>{
  const frame=(period,seconds,type,extra={})=>({period,clockMs:seconds*1000,events:[{type,...extra}]});
  const frames=[frame(1,0,'RESTART',{kind:'KICKOFF'}),frame(1,399,'BOX_KICK'),
    frame(1,399,'HIGH_BALL'),frame(1,2400,'PERIOD_END'),frame(2,0,'RESTART',{kind:'KICKOFF'}),
    frame(2,2050,'SCORE'),frame(2,2400,'PERIOD_END'),frame(2,2400,'MATCH_END')];
  const {timeline,half}=matchTimeline(frames);
  assert.deepEqual([...new Set(timeline.map(step=>step.minute))],Array.from({length:80},(_,i)=>i+1));
  assert.equal(timeline[half].minute,40);
  assert.equal(timeline[half+1].minute,41);
  assert.equal(timeline.at(-1).index,frames.length-1);
  for(const type of ['BOX_KICK','HIGH_BALL','SCORE'])assert.ok(timeline.some(step=>frames[step.index].events[0].type===type));
  assert.ok(timeline.every((step,i)=>i===0||step.index>=timeline[i-1].index));
});

test('finance options have recurring effects and block duplicate or unaffordable decisions',()=>{
  const starting={revision:0};
  const first='2027-03-13',last='2027-06-01';
  const school=financeAction(starting,first,'SCHOOL');
  const sponsor=financeAction(school,first,'SPONSOR');
  assert.equal(school.finances.cash,760);
  assert.equal(school.finances.reputation,47);
  assert.ok(financeReadModel(sponsor,first).monthly.net>financeReadModel(school,first).monthly.net);
  assert.throws(()=>financeAction(sponsor,first,'SPONSOR'),/FINANCE_ACTION/);
  assert.throws(()=>financeAction({...school,finances:{...school.finances,cash:0}},first,'FACILITIES'),/FINANCE_CASH/);
  const settled=settleFinances(school,first,last);
  assert.deepEqual(settled.finances.ledger.filter(row=>row.action==='MONTH').map(row=>row.month),['2027-04','2027-05','2027-06']);
  assert.ok(settled.finances.cash<760);
  assert.equal(settleFinances(settled,last,last),settled);
  const closed=financeAction(settled,last,'CLOSE_SCHOOL');
  assert.equal(financeReadModel(closed,last).monthly.costs,145);
});

test('academy levels are separate, school improves new intake, and club decisions replay from storage',async()=>{
  const universeId='club-management-test',managedTeamId='urba-san-cirano-first';
  let save=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({
    edition:{mode:TOP14,universeId},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[]
  }));
  const e=save.state.edition;
  const issue=(type,payload)=>({universeId,type,payload,expectedRevision:save.revision,commandId:'command-'+save.revision});
  async function step(type,payload){
    const prepared=await prepareCommand(issue(type,payload));
    const decision=await transition(save,prepared.command);
    assert.equal(decision.accepted,true,decision.reasonCodes?.join(','));
    save=(await prepareNext(save,prepared,decision,MANIFEST)).envelope;
  }
  const group=level=>academyReadModel(save.state.cycle,e,managedTeamId,level);
  const intake=await transition(save,issue('ACADEMY_INTAKE',{}));
  const withoutSchool=intake.state.cycle.youthGroups.M15.players.find(p=>p.playerId===intake.state.cycle.youthGroups.M15.lastIntake.playerId);
  await step('FINANCE_ACTION',{action:'SCHOOL'});
  await step('ACADEMY_INTAKE',{});
  const withSchool=group('M15').players.find(p=>p.playerId===group('M15').lastIntake.playerId);
  assert.ok(withSchool.attributes.kicking>withoutSchool.attributes.kicking);
  assert.deepEqual((await transition(save,issue('ACADEMY_INTAKE',{}))).reasonCodes,['ACADEMY_INTAKE']);
  for(const level of ['M15','M16','M17','M19']){
    await step('ACADEMY_PLAY',{round:1,level,focus:'DEFENSE'});
    assert.equal(group(level).results.length,1);
    assert.deepEqual((await transition(save,issue('ACADEMY_PLAY',{round:1,level,focus:'DEFENSE'}))).reasonCodes,['ACADEMY_FIXTURE']);
  }
  const candidate=group('M17').players[0];
  const senior=Object.values(save.state.cycle.players).find(p=>p.teamId===managedTeamId&&p.position===candidate.position);
  assert.deepEqual((await transition(save,issue('ACADEMY_PROMOTE',{prospectId:candidate.playerId,replacesId:senior.playerId}))).reasonCodes,['ACADEMY_PROMOTION']);
  for(const [index,day] of seasonDays(e).slice(0,3).entries()){
    const dispositions=e.fixtures.filter(f=>f.round===index+1).map(f=>({fixtureId:f.fixtureId,status:'NOT_PLAYED',reason:'Test closure'}));
    await step('CLOSE_WEEK',{day:day+1,dispositions,clubManagement:true});
  }
  const f=save.state.cycle.finances;
  assert.equal(f.month,'2027-04');
  assert.equal(f.ledger.filter(row=>row.action==='MONTH').length,1);
  assert.ok(f.cash<760);
  const verified=await createVerifier()(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(verified.envelope.state.cycle.youthGroups,save.state.cycle.youthGroups);
  assert.deepEqual(verified.envelope.state.cycle.finances,save.state.cycle.finances);
});
