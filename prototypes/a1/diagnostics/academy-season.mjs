// Node 22.16.0 --experimental-strip-types diagnostics/academy-season.mjs [club]
import assert from 'node:assert/strict';
import {createCareerInitial,createVerifier,transition,MANIFEST} from '../career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from '../persistence/envelope.mjs';
import {TOP14_RATED,seasonDays} from '../competition/catalog.mjs';
import {academyReadModel} from '../players/academy.mjs';
import {academyLeague} from '../players/academy-league.mjs';

for(const club of process.argv.length>2?process.argv.slice(2):['sic','san-cirano','newman']){
  const universeId='season-'+club,managedTeamId='urba-'+club+'-first';
  const options={edition:{universeId,mode:TOP14_RATED},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[]};
  let save=await initialEnvelope(MANIFEST,universeId,await createCareerInitial(options));
  const edition=save.state.edition;
  const academy=()=>academyReadModel(save.state.cycle,edition,managedTeamId);
  async function step(type,payload){
    const request=await prepareCommand({type,payload,universeId,expectedRevision:save.revision,commandId:'cmd-'+save.revision});
    const decision=await transition(save,request.command);
    assert.equal(decision.accepted,true,decision.reasonCodes?.join(','));
    save=(await prepareNext(save,request,decision,MANIFEST)).envelope;
  }
  let promoted;
  for(const [index,day] of seasonDays(edition).entries()){
    const round=index+1;
    const f=edition.fixtures.find(x=>x.round===round&&[x.homeTeamId,x.awayTeamId].includes(managedTeamId));
    if(round===4)await step('ACADEMY_PLAY',{round,focus:'CONTACT'});
    await step('PLAY',{fixtureId:f.fixtureId});
    assert.equal(academy().results.length,round);
    await step('RIVALS',{round});
    await step('CLOSE_WEEK',{day:day+1,dispositions:[],clubManagement:true});
    assert.equal(academy().results.length,round);
    if(round===2){
      const player=academy().players.find(p=>p.replacements.length);
      promoted=player.playerId;
      await step('ACADEMY_PROMOTE',{prospectId:promoted,replacesId:player.replacements[0]});
    }
    if(round===13||round===26){
      const loaded=await createVerifier()(JSON.parse(JSON.stringify(save)));
      assert.deepEqual(loaded.envelope.state.cycle.academy,save.state.cycle.academy);
      assert.equal(loaded.totals.results.length,round*7);
      save=loaded.envelope;
    }
  }
  const s=save.state.cycle;
  const checks={};
  for(const level of ['M19','M17','M16','M15']){
    const view=academyLeague(s,edition,managedTeamId,level,academyReadModel(s,edition,managedTeamId,level),true);
    checks[level]={};
    for(const [letter,group] of Object.entries(view.squads)){
      const played=group.fixtures.filter(f=>Number.isInteger(f.homeScore)&&Number.isInteger(f.awayScore)).length;
      assert.equal(played,group.fixtures.length);
      assert.equal(group.table.reduce((n,row)=>n+row.played,0),2*played);
      assert.equal(group.table.reduce((n,row)=>n+row.difference,0),0);
      assert.ok(group.table.every(row=>row.played===row.won+row.drawn+row.lost&&row.points===4*row.won+2*row.drawn+row.bonus));
      checks[level][letter]=[group.results.length,played];
    }
  }
  const group=academy();
  assert.equal(new Set(group.results.map(r=>r.round)).size,26);
  assert.equal(group.players.find(p=>p.playerId===promoted).appearances,2);
  assert.equal(group.players.reduce((n,p)=>n+p.points,0),group.results.reduce((n,r)=>n+r.score,0));
  assert.ok(group.players.every(p=>p.minutes===p.appearances*70));
  console.log(JSON.stringify({club,checks,automatic:group.results.filter(r=>r.automatic).length,
    minutes:group.players.reduce((n,p)=>n+p.minutes,0),promoted,points:group.players.reduce((n,p)=>n+p.points,0),checksum:save.checksum}));
}
