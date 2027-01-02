import {canonicalHash} from '../deterministic.ts';
import {simulateMatch} from '../match/engine.mjs';
import {confirmFixture,initialState,reconstruct} from '../integration/confirm.mjs';
import {validateEdition,buildMatch,pinned,requireThat,freeze} from './catalog.mjs';
import {award,ruleset,SYNTHETIC,DOCUMENTARY} from './rules.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0,sum=xs=>xs.reduce((a,b)=>a+b,0);
const row=id=>({teamId:id,played:0,wins:0,draws:0,losses:0,points:0,pointsFor:0,pointsAgainst:0,triesFor:0,triesAgainst:0,bo:0,bd:0,administrativeDelta:0});
const values=(r,mini)=>[...(mini?[r.points]:[]),r.wins,r.pointsFor-r.pointsAgainst,r.pointsFor,r.triesFor-r.triesAgainst,r.triesFor];
const compareVec=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return b[i]-a[i];return 0};
function split(rows,key){
 const s=[...rows].sort((a,b)=>compareVec(key(a),key(b))||cmp(a.teamId,b.teamId)),groups=[];
 for(const r of s){if(!groups.length||compareVec(key(groups.at(-1)[0]),key(r)))groups.push([]);groups.at(-1).push(r)}return groups;
}
function addRows(rows,g){
 for(let i=0;i<2;i++){const r=rows.get(g.teams[i]),o=1-i,s=g.score[i],a=g.awards[i];
 r.played++;r.wins+=Number(s>g.score[o]);r.draws+=Number(s===g.score[o]);r.losses+=Number(s<g.score[o]);
 r.pointsFor+=s;r.pointsAgainst+=g.score[o];r.triesFor+=g.tries[i];r.triesAgainst+=g.tries[o];r.bo+=a.bo;r.bd+=a.bd;r.points+=g.effectivePoints[i];r.administrativeDelta+=g.effectivePoints[i]-a.points}
}
// Explicit adjudication of a completed match only. Unplayed and annulled matches need a separate contract.
function resolutionsFor(e,games,decisions){
 requireThat(Array.isArray(decisions),'ADMIN_DECISIONS');const seen=new Set(),affected=new Set();
 for(const d of decisions){
  requireThat(d&&Object.keys(d).length===6&&['resolutionId','editionId','fixtureId','sourceRef','points','cedingTeamIds'].every(k=>Object.hasOwn(d,k))&&typeof d.resolutionId==='string'&&d.resolutionId.length>0&&!seen.has(d.resolutionId)&&d.editionId===e.editionId&&typeof d.sourceRef==='string'&&d.sourceRef.trim().length>0,'ADMIN_RESOLUTION');
  const g=games.find(x=>x.fixtureId===d.fixtureId);
  requireThat(g&&!affected.has(d.fixtureId)&&Array.isArray(d.points)&&d.points.length===2&&d.points.every(n=>Number.isInteger(n)&&n>=0&&n<=5)&&Array.isArray(d.cedingTeamIds)&&d.cedingTeamIds.length>0&&new Set(d.cedingTeamIds).size===d.cedingTeamIds.length&&d.cedingTeamIds.every(t=>g.teams.includes(t)),'ADMIN_UNSUPPORTED_OR_DUPLICATE');
  g.effectivePoints=[...d.points];g.cedingTeamIds=[...d.cedingTeamIds].sort(cmp);g.resolutionId=d.resolutionId;g.resolutionSource=d.sourceRef;seen.add(d.resolutionId);affected.add(d.fixtureId);
 }
}
function ranking(rows,games,r,priorRank,resolvePartial=false){
 const diagnostics=[],groups=[];
 for(const tied of split(rows,x=>[x.points])){
  if(tied.length===1){groups.push(tied);continue}
  if(r.tiebreak==='SYNTHETIC_GLOBAL_ID'){groups.push(...[...tied].sort((a,b)=>compareVec(values(a,false),values(b,false))||cmp(a.teamId,b.teamId)).map(x=>[x]));continue}
  const ids=new Set(tied.map(x=>x.teamId)),mini=new Map(tied.map(x=>[x.teamId,row(x.teamId)])),direct=games.filter(g=>g.teams.every(t=>ids.has(t))),excluded=new Set(direct.flatMap(g=>g.cedingTeamIds));
  for(const g of direct)if(!g.teams.some(t=>excluded.has(t)))addRows(mini,g);
  const partitions=split(tied,x=>values(mini.get(x.teamId),true));
  for(const group of partitions){
   if(group.length===1){groups.push(group);continue}
   if(!resolvePartial&&tied.length>2&&partitions.length>1){groups.push(group);diagnostics.push({reason:'PARTIAL_MULTIWAY_MINITABLE_INTERPRETATION',teamIds:group.map(x=>x.teamId)});continue}
   for(const global of split(group,x=>values(x,false))){
    if(global.length===1){groups.push(global);continue}
    const ranks=global.map(x=>priorRank?.[x.teamId]);
    if(ranks.every(n=>Number.isInteger(n)&&n>0)&&new Set(ranks).size===ranks.length)groups.push(...[...global].sort((a,b)=>priorRank[a.teamId]-priorRank[b.teamId]).map(x=>[x]));
    else{groups.push(global);diagnostics.push({reason:'PRIOR_RANK_REQUIRED',teamIds:global.map(x=>x.teamId)})}
   }
  }
 }
 let position=1;const ranked=[];for(const g of groups){for(const x of g)ranked.push({...x,rank:position,tied:g.length>1});position+=g.length}return {rows:ranked,diagnostics};
}
// Confirmed career results and the live checkpoint share the same ranking.
// Continue with global stats for any residual multi-way tie, per the 2027 brief.
export function top14Table(clubs,results,priorRank){
 const rows=new Map(clubs.map(c=>[c.teamId,{...row(c.teamId),name:c.name}]));
 const games=results.map(result=>{
  const teams=Object.keys(result.score),score=teams.map(id=>result.score[id]),tries=teams.map(id=>result.tries[id]??0);
  const awards=award(DOCUMENTARY,score,tries);
  const g={teams,score,tries,awards,effectivePoints:result.effectivePoints??awards.map(a=>a.points),cedingTeamIds:result.cedingTeamIds??[]};
  addRows(rows,g);
  return g;
 });
 return ranking([...rows.values()],games,ruleset(DOCUMENTARY),priorRank,true).rows.map(r=>({...r,bonus:r.bo+r.bd}));
}
function blocks(log){
 requireThat(Array.isArray(log),'COMPETITION_LOG');const out=[],seen=new Set();
 for(const event of log){const id=event?.fixtureId;requireThat(typeof id==='string','EVENT_FIXTURE');if(out.at(-1)?.id!==id){requireThat(!seen.has(id),'NONCONTIGUOUS_OR_DUPLICATE_LOG');seen.add(id);out.push({id,events:[]})}out.at(-1).events.push(event)}return out;
}
export function projectSeason(edition,log,{seed='00112233445566778899aabbccddeeff',rulesetId=SYNTHETIC,priorRank=null,administrativeDecisions=[]}={}){
 const e=validateEdition(edition),r=ruleset(rulesetId),pins=e.fixtures.map(f=>pinned(buildMatch(e,f.fixtureId,seed)));
 const rebuilt=reconstruct({fixtures:pins,results:[],table:{},exposureMs:{}},e.universeId,log);
 const byId=new Map(rebuilt.results.map(x=>[x.fixtureId,x])),fixtureMap=new Map(e.fixtures.map(f=>[f.fixtureId,f]));
 const games=blocks(log).map(b=>{
  const f=fixtureMap.get(b.id),result=byId.get(b.id);requireThat(f&&result,'RESULT_OUTSIDE_EDITION');
  const teams=[f.homeTeamId,f.awayTeamId],score=teams.map(t=>result.score[t]),tries=teams.map(t=>b.events.filter(x=>x.type==='SCORE'&&x.teamId===t&&x.payload.kind==='TRY').length);
  requireThat(!b.events.some(x=>x.type==='SCORE'&&x.payload.kind==='PENALTY_TRY'),'PENALTY_TRY_UNSUPPORTED');
  const awards=award(r.id,score,tries);return {fixtureId:f.fixtureId,round:f.round,teams,score,tries,awards,effectivePoints:awards.map(x=>x.points),cedingTeamIds:[],resolutionId:null};
 }).sort((a,b)=>a.round-b.round||cmp(a.fixtureId,b.fixtureId));
 resolutionsFor(e,games,administrativeDecisions);
 const table=new Map(e.clubs.map(c=>[c.teamId,row(c.teamId)]));for(const g of games)addRows(table,g);
 const ranked=ranking([...table.values()],games,r,priorRank),totals=games.map(g=>sum(g.score)),margins=games.map(g=>Math.abs(g.score[0]-g.score[1]));
 const describe=xs=>{if(!xs.length)return null;const mean=sum(xs)/xs.length,s=[...xs].sort((a,b)=>a-b);return {mean,sd:Math.sqrt(sum(xs.map(x=>(x-mean)**2))/xs.length),min:s[0],max:s.at(-1),median:(s[Math.floor((s.length-1)/2)]+s[Math.ceil((s.length-1)/2)])/2}};
 return freeze({universeId:e.universeId,editionId:e.editionId,stageId:e.stageId,ruleset:r,complete:games.length===e.fixtures.length,confirmed:games.length,scheduled:e.fixtures.length,byes:e.byes.length,rows:ranked.rows,diagnostics:ranked.diagnostics,games,statistics:{points:describe(totals),margin:describe(margins),tries:describe(games.map(g=>sum(g.tries))),homeWins:games.filter(g=>g.score[0]>g.score[1]).length,awayWins:games.filter(g=>g.score[0]<g.score[1]).length,draws:margins.filter(x=>x===0).length,narrow:margins.filter(x=>x>=1&&x<=7).length,bigMargins:margins.filter(x=>x>=30).length,bo:sum(ranked.rows.map(x=>x.bo)),bd:sum(ranked.rows.map(x=>x.bd))}});
}
// In-memory season; existing domain reducer, not a second authoritative persisted table.
export async function simulateSeason(edition,{seed='00112233445566778899aabbccddeeff'}={}){
 const e=validateEdition(edition),matches=e.fixtures.map(f=>buildMatch(e,f.fixtureId,seed));
 let env={universeId:e.universeId,state:initialState(e.universeId,matches.map(pinned)),simDate:e.startDate,eventCursor:0,log:[],cursors:{}};
 const interrupted=[],resultHashes=[];
 for(const match of matches){
  const result=await simulateMatch(match),fixtureId=match.input.fixtureId;
  if(result.status!=='COMPLETED'){interrupted.push({fixtureId,diagnostics:result.diagnostics});continue}
  const command={universeId:e.universeId,commandId:'confirm-'+fixtureId,expectedRevision:env.state.results.length,type:'CONFIRM_FIXTURE',payload:{fixtureId,resultRevision:match.resultRevision,log:result.events}},d=confirmFixture(env,command);
  requireThat(d.accepted,'CONFIRM_REJECTED:'+d.reasonCodes?.join(','));
  env={...env,state:d.state,simDate:d.simDate,log:[...env.log,...d.appendEvents],cursors:d.cursors,eventCursor:env.log.length+d.appendEvents.length};resultHashes.push({fixtureId,hash:result.logHash});
 }
 const synthetic=projectSeason(e,env.log,{seed}),documentary=projectSeason(e,env.log,{seed,rulesetId:DOCUMENTARY});
 return {envelope:env,interrupted,resultHashes,synthetic,documentary,seasonHash:await canonicalHash({resultHashes,synthetic,documentary})};
}
