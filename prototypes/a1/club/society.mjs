import {squads} from '../competition/top14-squads.mjs';

// Scenario ranges supplied for the game. Only the starting point is bounded by them.
export const ranges={
 cuba:[12000,14000],casi:[10000,12000],sic:[9000,11000],'belgrano-athletic':[8000,10000],
 'atletico-del-rosario':[7500,9500],'regatas-bella-vista':[5000,6500],newman:[4500,6000],
 'la-plata':[4000,5500],alumni:[3500,5000],'hindu-club':[3500,4500],
 'buenos-aires-crc':[3000,4000],'los-tilos':[2500,3500],'san-luis-2':[2200,3200],'san-cirano':[2000,3000]
};
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const hundredths=n=>Math.round(n*100)/100;
const skillMean=(players,id,pack)=>{
 const group=Object.values(players).filter(p=>p.teamId===id&&(p.position<=8)===pack);
 const keys=pack?['carry','defense','ruck']:['passing','kicking','defense'];
 return hundredths(group.reduce((sum,p)=>sum+keys.reduce((n,k)=>n+p.attributes[k],0),0)/(3*group.length));
};
export function newSociety(s,managed,from){
 const teams={};
 for(const [slug,[min,max]] of Object.entries(ranges)){
  const id='urba-'+slug+'-first',initial=(min+max)/2;
  const {forwards,backs,overall}=squads[id];
  teams[id]={initial,count:initial,change:0,rep:35,forwards,backs,overall,form:0,
   pack:skillMean(s.players,id,true),line:skillMean(s.players,id,false)};
 }
 return {from,managed,teams};
}
export function nextCount(team,rep){
 const target=Math.round(team.initial*(1+(rep-35)*.004));
 const gap=target-team.count;
 // Approach the new equilibrium over many payments, at most 0.6% a month.
 return team.count+Math.sign(gap)*Math.min(Math.ceil(Math.abs(gap)/10),Math.floor(team.count*.006));
}
export function renewMembers(society,reputation){
 const teams={};
 for(const [id,t] of Object.entries(society.teams)){
  const count=nextCount(t,id===society.managed?reputation:t.rep);
  teams[id]={...t,count,change:count-t.count};
 }
 return {...society,teams};
}
export function grades(t){
 const trend=t.form*.02;
 const grade=k=>hundredths(clamp(t[k]+trend,55,99));
 return {overall:grade('overall'),forwards:grade('forwards'),backs:grade('backs'),opening:t.overall};
}
// Only count fixtures with results. Compare the margin to the expectation
// from the opening grades, without letting a blowout dominate a season.
export function rateRound(s,e,round,log){
 const f=s.finances,league=f.society,teams={...league.teams};
 for(const match of e.fixtures){
  if(match.round!==round)continue;
  const {homeTeamId:h,awayTeamId:a,fixtureId:id}=match;
  let score=s.rivalResults[id]?.score;
  if(s.confirmed[id]){
   score={[h]:0,[a]:0};
   for(let i=log.length-1;i>=0&&log[i].fixtureId===id;i--){
    const event=log[i];
    if(event.type==='SCORE')score[event.teamId]+=event.payload.points;
   }
  }
  if(!score)continue;
  const expected=clamp((teams[h].overall-teams[a].overall)*.8+1.5,-12,12);
  const performance=clamp((score[h]-score[a]-expected)/15,-1,1);
  for(const id of [h,a]){
   const t=teams[id],form=hundredths(t.form+(id===h?performance:-performance));
   teams[id]={...t,form,rep:clamp(35+Math.round((t.overall-squads[id].overall)*2+form*.8),0,100)};
  }
 }
 return {...s,finances:{...f,society:{...league,teams}}};
}
export function nextRatings(f,players){
 const league=f.society,teams={};
 for(const [id,t] of Object.entries(league.teams)){
  const pack=skillMean(players,id,true),line=skillMean(players,id,false);
  const update=(grade,growth)=>hundredths(clamp(grade+clamp(t.form*.19+growth*1.2,-3,3),55,99));
  teams[id]={...t,form:0,pack,line,overall:update(t.overall,(pack-t.pack+line-t.line)/2),
   forwards:update(t.forwards,pack-t.pack),backs:update(t.backs,line-t.line)};
 }
 const reputation=clamp(f.reputation+Math.round(league.teams[league.managed].form*.4),0,100);
 return {...f,reputation,society:{...league,teams}};
}
export function teamForm(p,league){
 const t=league?.teams[p.teamId];
 if(!t)return p;
 // A small shared effect on execution, applied to match inputs only.
 const base=squads[p.teamId],group=p.position<=8?'forwards':'backs';
 const shift=clamp((t.overall-base.overall+t[group]-base[group]+.04*t.form)/16,-.75,.75);
 if(!shift)return p;
 const attributes={...p.attributes};
 for(const k of ['carry','passing','defense','ruck'])attributes[k]=clamp(attributes[k]+shift,1,20);
 return {...p,attributes};
}
