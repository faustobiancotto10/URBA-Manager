// Optional end-to-end season. Node 22 with --experimental-strip-types.
import assert from 'node:assert/strict';
import {initialEnvelope,prepareCommand,prepareNext} from '../persistence/envelope.mjs';
import {createCareerInitial,createVerifier,MANIFEST,transition} from '../career/career.mjs';
import {TOP14_SQUADS} from '../competition/top14-squads.mjs';
import {seasonDays} from '../competition/catalog.mjs';
import {preparePlayerFixture} from '../players/cycle.mjs';
import {nextCup} from '../competition/playoffs.mjs';
import {COVER_XV} from '../match/spatial-laws.mjs';

const id='urba-newman-first',universeId='life-test',seed=(33).toString(16).padStart(32,'0');
const edition={mode:TOP14_SQUADS,universeId};
let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({edition,managedTeamId:id,seed,constraints:[]}));
async function step(type,payload,invalid=false){
  const p=await prepareCommand({universeId,type,payload,commandId:'cmd-'+b.revision,expectedRevision:b.revision});
  const d=await transition(b,p.command);
  if(invalid){assert.equal(d.accepted,false);return}
  assert.equal(d.accepted,true,JSON.stringify(d.reasonCodes));
  b=(await prepareNext(b,p,d,MANIFEST)).envelope;
}
const e=b.state.edition,cycle=()=>b.state.cycle;
for(const [i,day] of seasonDays(e).entries()){
  const f=e.fixtures.find(x=>x.round===i+1&&[x.homeTeamId,x.awayTeamId].includes(id));
  await step('PLAY',{fixtureId:f.fixtureId,matchday:1});
  await step('CLOSE_WEEK',{day:day+1,dispositions:[],clubManagement:true});
}
await step('NEXT_SEASON',{},true);
const order=cycle().cup.order;
for(let n=0;n<3;n++){
  const f=nextCup(cycle().cup);
  const t=preparePlayerFixture(cycle(),e,f.fixtureId).match.input.teams.find(r=>r.teamId===id);
  const ids=ps=>ps.map(p=>p.playerId);
  await step('PLAY',{fixtureId:f.fixtureId,...(t?{
    phaseModel:COVER_XV,penalty:'AUTO',tactic:'balanced',medical:1,
    selection:{starters:ids(t.starters),bench:ids(t.bench),launcher:10}
  }:{})});
  console.log(f.label,f.localDate,cycle().cup.games.at(-1).winner);
}
await step('NEXT_SEASON',{});
const history=cycle().history[0];
assert.equal(history.results.length,185);
assert(history.table.every(t=>t.played===26));
assert.deepEqual(history.table.map(t=>t.teamId),order);
assert.deepEqual(cycle().priorOrder,history.cup.ranking);
assert.deepEqual(b.state.edition.clubs.map(c=>c.teamId).sort(),[...order].sort());
await createVerifier()(JSON.parse(JSON.stringify(b)));
console.log('185 partidos verificados, 14 clubes en la nueva temporada');
