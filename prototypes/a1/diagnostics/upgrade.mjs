// Node 22.16.0 --experimental-strip-types diagnostics/upgrade.mjs /path/to/old/prototypes/a1 [club]
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const old=path=>import(pathToFileURL(resolve(process.argv[2],path)).href);
const {createCareerInitial,transition,MANIFEST}=await old('career/career.mjs');
const {initialEnvelope,prepareCommand,prepareNext}=await old('persistence/envelope.mjs');
const {TOP14_SQUADS:mode}=await old('competition/top14-squads.mjs');
const {seasonDays}=await old('competition/catalog.mjs');
const {academyReadModel}=await old('players/academy.mjs');
const {academyLeague}=await old('players/academy-league.mjs');
const clubs=process.argv.slice(3);
for(const club of clubs.length?clubs:['sic','san-cirano','newman']){
  const universeId='season-'+club,managedTeamId='urba-'+club+'-first';
  const options={edition:{universeId,mode},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[]};
  let save=await initialEnvelope(MANIFEST,universeId,await createCareerInitial(options));
  const edition=save.state.edition;
  const academy=()=>academyReadModel(save.state.cycle,edition,managedTeamId);
  async function step(type,payload){
    const request=await prepareCommand({type,payload,universeId,expectedRevision:save.revision,commandId:'cmd-'+save.revision});
    const decision=await transition(save,request.command);
    assert.equal(decision.accepted,true,decision.reasonCodes?.join(','));
    save=(await prepareNext(save,request,decision,MANIFEST)).envelope;
  }
  for(const [index,day] of seasonDays(edition).entries()){
    const round=index+1;
    const f=edition.fixtures.find(x=>x.round===round&&[x.homeTeamId,x.awayTeamId].includes(managedTeamId));
    await step('PLAY',{fixtureId:f.fixtureId});
    assert.equal(academy().results.length,round);
    await step('RIVALS',{round});
    await step('CLOSE_WEEK',{day:day+1,dispositions:[],clubManagement:true});
    assert.equal(academy().results.length,round);
    if(round===2)break;
  }
  const current=await import('../career/career.mjs');
  const rebuilt=await current.createVerifier()(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(rebuilt.envelope.state.cycle.academy,save.state.cycle.academy);
  const prev=save.state.cycle;
  const request=await prepareCommand({type:'TRAIN',universeId,expectedRevision:save.revision,commandId:'upgrade',payload:{day:seasonDays(edition)[2]-4,plan:{focus:'SKILLS',minutes:60}}});
  const d=await current.transition(save,request.command);
  assert.ok(d.accepted,d.reasonCodes);
  const revised=(await prepareNext(save,request,d,MANIFEST)).envelope;
  const restored=(await current.createVerifier()(JSON.parse(JSON.stringify(revised)))).envelope.state.cycle;
  assert.equal(restored.alignedAt.through,2);
  assert.deepEqual(restored.academy.results,prev.academy.results);
  const {academyLeague:league}=await import('../players/academy-league.mjs');
  const {academyReadModel:view}=await import('../players/academy.mjs');
  let count=0;
  for(const level of ['M19','M17','M16','M15']){
    const a=academyLeague(prev,edition,managedTeamId,level,academyReadModel(prev,edition,managedTeamId,level),true);
    const b=league(restored,edition,managedTeamId,level,view(restored,edition,managedTeamId,level),true);
    for(const [key,row] of Object.entries(a.squads)){
      assert.deepEqual(row.fixtures.filter(f=>f.round<=2),b.squads[key].fixtures.filter(f=>f.round<=2));
      count+=row.fixtures.filter(f=>f.round<=2).length;
    }
  }
  console.log(club,restored.alignedAt,count)
}
