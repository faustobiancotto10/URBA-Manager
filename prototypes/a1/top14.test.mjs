import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TOP14,makeEdition,seasonDays} from './competition/catalog.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {prepareCommand,prepareNext,initialEnvelope} from './persistence/envelope.mjs';
import {prepareMotion,motionAt,motionStep} from './playable/match-motion.mjs';
import {clubMedia,documentedPlayers} from './playable/club-media.mjs';

test('Top 14: fixture oficial, fechas libres y fichas separadas de la simulación',()=>{
 const e=makeEdition({mode:TOP14});
 assert.equal(e.clubs.length,14);
 assert.equal(e.fixtures.length,182);
 const days=seasonDays(e);
 assert.deepEqual(days.slice(0,3),[5,12,26]);
 for(const round of days.keys()){
  const games=e.fixtures.filter(f=>f.round===round+1);
  assert.equal(new Set(games.flatMap(f=>[f.homeTeamId,f.awayTeamId])).size,14);
 }
 assert.ok(e.clubs.every(c=>new URL(clubMedia[c.teamId].crest).hostname==='urba.org.ar'));
 assert.equal(new Set(e.fixtures.map(f=>f.homeTeamId+'>'+f.awayTeamId)).size,182);
 for(const [id,p] of Object.entries(documentedPlayers)){
  assert.ok(e.clubs.some(c=>c.players.some(player=>player.playerId===id)));
  assert.ok(p.lineup.startsWith('https://')&&p.adultEvidence.startsWith('https://'));
 }
 assert.ok(e.clubs.every(c=>c.players.some(player=>Object.hasOwn(documentedPlayers,player.playerId))));
});

test('Top 14: jornada completa, bonos reconstruidos y salto de semana sin fecha',async()=>{
 const universeId='top14-tests',managedTeamId='urba-san-cirano-first';
 let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({
  edition:{mode:TOP14,universeId},seed:'00112233445566778899aabbccddeeff',constraints:[],managedTeamId
 }));
 const e=b.state.edition;
 const issue=(type,payload)=>({universeId,type,payload,expectedRevision:b.revision,commandId:'cmd-'+b.revision});
 async function step(type,payload){
  const prepared=await prepareCommand(issue(type,payload));
  const decision=await transition(b,prepared.command);
  assert.ok(decision.accepted,decision.reasonCodes?.join(','));
  b=(await prepareNext(b,prepared,decision,MANIFEST)).envelope;
 }
 assert.deepEqual((await transition(b,issue('RIVALS',{round:1}))).reasonCodes,['PENDING_FIXTURES']);
 for(const round of [1,2]){
  const day=seasonDays(e)[round-1];
  const own=e.fixtures.find(f=>f.round===round&&[f.homeTeamId,f.awayTeamId].includes(managedTeamId));
  await step('TRAIN',{day:day-4,plan:{focus:'SKILLS',minutes:55}});
  await step('TRAIN',{day:day-2,plan:null});
  await step('PLAY',{fixtureId:own.fixtureId});
  const beforeClose=b.state.cycle.academy;
  assert.equal(beforeClose.results.length,round);
  assert.equal(beforeClose.results.at(-1).automatic,true);
  assert.equal(beforeClose.results.at(-1).round,round);
  assert.equal(beforeClose.players[0].minutes,70*round);
  await step('RIVALS',{round});
  await step('CLOSE_WEEK',{day:day+1,dispositions:[]});
  assert.deepEqual(b.state.cycle.academy,beforeClose);
 }
 const verify=createVerifier();
 const {totals}=await verify(b);
 assert.equal(totals.results.length,14);
 assert.equal(totals.results.filter(r=>r.detail==='SUMMARY').length,12);
 assert.ok(totals.table.every(row=>row.played===2&&row.bonus>=0));
 assert.ok(b.log.some(e=>e.type==='EVASION'));
 assert.ok(b.log.some(e=>e.type==='PASS'&&e.payload.pattern==='POD'));
 await step('TRAIN',{day:22,plan:null});
 assert.equal(b.simDate,'2027-03-30');
 assert.equal((await verify(b)).totals.results.length,14);
});

test('a break, tackle and contested ruck keep 30 continuous player trajectories',()=>{
 const teams=[0,1].map(side=>({
  teamId:'team-'+side,
  starters:Array.from({length:15},(_,j)=>({playerId:side+'-'+(j+1),position:j+1})),
  bench:[]
 }));
 const event=(type,x,fromX,teamId,actorIds,extra={})=>({period:1,clockMs:550000,x,fromX,teamId,
   priorTeamId:'team-0',events:[{type,teamId,actorIds,...extra}]});
 const frames=[
  event('PASS',3200,3200,'team-0',['0-10','0-13'],{pattern:'WIDE'}),
  event('CARRY',6900,3200,'team-0',['0-13']),
  event('EVASION',6900,6900,'team-0',['0-13'],{defenderId:'1-12'}),
  event('TACKLE',6900,6900,'team-1',['1-15'],{carrierId:'0-13',outcome:'GROUNDED'}),
  event('RUCK',6900,6900,'team-0',['0-13'],{outcome:'LOST'}),
  event('TURNOVER',6900,6900,'team-1',['1-7'],{reason:'CONTACT_LOSS'})
 ];
 const motion=prepareMotion({teams,frames},{start:0,end:5});
 const runner=sample=>sample.dots.find(dot=>dot.id==='0-13');
 assert.equal(motion.samples[0].dots.length,30);
 assert.ok(motion.samples.findLast(item=>item.index===1).ball.x>66);
 const sidestep=motion.samples.find(item=>item.dots.some(dot=>dot.beaten));
 assert.ok(sidestep.dots.find(dot=>dot.id==='1-12').beaten);
 assert.ok(motion.samples.some(item=>item.contest?.lost));
 for(let i=1;i<motion.samples.length;i++){
  const previous=motion.samples[i-1],sample=motion.samples[i];
  for(const [j,dot] of sample.dots.entries()){
   assert.ok(Math.hypot(dot.x-previous.dots[j].x,dot.y-previous.dots[j].y)<=8.55*motionStep);
  }
  assert.ok(Math.hypot(sample.ball.x-previous.ball.x,sample.ball.y-previous.ball.y)<2.3);
 }
 const mid=motionAt(motion,motion.duration*.4);
 assert.ok(runner(mid).x>runner(motion.samples[0]).x+8);
 assert.ok(motion.duration<25);
});

test('a three-forward pod follows the carrier and arrives behind the tackle',()=>{
 const teams=[0,1].map(side=>({
  teamId:'team-'+side,
  starters:Array.from({length:15},(_,j)=>({playerId:side+'-'+(j+1),position:j+1})),
  bench:[]
 }));
 const frame=(type,x,fromX,teamId,actorIds,extra={})=>({period:1,clockMs:20000,x,fromX,teamId,
   priorTeamId:'team-0',events:[{type,teamId,actorIds,...extra}]});
 const frames=[
  frame('PASS',3000,3000,'team-0',['0-9','0-2'],{pattern:'POD'}),
  frame('CARRY',4600,3000,'team-0',['0-2']),
  frame('TACKLE',4600,4600,'team-1',['1-6'],{carrierId:'0-2',outcome:'DOMINANT'}),
  frame('RUCK',4600,4600,'team-0',['0-2'],{outcome:'RETAINED'})
 ];
 const {samples}=prepareMotion({teams,frames},{start:0,end:3});
 const carry=samples.findLast(sample=>sample.index===1);
 const tackle=samples.findLast(sample=>sample.index===2);
 const ruck=samples.at(-1);
 const player=(sample,id)=>sample.dots.find(dot=>dot.id===id);
 assert.ok(carry.ball.x>tackle.ball.x+1);
 assert.equal(player(tackle,'0-2').hold,'down');
 const leading=player(carry,'0-2');
 const inside=player(carry,'0-1'),outside=player(carry,'0-4');
 assert.ok(inside.x<leading.x&&outside.x<leading.x);
 assert.ok(inside.y<leading.y&&outside.y>leading.y);
 for(const id of ['0-1','0-4']){
  assert.ok(player(ruck,id).x<46);
  assert.ok(Math.hypot(player(ruck,id).x-46,player(ruck,id).y-ruck.ball.y)<4.8);
 }
});
