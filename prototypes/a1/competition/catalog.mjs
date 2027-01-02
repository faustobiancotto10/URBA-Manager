import {canonicalJSON} from '../deterministic.ts';
import {ENGINE_VERSION,RNG_VERSION} from '../match/versions.mjs';
import {STRICT_SPORT_PROFILE} from '../sport-validation.mjs';
import {realClubs,officialRounds} from './top14-data.mjs';
import {urbaRating} from './urba-ratings.mjs';
import {TOP14_SQUADS,squads,squadBias} from './top14-squads.mjs';
export const TOP14='urba-top14-2027-v1';
export const TOP14_RATED='urba-top14-2027-rated-v1';
const ratedMode=mode=>mode===TOP14_RATED||mode===TOP14_SQUADS;
const top14Mode=mode=>mode===TOP14||ratedMode(mode);
export const isRatedTop14=e=>ratedMode(e.catalogVersion);
export const isTop14=e=>top14Mode(e.catalogVersion);
export const realTeamId=i=>'urba-'+realClubs[i].url.split('/').at(-1)+'-first';
export const requireThat=(ok,code)=>{if(!ok)throw Error(code)};
export const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,31}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const days=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const pad=n=>String(n).padStart(2,'0'),clamp=x=>Math.min(19,Math.max(2,x));
function club(i,identity){
 const clubId=identity?.clubId??'fictional-club-'+pad(i),teamId=clubId+'-first',strength=identity?.strength??(i%7)-3;
 const players=Array.from({length:23},(_,j)=>{
  const n=j+1,slot=identity?.squad?.slots[j],position=slot?.position??(n<=15?n:n-15);
  const bias=slot?squadBias(teamId,position):strength;
  const physical=clamp(12+bias+(n%4)-1);
  const attributes={carry:physical,defense:physical,passing:clamp(11+bias+(n%5)-2),
   goalKicking:clamp((position===10?16:8)+bias),kicking:clamp((position>=9?14:7)+Math.sign(bias)),ruck:physical};
  // A figure's advantage belongs to the selected player, not to his shirt.
  if(slot?.star){
   const skills=position<=8?['carry','defense','ruck']:position<=10?['passing','kicking','goalKicking']:['carry','defense','kicking'];
   for(const skill of skills)attributes[skill]=clamp(attributes[skill]+3);
  }
  return {playerId:slot?.playerId??teamId+'-p'+pad(n),position,attributes};
 });
 return {clubId,teamId,name:identity?.name??'Club ficticio '+pad(i),origin:identity?'DOCUMENTED_CLUB':'SYNTHETIC',category:'ADULT_FIRST_XV',strength,players,tactics:{carryBias:.35+(i%5)*.075,width:.35+(i%4)*.1,defensivePressure:.35+(i%3)*.15,pace:.35+(i%5)*.075,kickBias:.35+(i%4)*.1}};
}
// Only publications constructed and recursively frozen here are cacheable.
// Deserialized input must still match an independently built edition.
const publications=new WeakMap();
function publish(edition){
 freeze(edition);
 publications.set(edition,{});
 return edition;
}
export function editionIdentity(edition){
 const memo=publications.get(edition);
 return memo?(memo.identity??=canonicalJSON(edition)):canonicalJSON(edition);
}
function makeTop14(options){
 const {universeId='urba-career',mode,season=2027}=options;
 requireThat(id(universeId)&&Number.isInteger(season)&&season>=2027&&season<=2099&&Object.keys(options).every(k=>['mode','universeId','season'].includes(k)),'EDITION_INPUT');
 // Reuse the spacing (including rest weekends) of the documented season.
 const base=officialRounds[0].date;
 const target=season+base.slice(4);
 const shift=7*Math.round((Date.parse(target)-Date.parse(base))/604800000);
 const origin=season===2027?'DOCUMENTED_FIXTURE':'GENERATED';
 const editionId='top14-'+season,stageId=editionId+'-regular';
 const clubs=realClubs.map((source,index)=>{
  const teamId=realTeamId(index);
  const identity={clubId:teamId.slice(0,-6),name:source.name};
  if(mode===TOP14_RATED)identity.strength=urbaRating(teamId);
  if(mode===TOP14_SQUADS){
   identity.squad=squads[teamId];
   identity.strength=squadBias(teamId);
  }
  return club(index+1,identity);
 });
 const fixtures=officialRounds.flatMap(date=>date.games.map(([home,away],index)=>({
  universeId,editionId,stageId,round:date.round,localDate:days(date.date,shift),timezone:'America/Argentina/Buenos_Aires',
  fixtureId:stageId+'-r'+pad(date.round)+'-p'+pad(index+1),localTime:'15:30',scheduleRevision:1,resultRevision:1,
  homeTeamId:clubs[season%2?home:away].teamId,awayTeamId:clubs[season%2?away:home].teamId,origin
 })));
 return publish({catalogVersion:mode,origin,universeId,editionId,season,clubCount:clubs.length,
  startDate:fixtures[0].localDate,stageId,roundCount:officialRounds.length,clubs,fixtures,byes:[]});
}

export function fixtureDay(edition,fixture){
 return isTop14(edition)?5+(Date.parse(fixture.localDate)-Date.parse(edition.startDate))/86400000:(fixture.round-1)*7+5;
}
export function seasonDays(edition){
 if(!isTop14(edition))return Array.from({length:edition.roundCount},(_,index)=>index*7+5);
 const memo=publications.get(edition);
 if(memo?.days)return memo.days.slice();
 const days=officialRounds.map(row=>fixtureDay(edition,edition.fixtures[(row.round-1)*(edition.clubCount/2)]));
 if(memo)memo.days=days.slice();
 return days;
}
export function makeEdition(options={}){
 if(top14Mode(options.mode))return makeTop14(options);
 const {universeId='synthetic-u',editionId='synthetic-2027',season=2027,clubCount=14,startDate='2027-03-13'}=options;
 requireThat(Object.keys(options).every(k=>['universeId','editionId','season','clubCount','startDate'].includes(k)),'EDITION_OPTIONS');
 requireThat(id(universeId)&&id(editionId)&&Number.isInteger(season)&&season>=2000&&season<=2099&&Number.isInteger(clubCount)&&clubCount>=2&&clubCount<=32&&date(startDate)&&Number(startDate.slice(0,4))===season,'EDITION_INPUT');
 const clubs=Array.from({length:clubCount},(_,i)=>club(i+1)),stageId=editionId+'-regular',fixtures=[],byes=[],circle=clubs.map(c=>c.teamId);
 if(circle.length%2)circle.push(null);const rounds=circle.length-1;
 for(let r=0;r<rounds;r++){
  for(let j=0;j<circle.length/2;j++){
   let a=circle[j],b=circle[circle.length-1-j];if(j===0?r%2===1:j%2===1)[a,b]=[b,a];
   for(let leg=0;leg<2;leg++){
    const round=r+1+leg*rounds,localDate=days(startDate,(round-1)*7);
    requireThat(Number(localDate.slice(0,4))===season,'SEASON_DATE_RANGE');
    const shared={universeId,editionId,stageId,round,localDate,timezone:'America/Argentina/Buenos_Aires'};
    if(a===null||b===null)byes.push({...shared,teamId:a??b});
    else fixtures.push({...shared,fixtureId:stageId+'-r'+pad(round)+'-p'+pad(j+1),localTime:'15:30',scheduleRevision:1,resultRevision:1,homeTeamId:leg?b:a,awayTeamId:leg?a:b,origin:'GENERATED'});
   }
  }
  circle.splice(1,0,circle.pop());
 }
 const order=(a,b)=>a.round-b.round||((a.fixtureId??a.teamId)<(b.fixtureId??b.teamId)?-1:1);
 fixtures.sort(order);byes.sort(order);
 return publish({catalogVersion:'synthetic-clubs-v1',origin:'SYNTHETIC',universeId,editionId,season,clubCount,startDate,stageId,roundCount:rounds*2,clubs,fixtures,byes});
}
export function validateEdition(e){
 requireThat(e&&typeof e==='object','EDITION_INPUT');
 if(publications.has(e))return e;
 const expected=isTop14(e)?makeTop14({mode:e.catalogVersion,universeId:e.universeId,season:e.season}):makeEdition({universeId:e.universeId,editionId:e.editionId,season:e.season,clubCount:e.clubCount,startDate:e.startDate});
 requireThat(editionIdentity(expected)===canonicalJSON(e),'CATALOG_MISMATCH');return expected;
}
export function matchInput(e,fixtureId,seed='00112233445566778899aabbccddeeff'){return buildMatch(validateEdition(e),fixtureId,seed)}
export function buildMatch(e,fixtureId,seed){
 requireThat(typeof seed==='string'&&/^[0-9a-f]{32}$/.test(seed),'SEASON_SEED');
 const f=e.fixtures.find(x=>x.fixtureId===fixtureId);requireThat(f,'UNKNOWN_FIXTURE');
 const scope={universeId:e.universeId,fixtureId,windowId:fixtureId+'-window'},teams=[],snapshots=[],snapshotRevisions={},selectionRevisions={},tactics={};
 for(const teamId of [f.homeTeamId,f.awayTeamId]){
  const c=e.clubs.find(x=>x.teamId===teamId),starters=[],bench=[];
  for(const [i,p] of c.players.entries()){
   const {playerId,position,attributes}=p,snapshotRevision=1;
   snapshots.push({...scope,teamId,playerId,snapshotRevision,eligiblePositions:[position],frontRowEligibility:position<=3?[position]:[],availability:'AVAILABLE',allowedMinutes:100,attributes:{...attributes}});
   snapshotRevisions[playerId]=snapshotRevision;
   if(i<15)starters.push({playerId,position});else bench.push({playerId,eligiblePositions:[position]});
  }
  teams.push({teamId,fixtureId,windowId:scope.windowId,selectionRevision:1,starters,bench,plannedSubstitutions:[{outPlayerId:starters[0].playerId,inPlayerId:bench.find(p=>p.eligiblePositions.includes(1)).playerId,period:1,notBeforeClockMs:1200000}]});
  selectionRevisions[teamId]=1;tactics[teamId]={...c.tactics};
 }
 const phaseModel=isTop14(e)?{phaseModel:'top14-phase-v1'}:{};
 return {input:{...scope,...phaseModel,teams,snapshots,sportProfile:STRICT_SPORT_PROFILE},pins:{...scope,...phaseModel,sportProfile:STRICT_SPORT_PROFILE,homeTeamId:f.homeTeamId,awayTeamId:f.awayTeamId,snapshotRevisions,selectionRevisions},resultRevision:f.resultRevision,seed,tactics,engineVersion:ENGINE_VERSION,rngVersion:RNG_VERSION};
}
export const pinned=f=>({input:f.input,pins:f.pins,resultRevision:f.resultRevision});
