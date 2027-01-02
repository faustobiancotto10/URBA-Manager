// Node 22.16.0 --experimental-strip-types diagnostics/academy-season.mjs [--squads] [club]
import assert from 'node:assert/strict';
import {createCareerInitial,createVerifier,transition,MANIFEST} from '../career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from '../persistence/envelope.mjs';
import {TOP14_SQUADS} from '../competition/top14-squads.mjs';
import {TOP14_RATED,seasonDays} from '../competition/catalog.mjs';
import {academyReadModel} from '../players/academy.mjs';
import {academyLeague} from '../players/academy-league.mjs';

const mode=process.argv.includes('--squads')?TOP14_SQUADS:TOP14_RATED;
const clubs=process.argv.slice(2).filter(arg=>arg!=='--squads');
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
  assert.equal(group.players.reduce((sum,p)=>sum+p.minutes,0),26*15*70);
  for(const result of group.results){
    assert.equal(new Set(result.lineup).size,15);
    if(result.round>2)assert.ok(!result.lineup.includes(promoted));
  }
  console.log(JSON.stringify({club,checks,automatic:group.results.filter(r=>r.automatic).length,
    minutes:group.players.reduce((n,p)=>n+p.minutes,0),promoted,points:group.players.reduce((n,p)=>n+p.points,0),checksum:save.checksum}));
  await step('NEXT_SEASON',{});
  const fresh=save.state.edition;
  assert.equal(fresh.season,2028);
  assert.equal(fresh.origin,'GENERATED');
  assert.equal(save.state.cycle.academy.results.length,0);
  assert.equal(save.state.cycle.history[0].m19.length,26);
  assert.equal(save.state.cycle.history[0].results.length,182);
  assert.ok(save.state.cycle.players[promoted]);
  assert.equal(save.state.cycle.players[promoted].matchMs,0);
  const first=fresh.fixtures.find(x=>x.round===1&&[x.homeTeamId,x.awayTeamId].includes(managedTeamId));
  await step('PLAY',{fixtureId:first.fixtureId});
  await step('RIVALS',{round:1});
  await step('CLOSE_WEEK',{day:seasonDays(fresh)[0]+1,dispositions:[],clubManagement:true});
  const loaded=await createVerifier()(JSON.parse(JSON.stringify(save)));
  assert.equal(loaded.totals.results.length,7);
  assert.equal(loaded.envelope.state.cycle.academy.results.length,1);
  console.log(JSON.stringify({club,season:fresh.season,match:first.fixtureId,checksum:save.checksum}));
}
