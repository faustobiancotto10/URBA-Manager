import {performance2024to2026} from './urba-results-2024-26.mjs';

const seasons=[2024,2025,2026];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const data=(teamId,level)=>performance2024to2026[teamId.slice(5,-6)]?.[level]??[];

// Rows contain year, competition ID, competition offset, position,
// matches played, wins, draws, points for, points against.
export function urbaForm(teamId,level='FIRST',letter='A'){
  const rows=data(teamId,level);
  const selected=level==='FIRST'?rows:rows.filter(row=>row[9]===letter);
  return selected.length||letter==='A'?selected:rows.filter(row=>row[9]==='A');
}

export function urbaRating(teamId,level='FIRST',letter='A'){
  const rows=urbaForm(teamId,level,letter);
  let total=0,weights=0;
  for(const [year,,division,,played,won,tied,scored,conceded] of rows){
    if(!played)continue;
    const weight=(seasons.indexOf(year)+1)*Math.min(1,played/(level==='FIRST'?20:8));
    const performance=4*((won+.5*tied)/played-.5)+clamp((scored-conceded)/played/13,-1.25,1.25);
    total+=(performance+division)*weight;
    weights+=weight;
  }
  const bias=weights?total/weights:0;
  return clamp(Math.round(bias*100)/100,-3.5,3.5);
}

export function youthDepth(teamId,level){
  const rows=data(teamId,level);
  return Math.max(...seasons.map(year=>new Set(rows.filter(row=>row[0]===year).map(row=>row[9])).size));
}
