import {feeEffect} from './business.mjs';
import {formAfter} from './support.mjs';
import {squads} from '../competition/top14-squads.mjs';

// Simulation ranges supplied by the designers, not audited club records.
export const ranges={
  cuba:[12000,14000],casi:[10000,12000],sic:[9000,11000],
  'belgrano-athletic':[8000,10000],'atletico-del-rosario':[7500,9500],
  'regatas-bella-vista':[5000,6500],newman:[4500,6000],'la-plata':[4000,5500],
  alumni:[3500,5000],'hindu-club':[3500,4500],'buenos-aires-crc':[3000,4000],
  'los-tilos':[2500,3500],'san-luis-2':[2200,3200],'san-cirano':[2000,3000]
};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const mapClubs=(clubs,fn)=>Object.fromEntries(Object.entries(clubs).map(([id,c])=>[id,fn(c,id)]));
export function initialClubs(){
  return mapClubs(squads,({overall},id)=>{
    const [low,high]=ranges[id.slice(5,-6)];
    const base=(low+high)/2;
    return {base,count:base,change:0,reputation:35,overall,opening:overall,previous:overall,played:0,form:0};
  });
}
export function legacyMembership(c,reputation){
  // Approach a long-run target over many months, at most 0.6% per month.
  const target=Math.round(c.base*(1+(reputation-35)*.004));
  const gap=target-c.count,limit=Math.floor(c.count*.006);
  const change=Math.sign(gap)*Math.min(limit,Math.ceil(Math.abs(gap)/18));
  return {...c,reputation,change,count:c.count+change};
}
// Opening ranges anchor ordinary seasons. Sustained high reputation lets
// every club approach the same audience over successive seasons.
export function nextMembership(c,reputation){
  const appeal=clamp((reputation-45)/55,0,1);
  const anchored=c.base*(1+(reputation-35)*.004);
  const target=Math.round(anchored+(18000-anchored)*appeal**2);
  const gap=target-c.count;
  const limit=gap>0?Math.min(260,Math.floor(c.count*(.006+.029*appeal))):Math.floor(c.count*.012);
  const normal=Math.sign(gap)*Math.min(limit,Math.ceil(Math.abs(gap)/18));
  const change=c.slump?Math.max(1-c.count,Math.min(normal,-Math.ceil(c.count*.004*c.slump))):normal;
  return {...c,reputation,change,count:c.count+change};
}
export function forecastMembers(f,id){
  const step=f.supportFrom?nextMembership:legacyMembership;
  const c=f.clubs[id],next=step(c,id===f.owner?f.reputation:c.reputation);
  if(!f.board||id!==f.owner||c.slump)return next;
  const change=clamp(next.change+feeEffect(c,f.prices),-Math.floor(c.count*.015),Math.min(260,Math.floor(c.count*.035),18000-c.count));
  return {...next,count:c.count+change,change};
}
export function nextMonth(f){
  return mapClubs(f.clubs,(_,id)=>forecastMembers(f,id));
}
function grades(c,id){
  const base=squads[id],delta=c.overall-base.overall;
  return {overall:c.overall,forwards:clamp(base.forwards+delta,60,99),backs:clamp(base.backs+delta,60,99)};
}
export function clubSummary(f){
  return mapClubs(f.clubs,(c,id)=>({
    losses:c.losses??0,slump:c.slump??0,...grades(c,id),previous:c.previous,opening:c.opening,count:c.count,change:c.change,
    reputation:id===f.owner?f.reputation:c.reputation
  }));
}
// Only settled fixtures count. Compare outcomes to the two opening ratings.
// One exceptional half-season can move a rating by one point, once.
export function closeRound(f,fixtures,state,events){
  const clubs={...f.clubs};
  let reputation=f.reputation;
  for(const match of fixtures){
    const {fixtureId,homeTeamId:home,awayTeamId:away}=match;
    let score=state.rivalResults[fixtureId]?.score;
    if(!score&&state.confirmed[fixtureId]){
      score={[home]:0,[away]:0};
      for(const event of events)if(event.fixtureId===fixtureId&&event.type==='SCORE')
        score[event.teamId]+=event.payload.points;
    }
    if(!score)continue;
    for(const [id,opp] of [[home,away],[away,home]]){
      const c=clubs[id],played=c.played+1;
      const outcome=Math.sign(score[id]-score[opp]);
      const expected=clamp((c.opening-clubs[opp].opening)*4,-60,60);
      const form=c.form+outcome*100-expected;
      const shift=played===13&&Math.abs(form)>=850?Math.sign(form):0;
      const prior=id===f.owner?reputation:c.reputation;
      const rep=clamp(prior+(played%4===0?Math.round(form/played/40):0),0,100);
      if(id===f.owner)reputation=rep;
      clubs[id]={...c,...(f.supportFrom?formAfter(c,outcome):{}),played,form,reputation:rep,overall:clamp(c.overall+shift,65,99)};
    }
  }
  return {...f,clubs,reputation};
}
export function renewClubs(f){
  return {...f,clubs:mapClubs(f.clubs,c=>{
    const step=c.played<8?0:clamp(Math.round(c.form/c.played/22),-3,3);
    const overall=clamp(c.opening+step,65,99);
    return {...c,...(f.supportFrom?{losses:0,slump:0}:{}),previous:c.opening,opening:overall,overall,form:0,played:0};
  })};
}
