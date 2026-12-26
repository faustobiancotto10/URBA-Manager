import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition,seasonDays} from './competition/catalog.mjs';
import {TOP14_SQUADS,squads} from './competition/top14-squads.mjs';
import {newSociety,grades,rateRound,nextRatings,teamForm,ranges} from './club/society.mjs';
import {withSociety,financeAction,financeReadModel,settleFinances} from './club/finances.mjs';
import {MANIFEST,createCareerInitial,transition,createVerifier} from './career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
const team='urba-san-cirano-first',universeId='socios';
const options={mode:TOP14_SQUADS,universeId,season:2027},e=makeEdition(options);
const players=Object.fromEntries(e.clubs.flatMap(c=>c.players.map(p=>[p.playerId,{...p,teamId:c.teamId}])));
const march='2027-03-08',april='2027-04-08';
const state=withSociety({revision:0,players},march,team,1);

test('14 opening rosters, gradual monthly movement, dues, loss and idempotent ledger',()=>{
 const {teams}=state.finances.society;
 assert.equal(Object.keys(teams).length,14);
 for(const club of e.clubs){
  const t=teams[club.teamId], [min,max]=ranges[club.teamId.slice(5,-6)];
  assert.equal(t.count,(max+min)/2);
  assert.equal(t.overall,squads[club.teamId].overall);
 }
 assert.equal(teams['urba-cuba-first'].count,13000);
 assert.equal(teams[team].count,2500);
 for(const action of ['SPONSOR','COMMUNITY','SCHOOL']){
  const signed=financeAction(state,march,action);
  const before=financeReadModel(signed,march),s=settleFinances(signed,march,april);
  const after=financeReadModel(s,april),local=after.social.teams[team];
  assert.equal(before.social.teams[team].count,2500);
  assert.equal(before.social.teams[team].forecast,local.count);
  assert.ok(Math.abs(local.change)<=15);
  assert.ok(action==='SPONSOR'?local.change<0:local.change>0);
  assert.equal(Math.round(before.monthly.dues*100000),local.count*6000);
  assert.equal(after.ledger.at(-1).members,local.count);
  assert.equal(after.cash,Math.round((before.cash+before.monthly.net)*100000)/100000);
  assert.deepEqual(settleFinances(s,march,april),s);
  assert.deepEqual(settleFinances(s,april,'2028-03-01'),settleFinances(signed,march,'2028-03-01'));
 }
});
test('Ratings move slowly per match, rebalance per season and affect only future inputs',()=>{
 let s={...state,rivalResults:{},confirmed:{}};
 for(const f of e.fixtures){
  const h=f.homeTeamId,a=f.awayTeamId;
  s.rivalResults[f.fixtureId]={score:{[h]:h===team?35:12,[a]:a===team?35:12}};
 }
 for(let i=1;i<=26;i++)s=rateRound(s,e,i,[]);
 const t=s.finances.society.teams[team],grade=grades(t);
 assert.ok(grade.overall>78&&grade.overall<=78.52);
 const player=Object.values(players).find(p=>p.teamId===team);
 const f=nextRatings(s.finances,players);
 assert.equal(f.society.teams[team].overall,81);
 assert.equal(f.society.teams[team].form,0);
 assert.ok(teamForm(player,f.society).attributes.carry>player.attributes.carry);
 assert.equal(squads[team].overall,78);
 assert.equal(newSociety(s,team,1).teams[team].overall,78);
});
test('A real schedule with automatic rivals survives annual transition and cold verification',async()=>{
 let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({edition:options,managedTeamId:team,seed:'00112233445566778899aabbccddeeff',constraints:[]}));
 async function step(type,payload){
  const p=await prepareCommand({type,payload,expectedRevision:b.revision,universeId,commandId:'socios-'+b.revision});
  const d=await transition(b,p.command);assert.ok(d.accepted,JSON.stringify(d.reasonCodes));
  b=(await prepareNext(b,p,d,MANIFEST)).envelope;
 }
 await step('FINANCE_ACTION',{action:'COMMUNITY'});
 for(const [i,day] of seasonDays(e).entries()){
  const round=i+1,fixtureId=e.fixtures.find(f=>f.round===round&&[f.homeTeamId,f.awayTeamId].includes(team)).fixtureId;
  await step('PLAY',{fixtureId,tactic:'balanced',selection:null});
  await step('RIVALS',{round});
  await step('CLOSE_WEEK',{day:day+1,dispositions:[],clubManagement:true});
 }
 await step('NEXT_SEASON',{});
 const s=b.state.cycle;
 assert.equal(s.history[0].results.length,182);
 assert.ok(s.finances.society.teams[team].count>2500);
 assert.ok(Object.entries(s.finances.society.teams).some(([id,t])=>Math.abs(t.overall-squads[id].overall)>.52));
 assert.deepEqual((await createVerifier()(b)).envelope.state.cycle,s);
});
