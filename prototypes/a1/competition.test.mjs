import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition,validateEdition,matchInput,pinned} from './competition/catalog.mjs';
import {award,RULESETS,SYNTHETIC,DOCUMENTARY} from './competition/rules.mjs';
import {simulateSeason,projectSeason} from './competition/season.mjs';
import {simulateMatch} from './match/engine.mjs';
import {confirmFixture,initialState,reconstruct} from './integration/confirm.mjs';
import {manifest,initial} from './integration/fixture.mjs';
import {initialEnvelope,prepareCommand,prepareNext,classify,verifyEnvelope} from './persistence/envelope.mjs';
for(const [n,fixtures,rounds,byes] of [[4,12,6,0],[5,20,10,10],[14,182,26,0],[11,110,22,22]])test('double round robin '+n,()=>{
 const e=makeEdition({clubCount:n});assert.deepEqual(makeEdition({clubCount:n}),e);assert.equal(e.fixtures.length,fixtures);assert.equal(e.roundCount,rounds);assert.equal(e.byes.length,byes);
 assert.equal(new Set(e.fixtures.map(f=>f.homeTeamId+'|'+f.awayTeamId)).size,fixtures);assert.equal(new Set(e.fixtures.map(f=>f.fixtureId)).size,fixtures);
 for(const c of e.clubs){assert.equal(e.fixtures.filter(f=>f.homeTeamId===c.teamId).length,n-1);assert.equal(e.fixtures.filter(f=>f.awayTeamId===c.teamId).length,n-1);assert.equal(e.byes.filter(b=>b.teamId===c.teamId).length,n%2?2:0)}
 for(let r=1;r<=rounds;r++){const fs=e.fixtures.filter(f=>f.round===r),bs=e.byes.filter(b=>b.round===r),ts=[...fs.flatMap(f=>[f.homeTeamId,f.awayTeamId]),...bs.map(b=>b.teamId)];assert.equal(ts.length,n);assert.equal(new Set(ts).size,n);assert.equal(new Set([...fs,...bs].map(x=>x.localDate)).size,1)}
 assert.equal(new Set(e.fixtures.map(f=>f.localDate)).size,rounds);assert.ok(e.fixtures.every(f=>f.homeTeamId!==f.awayTeamId&&f.timezone==='America/Argentina/Buenos_Aires'&&f.scheduleRevision===1));
});
test('immutable catalog, forged fixtures, invalid input and rules',()=>{
 const e=makeEdition({clubCount:4});assert.throws(()=>{e.clubs[0].players[0].attributes.carry=99},TypeError);
 for(const mutate of [x=>x.fixtures[0].homeTeamId=x.fixtures[0].awayTeamId,x=>x.fixtures[0].resultRevision++,x=>x.fixtures[0].localDate='2027-03-14',x=>x.fixtures.push(x.fixtures[0]),x=>x.fixtures[0].universeId='other']){const bad=structuredClone(e);mutate(bad);assert.throws(()=>validateEdition(bad),/CATALOG_MISMATCH/)}
 for(const opts of [{clubCount:1},{clubCount:4.5},{startDate:'2027-02-30'},{universeId:'bad id'},{season:2028}])assert.throws(()=>makeEdition(opts),/EDITION_INPUT/);
 assert.throws(()=>projectSeason(e,[],{rulesetId:'urba-superior-2027-unverified'}),/UNVERIFIED/);assert.throws(()=>award('missing',[5,0],[1,0]),/UNVERIFIED/);assert.throws(()=>matchInput(e,'missing'),/UNKNOWN_FIXTURE/);assert.throws(()=>{RULESETS[DOCUMENTARY].minTryDiff=1},TypeError);
});
test('bonus boundaries, mirrors and no same-team accumulation',()=>{
 const cases=[[[24,17],[4,1],[5,1]],[[20,12],[4,0],[5,0]],[[28,21],[4,2],[4,1]],[[20,20],[4,1],[2,2]],[[7,0],[1,0],[4,1]],[[8,0],[1,0],[4,0]],[[0,0],[0,0],[2,2]]];
 for(const [scores,tries,expected] of cases){const a=award(DOCUMENTARY,scores,tries);assert.deepEqual(a.map(x=>x.points),expected);assert.ok(a.every(x=>x.bo+x.bd<=1));assert.deepEqual(award(DOCUMENTARY,[...scores].reverse(),[...tries].reverse()).map(x=>x.points),[...expected].reverse());assert.deepEqual(award(SYNTHETIC,scores,tries).map(x=>x.points),scores[0]===scores[1]?[2,2]:[4,0])}
 assert.throws(()=>award(DOCUMENTARY,[0,0],[1,0]),/SCORING_INPUT/);
});
test('stable players and tactics, pinned fixtures and reproducible match',async()=>{
 const e=makeEdition({clubCount:4}),a=e.fixtures[0],b=e.fixtures.find(f=>f.fixtureId!==a.fixtureId&&[f.homeTeamId,f.awayTeamId].includes(a.homeTeamId)),f=matchInput(e,a.fixtureId),g=matchInput(e,b.fixtureId);
 const roster=x=>x.input.snapshots.filter(p=>p.teamId===a.homeTeamId).map(p=>[p.playerId,p.attributes]);
 assert.deepEqual(roster(f),roster(g));assert.deepEqual(f.tactics[a.homeTeamId],g.tactics[a.homeTeamId]);assert.notEqual(f.pins.windowId,g.pins.windowId);
 const r=await simulateMatch(f);assert.equal(r.status,'COMPLETED');assert.deepEqual(await simulateMatch(f),r);assert.notEqual((await simulateMatch(g)).logHash,r.logHash);
});
test('confirmed envelope replay, invalid log, isolation and administrative resolution',async()=>{
 const e=makeEdition({clubCount:4}),f=matchInput(e,e.fixtures[0].fixtureId),r=await simulateMatch(f),b=await initialEnvelope(manifest,e.universeId,initial(initialState(e.universeId,[pinned(f)])));
 const c={universeId:e.universeId,commandId:'confirm',expectedRevision:0,type:'CONFIRM_FIXTURE',payload:{fixtureId:f.input.fixtureId,resultRevision:1,log:r.events}},p=await prepareCommand(c),n=await prepareNext(b,p,confirmFixture(b,c),manifest);
 assert.equal(n.receipt.accepted,true);assert.equal(classify(n.envelope,p).kind,'REPLAY');assert.deepEqual(await verifyEnvelope(n.envelope,manifest,e.universeId),n.envelope);assert.deepEqual(confirmFixture(n.envelope,{...c,commandId:'again'}),{accepted:false,reasonCodes:['FIXTURE_ALREADY_CONFIRMED']});
 const projection=projectSeason(e,n.envelope.log,{rulesetId:DOCUMENTARY});assert.equal(projection.confirmed,1);assert.equal(projection.complete,false);assert.equal(projection.rows.reduce((a,x)=>a+x.played,0),2);assert.equal(projectSeason(e,[]).rows.reduce((a,x)=>a+x.points,0),0);
 for(const other of [makeEdition({clubCount:4,universeId:'other'}),makeEdition({clubCount:4,editionId:'other-edition'})])assert.throws(()=>projectSeason(other,r.events));
 const forged=structuredClone(r.events);forged.find(x=>x.type==='CARRY').payload.metersDelta+=1;assert.throws(()=>projectSeason(e,forged));assert.throws(()=>projectSeason(e,r.events.slice(0,-1)));assert.throws(()=>projectSeason(e,[...r.events,...r.events]));
 const rev=structuredClone(r.events);rev[0].resultRevision=2;assert.throws(()=>projectSeason(e,rev));
 const d={resolutionId:'test-resolution',editionId:e.editionId,fixtureId:f.input.fixtureId,sourceRef:'synthetic-test-only',points:[0,4],cedingTeamIds:[f.pins.homeTeamId]},adjusted=projectSeason(e,r.events,{rulesetId:DOCUMENTARY,administrativeDecisions:[d]});
 assert.deepEqual(adjusted.games[0].score,projection.games[0].score);assert.equal(adjusted.rows.find(x=>x.teamId===f.pins.homeTeamId).points,0);assert.equal(adjusted.rows.find(x=>x.teamId===f.pins.awayTeamId).points,4);assert.throws(()=>projectSeason(e,r.events,{administrativeDecisions:[d,d]}),/ADMIN/);
});
test('unresolved documentary tie requires prior ranking not ID',()=>{
 const e=makeEdition({clubCount:4}),p=projectSeason(e,[],{rulesetId:DOCUMENTARY});assert.equal(p.rows.every(x=>x.rank===1&&x.tied),true);assert.equal(p.diagnostics[0].reason,'PRIOR_RANK_REQUIRED');
 const rank=Object.fromEntries([...e.clubs].reverse().map((c,i)=>[c.teamId,i+1]));assert.deepEqual(projectSeason(e,[],{rulesetId:DOCUMENTARY,priorRank:rank}).rows.map(x=>x.teamId),[...e.clubs].reverse().map(x=>x.teamId));
});
const total=(rs,k)=>rs.reduce((a,r)=>a+r[k],0);
test('182-fixture season through existing confirmation, both rulesets and reorder',{timeout:480000},async()=>{
 const started=Date.now(),e=makeEdition(),s=await simulateSeason(e),p=s.synthetic,q=s.documentary;
 assert.deepEqual(s.interrupted,[]);assert.equal(p.complete,true);assert.equal(p.confirmed,182);assert.equal(q.confirmed,182);assert.equal(s.envelope.state.results.length,182);
 for(const x of [p,q]){assert.equal(total(x.rows,'played'),364);assert.equal(total(x.rows,'pointsFor'),total(x.rows,'pointsAgainst'));assert.equal(total(x.rows,'triesFor'),total(x.rows,'triesAgainst'));assert.ok(x.rows.every(r=>r.played===26&&r.wins+r.losses+r.draws===26));assert.equal(total(x.rows,'points'),728+total(x.rows,'bo')+total(x.rows,'bd'))}
 assert.equal(p.statistics.bo,0);assert.equal(p.statistics.bd,0);assert.equal(q.statistics.bd,q.statistics.narrow);
 for(const r of p.rows){const a=s.envelope.state.table[r.teamId];assert.deepEqual([r.played,r.points,r.pointsFor,r.pointsAgainst],[a.played,a.points,a.pointsFor,a.pointsAgainst])}
 const state=s.envelope.state;assert.deepEqual(reconstruct(state,e.universeId,s.envelope.log),{results:state.results,table:state.table,exposureMs:state.exposureMs});
 const blocks=[];for(const event of s.envelope.log){if(blocks.at(-1)?.[0].fixtureId!==event.fixtureId)blocks.push([]);blocks.at(-1).push(event)}
 const reversed=blocks.reverse().flat();assert.deepEqual(projectSeason(e,reversed),p);assert.deepEqual(projectSeason(e,reversed,{rulesetId:DOCUMENTARY}),q);
 for(const f of e.fixtures.slice(0,3)){const r=await simulateMatch(matchInput(e,f.fixtureId));assert.equal(r.logHash,s.resultHashes.find(x=>x.fixtureId===f.fixtureId).hash)}
 console.log('SEASON_182',JSON.stringify({seasonHash:s.seasonHash,elapsedMs:Date.now()-started,confirmed:p.confirmed,events:s.envelope.log.length,statistics:q.statistics,syntheticTable:p.rows,documentaryTable:q.rows,unresolved:q.diagnostics}));
});
