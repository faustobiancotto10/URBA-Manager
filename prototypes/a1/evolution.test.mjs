import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialClubs,legacyMembership,closeRound,renewClubs,clubSummary} from './club/evolution.mjs';
import {withClubs,settleFinances,financeAction,financeReadModel,ARS_PER_UNIT} from './club/finances.mjs';
import {TOP14_SQUADS,squads} from './competition/top14-squads.mjs';
import {makeEdition} from './competition/catalog.mjs';
import {createPlayerCycle,preparePlayerFixture} from './players/cycle.mjs';

const id='urba-san-cirano-first',other='urba-newman-first',first='2027-03-08';
const fresh=()=>withClubs({revision:0},first,id);

test('Legacy replay · all 14 initial membership figures and grades, bounded convergence on growth and decline',()=>{
 const clubs=initialClubs();
 assert.equal(Object.keys(clubs).length,14);
 const counts={cuba:13000,casi:11000,sic:10000,'belgrano-athletic':9000,'atletico-del-rosario':8500,
  'regatas-bella-vista':5750,newman:5250,'la-plata':4750,alumni:4250,'hindu-club':4000,
  'buenos-aires-crc':3500,'los-tilos':3000,'san-luis-2':2700,'san-cirano':2500};
 for(const [key,base] of Object.entries(counts)){
  const team='urba-'+key+'-first';
  let c=clubs[team];
  assert.equal(c.count,base);
  assert.equal(c.overall,squads[team].overall);
  assert.equal(legacyMembership(c,35).change,0);
  for(const rep of [100,0]){
   for(let i=0;i<180;i++){
    const next=legacyMembership(c,rep);
    assert.ok(Math.abs(next.change)<=c.count*.006);
    assert.ok(rep?next.change>=0:next.change<=0);
    c=next;
   }
   assert.equal(c.count,Math.round(base*(rep?1.26:.86)));
  }
 }
});

test('One monthly dues entry, forecast equals cash impact, no retroactive charges or repeated collection',()=>{
 const legacy=settleFinances({revision:3},first,'2027-05-08');
 const from='2027-05-08';
 const s=financeAction(withClubs(legacy,from,id),from,'COMMUNITY');
 const v=financeReadModel(s,from);
 assert.equal(v.clubs[id].count,2500);
 assert.equal(v.monthly.count,2504);
 assert.equal(v.monthly.dues*ARS_PER_UNIT,15024000);
 const settled=settleFinances(s,from,'2027-06-01');
 assert.deepEqual(settled.finances.ledger.slice(0,2),legacy.finances.ledger);
 assert.equal(settled.finances.ledger.at(-1).amount,v.monthly.net);
 assert.equal(settled.finances.ledger.at(-1).count,2504);
 assert.equal(settleFinances(settled,from,'2027-06-30'),settled);
 const year=settleFinances(s,from,'2028-05-01');
 assert.equal(year.finances.ledger.filter(x=>x.count).length,12);
 assert.ok(year.finances.clubs[id].count>2504);
 assert.equal(year.finances.clubs[other].count,5250);
 assert.ok(year.finances.ledger.every(x=>!x.count||x.dues===x.count*6000/ARS_PER_UNIT));
});

test('Only played matches move form, one midseason point at most, larger annual adjustment and reset',()=>{
 let f=fresh().finances;
 const fixture={homeTeamId:id,awayTeamId:other,fixtureId:'f'};
 const state={rivalResults:{},confirmed:{}};
 assert.deepEqual(closeRound(f,[fixture],state,[]),f);
 const events=[{fixtureId:'f',type:'SCORE',teamId:id,payload:{points:5}}];
 state.confirmed.f={};
 for(let i=1;i<=26;i++){
  f=closeRound(f,[fixture],state,events);
  assert.equal(f.clubs[id].overall,i<13?78:79);
  assert.equal(f.clubs[other].overall,i<13?95:94);
 }
 assert.ok(f.reputation>35);
 const result=renewClubs(f),summary=clubSummary(result);
 assert.equal(summary[id].overall,81);
 assert.equal(summary[id].forwards,83);
 assert.equal(summary[other].overall,92);
 assert.equal(summary[other].backs,93);
 assert.equal(result.clubs[id].played,0);
 assert.equal(result.clubs[id].form,0);
 assert.deepEqual(result.clubs[id].count,f.clubs[id].count);
 assert.equal(renewClubs(result).clubs[id].overall,81);
});

test('Rating changes affect match snapshots without altering the roster or the immutable catalog',async()=>{
 const e=makeEdition({mode:TOP14_SQUADS,universeId:'club-evolution'});
 const s=withClubs(await createPlayerCycle(e),first,id);
 const fixture=e.fixtures.find(x=>[x.homeTeamId,x.awayTeamId].includes(id));
 const get=x=>preparePlayerFixture(x,e,fixture.fixtureId).match.input.snapshots;
 const before=get(s);
 const updated=structuredClone(s);
 updated.finances.clubs[id].overall+=2;
 const after=get(updated);
 assert.ok(after.some((p,i)=>p.attributes.carry>before[i].attributes.carry));
 assert.deepEqual(updated.players,s.players);
 assert.equal(squads[id].overall,78);
});

test('New season keeps social history, applies rival form and replays identical ratings and cash',async()=>{
 const {createCareerInitial,createVerifier,transition,MANIFEST}=await import('./career/career.mjs');
 const {initialEnvelope,prepareCommand,prepareNext}=await import('./persistence/envelope.mjs');
 const {seasonDays}=await import('./competition/catalog.mjs');
 const universeId='clubs-across-seasons';
 let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({
  edition:{universeId,mode:TOP14_SQUADS},managedTeamId:id,seed:'00000000000000000000000000000012',constraints:[]
 }));
 async function step(type,payload){
  const p=await prepareCommand({universeId,type,payload,expectedRevision:b.revision,commandId:'cmd-'+b.revision});
  const decision=await transition(b,p.command);
  assert.ok(decision.accepted,JSON.stringify(decision.reasonCodes));
  b=(await prepareNext(b,p,decision,MANIFEST)).envelope;
 }
 await step('FINANCE_ACTION',{action:'COMMUNITY'});
 const e=b.state.edition;
 // Use a played round to check detailed and short results take the same path.
 const fixtureId=e.fixtures.find(x=>[x.homeTeamId,x.awayTeamId].includes(id)).fixtureId;
 await step('PLAY',{fixtureId});
 await step('RIVALS',{round:1});
 assert.deepEqual(b.state.cycle.finances.ledger.filter(r=>r.action==='MATCHDAY').map(r=>r.fixtureId),[fixtureId]);
 await step('CLOSE_WEEK',{day:6,dispositions:[],clubManagement:true});
 assert.ok(Object.values(b.state.cycle.finances.clubs).every(c=>c.played===1));
 for(const [i,day] of seasonDays(e).entries()){
  if(i===0)continue;
  const dispositions=e.fixtures.filter(f=>f.round===i+1).map(f=>({fixtureId:f.fixtureId,status:'NOT_PLAYED',reason:'Calendar only'}));
  await step('CLOSE_WEEK',{day:day+1,dispositions,clubManagement:true});
 }
 await step('NEXT_SEASON',{});
 const f=b.state.cycle.finances;
 assert.equal(f.ledger.filter(r=>r.count).length,12);
 assert.ok(f.clubs[id].count>2500);
 assert.equal(f.clubs[id].overall,78);
 assert.ok(Object.values(f.clubs).every(c=>c.played===0));
 const verified=await createVerifier()(JSON.parse(JSON.stringify(b)));
 assert.deepEqual(verified.envelope.state.cycle.finances,f);
});
