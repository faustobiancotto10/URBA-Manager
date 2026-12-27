import {test} from 'node:test';
import assert from 'node:assert/strict';
import {closeRound,initialClubs,nextMembership,renewClubs} from './club/evolution.mjs';
import {withClubs,financeAction,financeReadModel,settleFinances} from './club/finances.mjs';
import {matchCrowd,motivation,summaryLift} from './club/support.mjs';
import {makeEdition} from './competition/catalog.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {createPlayerCycle,preparePlayerFixture,playRivalRound} from './players/cycle.mjs';
import {BALANCED_XV} from './match/spatial-laws.mjs';

const sc='urba-san-cirano-first',cuba='urba-cuba-first',date='2027-03-08';
const fresh=()=>withClubs({revision:0},date,sc);
const fixture={fixtureId:'test-1',homeTeamId:sc,awayTeamId:cuba};
const round=(f,h,a)=>closeRound(f,[fixture],{rivalResults:{'test-1':{score:{[sc]:h,[cuba]:a}}}},[]);

test('A small club can lead the league after several seasons. No instant jump or retroactive dues',()=>{
  for(const initial of Object.values(initialClubs())){
    let c=initial;
    assert.equal(nextMembership(c,35).change,0);
    for(let i=0;i<60;i++){
      const n=nextMembership(c,100);
      assert.ok(n.count>c.count&&n.change<=Math.min(260,c.count*.035));
      c=n;
    }
    assert.ok(c.count>13000);
    assert.ok(nextMembership(c,10).count<c.count);
  }
  const s=fresh();
  s.finances.reputation=100;
  const later=settleFinances(s,date,'2032-03-01');
  const rows=later.finances.ledger;
  assert.equal(rows.findIndex(r=>r.count>13000)+1,54);
  assert.equal(rows.length,60);
  assert.equal(later.finances.clubs[cuba].count,13000);
  assert.equal(rows[0].count,financeReadModel(s,date).monthly.count);
  assert.equal(rows[0].amount,financeReadModel(s,date).monthly.net);
  assert.equal(rows.at(-1).dues,rows.at(-1).count*6000/100000);
  assert.equal(s.finances.clubs[sc].count,2500);
});

test('Barrial intake and expansion can be funded without a sponsor, with no duplicated setup or maintenance',()=>{
  const s=fresh(),first=financeAction(s,date,'STARTER');
  for(const {action,projectedNet} of financeReadModel(s,date).choices)
    assert.equal(financeReadModel(financeAction(s,date,action),date).monthly.net,projectedNet);
  assert.equal(first.finances.cash,1120);
  assert.equal(financeReadModel(first,date).intakeBonus,financeReadModel(s,date).intakeBonus+1);
  for(const invalid of ['STARTER','SCHOOL','CLOSE_SCHOOL'])
    assert.throws(()=>financeAction(first,date,invalid),/FINANCE_ACTION/);
  assert.throws(()=>financeAction(s,date,'EXPAND'),/FINANCE_ACTION/);
  const closed=financeAction(first,date,'CLOSE_STARTER');
  assert.equal(financeReadModel(closed,date).monthly.costs,145);
  const full=financeAction(s,date,'SCHOOL');
  const now=financeAction(first,date,'EXPAND');
  assert.equal(now.finances.cash,full.finances.cash);
  assert.deepEqual(financeReadModel(now,date).monthly,financeReadModel(full,date).monthly);
  const year3=settleFinances(first,date,'2030-03-01');
  assert.equal(year3.finances.cash,1225.54);
  const expanded=financeAction(year3,'2030-03-01','EXPAND');
  const result=settleFinances(expanded,'2030-03-01','2037-03-01').finances;
  assert.ok(result.ledger.every(r=>r.balance>=0));
  assert.equal(result.sponsorUsed,false);
  assert.equal(result.school,true);
});

test('Only a severe losing streak reduces turnout, morale and members. Recovery is gradual',()=>{
  let f=fresh().finances;
  const base=matchCrowd(f,fixture);
  for(let i=0;i<3;i++)f=round(f,7,29);
  assert.deepEqual(matchCrowd(f,fixture),base);
  assert.equal(f.clubs[sc].slump,0);
  for(let n=1;n<=3;n++){
    f=round(f,0,14);
    assert.equal(f.clubs[sc].slump,n);
    assert.equal(f.clubs[cuba].slump,0);
    assert.ok(matchCrowd(f,fixture).local<base.local);
    assert.ok(motivation(f,sc,false)<0);
    assert.ok(nextMembership(f.clubs[sc],100).change<0);
  }
  assert.equal(renewClubs(f).clubs[sc].slump,0);
  f=round(f,21,21);
  assert.equal(f.clubs[sc].losses,0);
  assert.equal(f.clubs[sc].slump,2);
  f=round(f,19,12);
  assert.equal(f.clubs[sc].slump,0);
  assert.ok(motivation(f,sc,true)>0);
});

test('Crowds depend on both member rolls. Attendance never exceeds the host roll, including a large away following',()=>{
  const f=fresh().finances;
  for(const match of makeEdition({mode:TOP14_SQUADS}).fixtures){
    const c=matchCrowd(f,match);
    assert.equal(c.total,c.local+c.visitors);
    assert.ok(c.local>c.visitors&&c.visitors>0&&c.total<f.clubs[match.homeTeamId].count);
    assert.deepEqual(matchCrowd(f,match),c);
  }
  const prior=matchCrowd(f,fixture);
  f.clubs[sc].count*=2;
  assert.ok(matchCrowd(f,fixture).total>prior.total);
  f.clubs[cuba].count=2500;
  assert.ok(matchCrowd(f,fixture).visitors<prior.visitors);
});

test('Legacy snapshots are unchanged. Home motivation only affects the match, for either manager and for summary fixtures',async()=>{
  const e=makeEdition({mode:TOP14_SQUADS}),f=e.fixtures[0];
  const cycle=await createPlayerCycle(e);
  const old=withClubs(cycle,date,f.awayTeamId,false);
  const state=withClubs(old,date,f.awayTeamId);
  assert.equal(matchCrowd(old.finances,f),null);
  assert.equal(old.finances.supportFrom,undefined);
  const prepare=s=>preparePlayerFixture(s,e,f.fixtureId,{teamId:f.awayTeamId,phaseModel:BALANCED_XV,penalty:'AUTO'}).match.input.snapshots;
  const before=prepare(old),after=prepare(state);
  assert.deepEqual(before,prepare(cycle));
  after.forEach(({teamId,attributes:a},i)=>{
    const b=before[i].attributes;
    if(teamId===f.homeTeamId)assert.ok(a.carry>b.carry&&a.defense>b.defense);
    else assert.deepEqual(a,b);
    assert.equal(a.goalKicking,b.goalKicking);
  });
  assert.deepEqual(cycle.players,state.players);
  const next=await playRivalRound(state,e,1,f.awayTeamId);
  assert.equal(Object.keys(next.rivalResults).length,6);
  for(const r of Object.values(next.rivalResults))
    assert.deepEqual(r.crowd,matchCrowd(state.finances,e.fixtures.find(m=>m.fixtureId===r.fixtureId)));
});

test('Equal summary squads gain about five percentage points at home, without stacking the legacy bonus',()=>{
  const f=fresh().finances;
  assert.equal(summaryLift({},sc,true),.035);
  assert.equal(summaryLift(f,cuba,false),0);
  // Exact distribution for 11 try opportunities and 5 penalty attempts.
  function distribution(p){
    let d=new Map([[0,1]]);
    for(let i=0;i<16;i++){
      const next=new Map(),outcomes=i<11?[[0,1-p],[5,p*.32],[7,p*.68]]:[[0,.71],[3,.29]];
      for(const [score,mass] of d)for(const [add,chance] of outcomes)
        next.set(score+add,(next.get(score+add)??0)+mass*chance);
      d=next;
    }
    return d;
  }
  const away=distribution(.34);
  function wins(home){
    let win=0;
    for(const [a,p] of home)for(const [b,q] of away)if(a>b)win+=p*q;
    return win;
  }
  const gain=wins(distribution(.34+summaryLift(f,sc,true)))-wins(away);
  assert.ok(gain>.04&&gain<.06);
});
