// Top 14 game parameters, not published attendance or player data.
export const homeLift=.09;
const slump=c=>c?.slump??0;
export function formAfter(c,outcome){
  const losses=outcome<0?(c.losses??0)+1:0;
  // A draw breaks the losing streak. Confidence recovers over subsequent
  // results, so a single loss during recovery cannot reset the whole penalty.
  const level=outcome<0?Math.max(slump(c),Math.min(3,losses-3)):
    Math.max(0,slump(c)-(outcome===0?1:2));
  return {losses,slump:level};
}
export function motivation(f,id,home){
  if(!f?.supportFrom)return 0;
  return (home?homeLift:0)-slump(f.clubs[id])*.09;
}
// Summary matches already had a home term. Replace it, never stack it.
export function summaryLift(f,id,home){
  if(!f?.supportFrom)return home?.035:0;
  return motivation(f,id,home)*.32;
}
// Keep a single, immutable pre-match count for the report and the live HUD.
// Variation is keyed to the fixture, never to the score or match RNG.
export function matchCrowd(f,fixture){
  if(!f?.supportFrom)return null;
  const {homeTeamId:h,awayTeamId:a,fixtureId}=fixture;
  const home=f.clubs[h],away=f.clubs[a];
  let seed=0;
  for(const ch of fixtureId)seed=(seed*31+ch.charCodeAt(0))%1009;
  const demand=.16+seed/1009*.08;
  const turnout=(c,id,share)=>Math.round(c.count*share*
    (1+((id===f.owner?f.reputation:c.reputation)-35)*.002)*(1-.12*slump(c)));
  const local=turnout(home,h,demand);
  const visitors=Math.min(turnout(away,a,demand*.16),Math.floor(home.count*.09));
  return {local,visitors,total:local+visitors,homeSlump:slump(home),awaySlump:slump(away)};
}
