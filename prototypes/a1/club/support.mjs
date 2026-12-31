import {derby} from './press.mjs';
// Approximate venue coordinates for simulation only, not stadium capacities.
const venue={
  'san-cirano':[34.70,58.49],sic:[34.50,58.54],casi:[34.47,58.51],cuba:[34.51,58.68],
  'hindu-club':[34.50,58.64],alumni:[34.47,58.75],newman:[34.40,58.69],
  'belgrano-athletic':[34.57,58.46],'regatas-bella-vista':[34.56,58.69],
  'los-tilos':[34.90,57.99],'san-luis-2':[34.93,58.01],'la-plata':[34.91,58.04],
  'atletico-del-rosario':[32.94,60.66],'buenos-aires-crc':[34.48,58.67]
};
function sectors(f,match,h,a,seed){
  const coords=id=>venue[id.slice(5,-6)], [x,y]=coords(h),[u,v]=coords(a);
  const km=Math.round(Math.hypot((x-u)*111,(y-v)*92)*1.2);
  const classic=derby(h,a),final=match.stage==='FINAL',neutral=!!match.neutral;
  const weather=match.weather??(seed%9===1?'RAIN':'CLEAR');
  const hour=Number(match.localTime?.slice(0,2)??15);
  const stakes=(classic?1.36:1)*(final?1.7:1)*(weather==='RAIN'?.77:1)*(hour<13||hour>19?.89:1);
  const {clubs}=f;
  const fans=(id,distance,share)=>{
    const c=clubs[id],rep=id===f.owner?f.reputation:c.reputation;
    const place=1+Object.values(clubs).filter(t=>t.points>c.points).length;
    const race=c.played>=4?(8-place)*.016:0;
    const loyalty=.88+.12*Math.min(1,c.count/c.base);
    return Math.round(c.count*(.155+seed/1009*.067)*share*stakes*loyalty*
      (1+race+(rep-55)*.0035)*(1-.12*slump(c))/(1+distance/85));
  };
  const cap=match.capacity??(neutral?9500:Math.round(1600+clubs[h].base*.25));
  const raw=[fans(h,neutral?match.homeKm??km/2:0,1),fans(a,neutral?match.awayKm??km/2:km,neutral?1:.32),
    Math.round(cap*(neutral?.12:classic?.04:.012)*stakes)];
  const ratio=Math.min(1,cap/Math.max(1,raw.reduce((s,n)=>s+n,0)));
  const [local,visitors,other]=raw.map(n=>Math.floor(n*ratio));
  return {local,visitors,other,total:local+visitors+other,capacity:cap,km,classic,final,neutral,weather,
    homeSlump:slump(clubs[h]),awaySlump:slump(clubs[a])};
}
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
  if(f.livingFrom)return sectors(f,fixture,h,a,seed);
  const demand=.16+seed/1009*.08;
  const turnout=(c,id,share)=>Math.round(c.count*share*
    (1+((id===f.owner?f.reputation:c.reputation)-35)*.002)*(1-.12*slump(c)));
  const local=turnout(home,h,demand);
  const visitors=Math.min(turnout(away,a,demand*.16),Math.floor(home.count*.09));
  return {local,visitors,total:local+visitors,homeSlump:slump(home),awaySlump:slump(away)};
}
