import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalHash} from './deterministic.ts';
import {makeEdition} from './competition/catalog.mjs';
import {simulateMatch} from './match/engine.mjs';
import {validateSportSelection} from './sport-validation.mjs';
import {createPlayerCycle,makeTrainingWindow,applyTraining,restDay,playerReadModel,preparePlayerFixture,applyPlayerMatch,DOMAINS} from './players/cycle.mjs';
import {simulatePlayerWeeks} from './players/harness.mjs';
const e=makeEdition({clubCount:4}),plans=(focus,minutes=60)=>e.clubs.map(c=>({teamId:c.teamId,focus,minutes}));
const all=s=>Object.values(s.players),sum=(s,k)=>all(s).reduce((a,p)=>a+p[k],0);
const clone=x=>structuredClone(x);
test('synthetic adults, catalog unchanged, deterministic hidden potential and scoped read model',async()=>{
 const original=await canonicalHash(e),s=await createPlayerCycle(e),t=await createPlayerCycle(e);
 assert.deepEqual(s,t);assert.equal(all(s).length,92);assert.ok(all(s).every(p=>p.age>=18&&p.origin==='SYNTHETIC_ADULT'));
 const read=playerReadModel(s);assert.equal(read.length,92);assert.ok(!JSON.stringify(read).includes('potential'));assert.ok(!JSON.stringify(read).includes(s.seed));
 assert.equal(await canonicalHash(e),original);assert.throws(()=>{s.players[all(s)[0].playerId].attributes.carry=20},TypeError);
 const other=makeEdition({clubCount:4,universeId:'other'});assert.throws(()=>preparePlayerFixture(s,other,other.fixtures[0].fixtureId),/PLAYER_SCOPE/);
});
test('attendance is actual, not planned; absent gains nothing, conflicts and group specificity',async()=>{
 const s=await createPlayerCycle(e),w=makeTrainingWindow(s,e,1,plans('SCRUM')),n=await applyTraining(s,e,w);
 assert.equal(await applyTraining(n,e,w),n);assert.ok(sum(n,'trainingMinutes')>0);
 for(const a of w.attendance){
  const p=s.players[a.playerId],q=n.players[a.playerId];assert.equal(q.trainingMinutes,a.actualMinutes);
  if(a.actualMinutes===0){assert.deepEqual(q.attributes,p.attributes);assert.deepEqual(q.fatigue,p.fatigue)}
  assert.equal(q.attributes.passing,p.attributes.passing);
 }
 assert.ok(all(n).some(p=>p.attributes.ruck>s.players[p.playerId].attributes.ruck));
 assert.ok(all(n).filter(p=>p.position>8).every(p=>p.trainingMinutes===0));
 const altered=clone(w);altered.sessions[0].minutes++;
 await assert.rejects(applyTraining(n,e,altered),/IDEMPOTENCY_CONFLICT/);
 const forbidden=clone(w);forbidden.attendance.find(x=>x.actualMinutes===0).actualMinutes=1;
 await assert.rejects(applyTraining(s,e,forbidden),/TRAINING_ATTENDANCE/);
 const duplicate=clone(w);duplicate.attendance.push(duplicate.attendance[0]);await assert.rejects(applyTraining(s,e,duplicate),/TRAINING_ATTENDANCE/);
 const missing=clone(w);missing.attendance.pop();await assert.rejects(applyTraining(s,e,missing),/MISSING_ATTENDANCE/);
 const low=clone(w);for(const a of low.attendance)a.actualMinutes=0;
 const l=await applyTraining(s,e,low);assert.equal(sum(l,'trainingMinutes'),0);assert.ok(all(l).every(p=>JSON.stringify(p.attributes)===JSON.stringify(s.players[p.playerId].attributes)));
});
test('fatigue is temporary, rest idempotent, plan changes effective snapshot and not catalog',async()=>{
 const s=await createPlayerCycle(e),hard=await applyTraining(s,e,makeTrainingWindow(s,e,3,plans('DEFENSE',100))),easy=await applyTraining(s,e,makeTrainingWindow(s,e,3,plans('RECOVERY',100)));
 const f=e.fixtures[0],a=preparePlayerFixture(hard,e,f.fixtureId),b=preparePlayerFixture(easy,e,f.fixtureId);assert.equal(a.status,'READY');assert.equal(b.status,'READY');
 const p=a.match.input.snapshots.find(x=>x.fatigueByDomain.CONTACT>0),q=b.match.input.snapshots.find(x=>x.playerId===p.playerId);
 assert.ok(p.attributes.carry<q.attributes.carry);assert.ok(p.fatigueByDomain.CONTACT>q.fatigueByDomain.CONTACT);
 assert.equal(hard.players[p.playerId].attributes.carry,s.players[p.playerId].attributes.carry);
 const rest=await restDay(hard,e,6);assert.equal(await restDay(rest,e,6),rest);
 assert.ok(rest.players[p.playerId].fatigue.CONTACT<hard.players[p.playerId].fatigue.CONTACT);
 assert.deepEqual(rest.players[p.playerId].attributes,hard.players[p.playerId].attributes);
 await assert.rejects(applyTraining(rest,e,makeTrainingWindow(rest,e,1,plans('SKILLS'))),/PLAYER_CLOCK/);
});
test('availability and first row: no invented players; nominal cap and legal bench',async()=>{
 const f=e.fixtures[0],c=e.clubs.find(c=>c.teamId===f.homeTeamId),pid=c.players[0].playerId;
 const unavailable=await createPlayerCycle(e,{constraints:[{playerId:pid,day:5,kind:'STUDY',allowedMinutes:0}]});
 const p=preparePlayerFixture(unavailable,e,f.fixtureId);assert.equal(p.status,'BLOCKED');assert.equal(p.reason,'ROSTER_UNAVAILABLE');assert.equal(p.blocked[0].playerId,pid);
 const capped=await createPlayerCycle(e,{constraints:[{playerId:c.players[14].playerId,day:5,kind:'WORK',allowedMinutes:40}]});
 assert.equal(preparePlayerFixture(capped,e,f.fixtureId).reason,'MINUTES_SHORTFALL');
 const partial=await createPlayerCycle(e,{constraints:[{playerId:pid,day:5,kind:'WORK',allowedMinutes:70}]});
 const m=preparePlayerFixture(partial,e,f.fixtureId);assert.equal(m.status,'READY');assert.equal(m.match.input.snapshots.length,46);
 assert.deepEqual(validateSportSelection(m.match.input,m.match.pins).nominalShortfalls,[]);
 for(const t of m.match.input.teams)for(const p of t.starters.filter(p=>p.position<=3))assert.ok(m.match.input.snapshots.find(x=>x.playerId===p.playerId).frontRowEligibility.includes(p.position));
 const broken=clone(partial);for(const x of c.players.filter(x=>x.position===1))broken.players[x.playerId].frontRowEligibility=[];
 assert.throws(()=>preparePlayerFixture(broken,e,f.fixtureId),/FRONT_ROW/);
});
test('frozen dynamic pins, confirmed exposure, invalid summaries/logs/revisions and replay',async()=>{
 const s=await createPlayerCycle(e),n=await applyTraining(s,e,makeTrainingWindow(s,e,3,plans('DEFENSE'))),f=e.fixtures[0],p=preparePlayerFixture(n,e,f.fixtureId),m=p.match;
 assert.equal(p.status,'READY');assert.ok(Object.values(m.pins.snapshotRevisions).every(x=>x===n.revision+1));
 const result=await simulateMatch(m);assert.equal(result.status,'COMPLETED');
 const next=await applyPlayerMatch(n,e,m,result);assert.equal(sum(next,'matchMs'),2*15*80*60000);assert.equal(await applyPlayerMatch(next,e,m,result),next);
 for(const [id,min] of Object.entries(result.minutesPlayed))assert.equal(next.players[id].matchMs,Math.round(min*60000));
 assert.ok(all(next).every(p=>JSON.stringify(p.attributes)===JSON.stringify(n.players[p.playerId].attributes)));
 const forged=clone(result);forged.minutesPlayed[Object.keys(forged.minutesPlayed)[0]]++;
 await assert.rejects(applyPlayerMatch(n,e,m,forged),/EXPOSURE_MISMATCH/);await assert.rejects(applyPlayerMatch(next,e,m,forged),/IDEMPOTENCY_CONFLICT/);
 const bad=clone(result);bad.events.find(x=>x.type==='CARRY').payload.metersDelta++;
 await assert.rejects(applyPlayerMatch(n,e,m,bad),/HASH_MISMATCH/);
 bad.logHash=await canonicalHash(bad.events);await assert.rejects(applyPlayerMatch(n,e,m,bad),/CONFIRM_REJECTED/);
 const interrupted={...result,status:'INTERRUPTED'};await assert.rejects(applyPlayerMatch(n,e,m,interrupted),/NOT_CONFIRMED/);
 const revision=clone(m);revision.resultRevision++;await assert.rejects(applyPlayerMatch(n,e,revision,{...result,resultRevision:revision.resultRevision}),/PINS_MISMATCH/);
 const stale=clone(m);stale.input.snapshots[0].attributes.carry=1;await assert.rejects(applyPlayerMatch(n,e,stale,result),/PINS_MISMATCH/);
 const other=makeEdition({clubCount:4,universeId:'other'}),o=await createPlayerCycle(other);
 await assert.rejects(applyPlayerMatch(o,other,m,result),/EXPOSURE_SCOPE/);
 assert.equal(sum(n,'matchMs'),0);
});
test('12 weeks, eight clubs, replay, exact exposure and recovery',{timeout:480000},async()=>{
 const edition=makeEdition({clubCount:8}),a=await simulatePlayerWeeks(edition),b=await simulatePlayerWeeks(edition);
 assert.equal(a.history.length,48);assert.deepEqual(a.interruptions,[]);assert.equal(a.weekly.length,12);assert.equal(a.hash,b.hash);assert.deepEqual(a.weekly,b.weekly);
 assert.equal(a.rebuilt.results.length,48);assert.equal(sum(a.state,'matchMs'),48*2*15*80*60000);
 assert.ok(all(a.state).every(p=>DOMAINS.every(d=>p.fatigue[d]>=0&&p.fatigue[d]<=1&&p.fitness[d]>=0&&p.fitness[d]<=1)&&Object.entries(p.attributes).every(([k,x])=>x>=1&&x<=20&&x<=p.potential[k]+.0001)));
 assert.ok(a.weekly.every((w,i)=>w.confirmed===4*(i+1)));assert.ok(sum(a.state,'trainingMinutes')>0);
 const original=await createPlayerCycle(edition),gains=all(a.state).reduce((s,p)=>s+Object.keys(p.attributes).reduce((x,k)=>x+p.attributes[k]-original.players[p.playerId].attributes[k],0),0);
 assert.ok(gains>0);assert.ok(gains<500);
 console.log('PLAYER_WEEKS',JSON.stringify({hash:a.hash,weeks:12,clubs:8,players:all(a.state).length,confirmed:a.history.length,events:a.history.reduce((n,h)=>n+h.events.length,0),totalMatchMs:sum(a.state,'matchMs'),trainingMinutes:sum(a.state,'trainingMinutes'),attributeGain:gains,revision:a.state.revision,weekly:a.weekly}));
});
