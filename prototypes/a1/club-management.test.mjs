import assert from 'node:assert/strict';
import {test} from 'node:test';
import {academyReadModel} from './players/academy.mjs';
import {financeAction,financeReadModel,settleFinances} from './club/finances.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {seasonDays,TOP14} from './competition/catalog.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {matchHighlights,matchClock,replayTimeline,replayCue,scoringTry} from './playable/replay.mjs';

test('a routine box kick is omitted and the try clip includes buildup and conversion',()=>{
  const frame=(period,seconds,type,extra={})=>({period,clockMs:seconds*1000,x:5300,fromX:5000,events:[{type,...extra}]});
  const frames=[frame(1,0,'RESTART',{kind:'KICKOFF'}),frame(1,399,'BOX_KICK'),
    frame(1,399,'HIGH_BALL'),frame(1,2400,'PERIOD_END'),frame(2,0,'RESTART',{kind:'KICKOFF'}),
    frame(2,29,'PASS',{pattern:'WIDE',actorIds:['10','13']}),frame(2,34,'CARRY',{actorIds:['13']}),
    frame(2,34,'SCORE',{kind:'TRY',actorIds:['13']}),
    frame(2,34,'CONVERSION_ATTEMPT',{success:false,actorIds:['10']}),
    frame(2,35,'RESTART'),frame(2,2400,'MATCH_END')];
  const clips=matchHighlights(frames);
  assert.deepEqual(clips.map(({start,end})=>[start,end]),[[5,8]]);
  assert.equal(matchClock(frames[7]),'40:34');
  assert.ok(clips.every(({start,end})=>frames[start].period===frames[end].period));
});

test('classic replays keep the closing minutes and reveal the try only on the scoring event',()=>{
  const frame=(period,seconds,type,extra={})=>({
    period,clockMs:seconds*1000,x:5000,fromX:5000,events:[{type,...extra}]
  });
  const frames=[frame(1,0,'RESTART'),frame(1,2400,'PERIOD_END'),frame(2,0,'RESTART'),
    frame(2,1760,'BOX_KICK'),frame(2,1790,'CARRY'),
    frame(2,1800,'SCORE',{kind:'TRY',teamId:'home',points:5}),frame(2,1810,'CONVERSION_ATTEMPT'),
    frame(2,2160,'PASS'),frame(2,2340,'RUCK'),frame(2,2400,'PERIOD_END'),frame(2,2400,'MATCH_END')];
  const report={frames,teams:[{teamId:'home'},{teamId:'away'}]};
  const {timeline,halfIndex,endIndex}=replayTimeline(report);
  assert.deepEqual(timeline.filter(item=>!item.checkpoint).flatMap(({start,end})=>
    Array.from({length:end-start+1},(_,i)=>start+i)),frames.map((_,index)=>index));
  assert.equal(timeline[halfIndex].frameIndex,1);
  assert.equal(timeline[endIndex].frameIndex,10);
  assert.equal(timeline[endIndex-1].fast,true);
  assert.equal(scoringTry(frames,3,4),null);
  assert.equal(scoringTry(frames,4,5),'home');
  assert.equal(scoringTry(frames,5,6),null);
  assert.equal(replayCue(report,4).score.home,0);
  assert.equal(replayCue(report,5).score.home,5);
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
