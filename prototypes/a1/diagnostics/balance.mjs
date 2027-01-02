import {initialClubs} from '../club/evolution.mjs';
// node --experimental-strip-types diagnostics/balance.mjs 14 [start] [stride] [league|pair|legacy|coached|pair-coached]
// Independent fixtures at equal fitness. No previous results or training. The coached samples use two AI plans.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {makeEdition,fixtureDay} from '../competition/catalog.mjs';
import {TOP14_SQUADS} from '../competition/top14-squads.mjs';
import {createPlayerCycle,preparePlayerFixture} from '../players/cycle.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {scenario} from './phase-audit.mjs';
import {opposition} from '../match/strategy.mjs';
import {collect} from './tempo.mjs';

const [version='14',start='0',stride='1',sample='league']=process.argv.slice(2);

const edition=makeEdition({mode:TOP14_SQUADS}),base=await createPlayerCycle(edition);
const pair=edition.fixtures.filter(f=>[f.homeTeamId,f.awayTeamId].every(id=>
  ['urba-sic-first','urba-regatas-bella-vista-first'].includes(id)));
assert.equal(pair.length,2);
export function setup(i,version,sample='league',support=false,selection){
  const phaseModel='rugby-spatial-v'+version;
  if(sample==='legacy'){
    const m=scenario(Math.floor(i/4)%6,['wide','balanced','territory','carries'][i%4],13);
    m.input.phaseModel=m.pins.phaseModel=phaseModel;
    m.seed=(704+Math.floor(i/4)).toString(16).padStart(32,'0');
    return m;
  }
  const paired=sample==='pair'||sample==='pair-coached';
  const f=paired?pair[i%2]:edition.fixtures[i];
  const day=fixtureDay(edition,f);
  // Stub only calendar prerequisites in the isolated diagnostic snapshot.
  const state={...base,day,closedFixtures:{},receipts:{}};
  if(support)state.finances={supportFrom:1,clubs:initialClubs()};
  for(const prior of edition.fixtures){
    const d=fixtureDay(edition,prior);
    if(d>=day)continue;
    state.closedFixtures[prior.fixtureId]=true;
    state.receipts['rest:'+(d+1)]=true;
  }
  if(sample==='coached'||sample==='pair-coached'){
    const home=edition.clubs.find(c=>c.teamId===f.homeTeamId);
    state.coach=opposition(home.tactics,home.players,f.round);
  }
  const prepared=preparePlayerFixture(state,edition,f.fixtureId,{teamId:f.homeTeamId,phaseModel,penalty:'AUTO',selection});
  assert.equal(prepared.status,'READY');
  const seed=(paired?9000+Math.floor(i/2):sample==='coached'?5000+i:1000+i).toString(16).padStart(32,'0');
  return {...prepared.match,seed};
}
function report(i,m,r){
  const counts={};
  collect(m,r,counts);
  const {homeTeamId:home,awayTeamId:away}=m.pins;
  const finishes={},events={};
  let liveMs=0,last;
  for(const e of r.events){
    if(last?.period===e.period&&last.ballStatusAfter==='LIVE')liveMs+=e.clockMs-last.clockMs;
    if(e.type==='RECEPTION'&&last?.type==='PASS')events.caught=(events.caught??0)+1;
    if(e.type==='TACKLE'){
      events.tacklers=(events.tacklers??0)+e.payload.tacklerIds.length;
      if(e.payload.outcome!=='HELD')events.grounded=(events.grounded??0)+1;
    }
    if(e.type==='SET_PIECE_FEED'&&last?.type==='LINEOUT')events.throws=(events.throws??0)+1;
    last=e;
    if(e.type==='SCORE'&&e.payload.kind==='TRY'){
      const k=e.payload.finish;
      finishes[k]=(finishes[k]??0)+1;
    }
    if(['PASS','TACKLE','LINEOUT','SCRUM','OFFLOAD','SET_PIECE_FEED','LINE_BREAK','EVASION'].includes(e.type))
      events[e.type]=(events[e.type]??0)+1;
  }
  const times=counts.groundToPass??[];
  return {i,home,away,h:r.score[home],a:r.score[away],events,finishes,liveMs,
    ms:times.reduce((s,t)=>s+t,0),recycles:times.length,hash:r.logHash};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const n={league:edition.fixtures.length,coached:edition.fixtures.length,pair:32,'pair-coached':32,legacy:100}[sample];
  assert.ok(n&&Number.isInteger(+stride)&&+stride>0);
  for(let i=+start;i<n;i+=+stride){
    const m=setup(i,version,sample),r=await simulateMatch(m,{capture:false,continuous:true});
    console.log(JSON.stringify(report(i,m,r)));
  }
}
