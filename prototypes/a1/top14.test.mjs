import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TOP14,makeEdition,seasonDays} from './competition/catalog.mjs';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {prepareCommand,prepareNext,initialEnvelope} from './persistence/envelope.mjs';
import {projectPhase} from './playable/pitch.mjs';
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
  await step('RIVALS',{round});
  await step('CLOSE_WEEK',{day:day+1,dispositions:[]});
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

test('Top 14: el esquema muestra 30 jugadores y una evasión distingue los roles',()=>{
 const teams=[0,1].map((_,i)=>({
  teamId:'team-'+i,
  starters:Array.from({length:15},(_,j)=>({playerId:i+'-'+(j+1),position:j+1})),
  bench:[]
 }));
 const phase=projectPhase({teams,index:0,frames:[{period:1,clockMs:10000,x:5700,fromX:5000,teamId:'team-0',
  priorTeamId:'team-0',events:[{type:'EVASION',teamId:'team-0',actorIds:['0-11'],defenderId:'1-12'}]}]});
 assert.equal(phase.dots.length,30);
 assert.equal(phase.dots.find(p=>p.beaten).key,'1-12');
 assert.equal(phase.dots.find(p=>p.active).key,'0-11');
});
