import {test} from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {canonicalHash,canonicalJSON} from './deterministic.ts';
import {MANIFEST,createCareerInitial,transition,createVerifier} from './career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext,sealBody,classify} from './persistence/envelope.mjs';
const seed='00112233445566778899aabbccddeeff';
const initial=async(clubCount=4,universeId='career-test',constraints=[])=>initialEnvelope(MANIFEST,universeId,await createCareerInitial({edition:{clubCount,universeId},seed,constraints}));
const cmd=(b,type,payload,id='c-'+b.revision)=>({universeId:b.universeId,commandId:id,expectedRevision:b.revision,type,payload});
const train=(b,day,focus='SCRUM')=>cmd(b,'TRAIN',{day,plans:b.state.edition.clubs.map(c=>({teamId:c.teamId,focus,minutes:60}))});
async function step(b,c){
 const p=await prepareCommand(c),d=await transition(b,p.command);
 return {...await prepareNext(b,p,d,MANIFEST),decision:d};
}
async function week(b,w){
 for(const [day,focus] of [[w*7+1,'SCRUM'],[w*7+3,'SKILLS']])b=(await step(b,train(b,day,focus))).envelope;
 for(const f of b.state.edition.fixtures.filter(x=>x.round===w+1)){
  const a=await step(b,cmd(b,'PLAY',{fixtureId:f.fixtureId}));assert.equal(a.decision.accepted,true);b=a.envelope;
 }
 return (await step(b,cmd(b,'CLOSE_WEEK',{day:w*7+6,dispositions:[]}))).envelope;
}
test('career genesis, weekly training and match logs replay from saved inputs',async()=>{
 const b=await initial(),v=createVerifier();await v(b);
 const n=await week(b,0);const {totals}=await v(n);
 assert.equal(n.revision,5);assert.equal(n.state.cycle.day,6);assert.equal(totals.results.length,2);
 assert.equal(totals.table.reduce((s,t)=>s+t.played,0),4);
 assert.equal(Object.values(n.state.cycle.players).reduce((s,p)=>s+p.matchMs,0),2*2*15*80*60000);
 const cold=await createVerifier()(n);assert.deepEqual(cold.totals,totals);
 const next=await week(n,1);assert.equal((await v(next)).totals.results.length,4);
});
test('accepted command receipt and rejection-only revision are distinct; replay and conflict',async()=>{
 const b=await initial(),c=train(b,1),n=(await step(b,c)).envelope;
 const rejected=await step(n,cmd(n,'CLOSE_WEEK',{day:6,dispositions:[]},'reject'));
 assert.equal(rejected.decision.accepted,false);assert.deepEqual(rejected.receipt.reasonCodes,['PENDING_FIXTURES']);
 assert.equal(rejected.envelope.revision,1);assert.deepEqual(rejected.envelope.state,n.state);
 assert.deepEqual(classify(rejected.envelope,await prepareCommand(c)),{kind:'REPLAY',receipt:n.receipts[0]});
 assert.equal(classify(rejected.envelope,await prepareCommand({...c,payload:{...c.payload,day:3}})).kind,'IDEMPOTENCY_CONFLICT');
 assert.equal(classify(rejected.envelope,await prepareCommand({...c,commandId:'new'})).kind,'STALE_REVISION');
 await createVerifier()(rejected.envelope);
});
test('resummed catalog hash, frozen pins, state, receipt and log tampering fail domain replay',async()=>{
 const b=await week(await initial(),0),v=createVerifier();await v(b);
 for(const mutate of [
  x=>x.state.cycle.catalogHash='0'.repeat(64),
  x=>x.state.edition.startDate='2027-03-20',
  x=>x.state.cycle.players[Object.keys(x.state.cycle.players)[0]].matchMs++,
  x=>Object.values(x.state.cycle.confirmed)[0].pinned.input.snapshots[0].attributes.carry=1,
  x=>x.receipts[0].requestHash='0'.repeat(64),
  x=>x.log[0].clockMs++,
  x=>x.cursors.commands++
 ]){
  const {checksum,...body}=structuredClone(b);mutate(body);
  const sealed=await sealBody(body,MANIFEST,b.universeId);
  await assert.rejects(v(sealed));
 }
 await assert.rejects(v({...b,manifest:{...b.manifest,engineVersion:'bad'}}));
});
test('canonical command captured before await and UI cannot inject match logs or pins',async()=>{
 const b=await initial(),c=train(b,1),original=structuredClone(c),run=transition(b,c);
 c.payload.plans[0].minutes=1;b.state.cycle.seed='f'.repeat(32);
 const actual=await run,clean=await initial();
 assert.deepEqual(actual,await transition(clean,original));
 const injected=cmd(clean,'PLAY',{fixtureId:clean.state.edition.fixtures[0].fixtureId,log:[],pins:{}});
 assert.deepEqual(await transition(clean,injected),{accepted:false,reasonCodes:['INVALID_CAREER_COMMAND']});
});
test('blocked roster, pending closure, explicit no-result disposition and bye',async()=>{
 const base=await initial(5),f=base.state.edition.fixtures[0],p=base.state.edition.clubs.find(c=>c.teamId===f.homeTeamId).players[0];
 const b=await initial(5,'career-test',[{playerId:p.playerId,day:5,kind:'WORK',allowedMinutes:0}]);
 const blocked=await step(b,cmd(b,'PLAY',{fixtureId:f.fixtureId},'blocked'));
 assert.deepEqual(blocked.receipt.reasonCodes,['ROSTER_UNAVAILABLE']);
 const rejected=await step(blocked.envelope,cmd(b,'CLOSE_WEEK',{day:6,dispositions:[]},'pending'));assert.deepEqual(rejected.receipt.reasonCodes,['PENDING_FIXTURES']);
 const dispositions=b.state.edition.fixtures.filter(x=>x.round===1).map(x=>({fixtureId:x.fixtureId,status:x.fixtureId===f.fixtureId?'BLOCKED':'NOT_PLAYED',reason:'EXPLICIT_TEST'}));
 const n=(await step(rejected.envelope,cmd(b,'CLOSE_WEEK',{day:6,dispositions},'close'))).envelope;
 const {totals}=await createVerifier()(n);assert.equal(totals.results.length,0);assert.ok(totals.table.every(x=>x.points===0));assert.equal(n.state.cycle.receipts['rest:6'].summary.byes.length,1);assert.equal(n.log.length,0);
 const next=(await step(n,train(n,8))).envelope;assert.equal(next.state.cycle.day,8);
});
test('12 weeks, eight clubs, sealed command stream and cold domain replay',{timeout:480000},async()=>{
 const start=performance.now();let b=await initial(8,'career-season');
 for(let w=0;w<12;w++)b=await week(b,w);
 const buildMs=performance.now()-start,replayStart=performance.now();
 const {totals}=await createVerifier()(b);
 assert.equal(totals.results.length,48);assert.equal(b.revision,84);assert.equal(Object.values(b.state.cycle.players).reduce((s,p)=>s+p.matchMs,0),48*2*15*80*60000);
 assert.equal(totals.table.reduce((s,t)=>s+t.played,0),96);
 console.log('CAREER_SEASON',JSON.stringify({weeks:12,clubs:8,players:Object.keys(b.state.cycle.players).length,confirmed:totals.results.length,events:b.log.length,revision:b.revision,checksum:b.checksum,canonicalBytes:Buffer.byteLength(canonicalJSON(b)),buildMs:Math.round(buildMs),coldReplayMs:Math.round(performance.now()-replayStart),rssBytes:process.memoryUsage().rss}));
});

test('managed career locks the club, trains rivals and pins a manual XV and tactic',async()=>{
 const teamId='fictional-club-02-first';
 let b=await initialEnvelope(MANIFEST,'career-test',await createCareerInitial({
  edition:{clubCount:4,universeId:'career-test'},seed,constraints:[],managedTeamId:teamId
 }));
 assert.equal((await transition(b,train(b,1))).reasonCodes[0],'MANAGER_SCOPE');
 assert.equal((await transition(b,cmd(b,'MANAGE',{teamId:'fictional-club-01-first'}))).reasonCodes[0],'MANAGER_SCOPE');
 assert.equal((await transition(b,cmd(b,'TRAIN',{day:1,plan:{teamId:'fictional-club-01-first',minutes:40,focus:'DEFENSE'}}))).reasonCodes[0],'MANAGER_SCOPE');
 const trained=await step(b,cmd(b,'TRAIN',{day:1,plan:null}));
 b=trained.envelope;
 const players=Object.values(b.state.cycle.players);
 assert.ok(players.filter(p=>p.teamId===teamId).every(p=>p.trainingMinutes===0));
 assert.ok(players.filter(p=>p.teamId!==teamId).some(p=>p.trainingMinutes>0));
 const fixtures=b.state.edition.fixtures.slice(0,2);
 const f=fixtures.find(row=>row.homeTeamId===teamId||row.awayTeamId===teamId);
 const other=fixtures.find(row=>row!==f);
 const club=b.state.edition.clubs.find(c=>c.teamId===teamId);
 const starters=club.players.slice(0,15).map(p=>p.playerId);
 const bench=club.players.slice(15).map(p=>p.playerId);
 [starters[0],bench[0]]=[bench[0],starters[0]];
 const payload={fixtureId:f.fixtureId,selection:{starters,bench},tactic:'territory'};
 assert.equal((await transition(b,cmd(b,'PLAY',{...payload,fixtureId:other.fixtureId}))).reasonCodes[0],'MANAGER_SCOPE');
 assert.equal((await transition(b,cmd(b,'PLAY',{...payload,selection:{bench,starters:[starters[1],starters[0],...starters.slice(2)]}}))).reasonCodes[0],'MANAGER_POSITION');
 const played=await step(b,cmd(b,'PLAY',payload));
 assert.equal(played.decision.accepted,true);
 const pinned=played.envelope.state.cycle.confirmed[f.fixtureId].pinned;
 assert.deepEqual(pinned.input.teams.find(t=>t.teamId===teamId).starters.map(p=>p.playerId),starters);
 assert.equal(played.envelope.state.journal.at(-1).payload.tactic,'territory');
 assert.equal((await createVerifier()(played.envelope)).totals.results.length,1);
});

test('existing save can lock one club without changing earlier simulation history',async()=>{
 const before=(await step(await initial(),train(await initial(),1))).envelope;
 const claimed=await step(before,cmd(before,'MANAGE',{teamId:'fictional-club-04-first'}));
 assert.equal(claimed.decision.accepted,true);
 assert.equal(claimed.envelope.state.managedTeamId,'fictional-club-04-first');
 assert.deepEqual(claimed.envelope.state.cycle.players,before.state.cycle.players);
 assert.deepEqual(claimed.envelope.state.journal.slice(0,-1),before.state.journal);
 assert.deepEqual(claimed.envelope.log,before.log);
 assert.equal((await createVerifier()(claimed.envelope)).envelope.revision,2);
});
