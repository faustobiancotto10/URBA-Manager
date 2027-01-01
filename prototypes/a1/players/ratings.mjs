// Public scale. Never feed rounded presentation values back into the simulator.
export const grade=n=>Number.isFinite(n)?Math.min(99,Math.max(1,Math.round(1+(n-1)*98/19))):'—';
export function grades(source){
  return Object.fromEntries(Object.entries(source).map(([k,v])=>[k,k==='stars'?v:grade(v)]));
}
// Technical profile by shirt: ball carrying, defence, passing, kicking,
// goal kicking and breakdown. Each row sums to 100.
const weights=[
  [25,25,10,3,2,35], // pack
  [10,16,38,18,5,13], // scrum-half
  [10,12,28,24,21,5], // fly-half
  [32,24,19,12,3,10], // three-quarters
  [24,22,17,22,10,5] // fullback
];
export function technical(i,a){
  const w=weights[i<=8?0:i===9?1:i===10?2:i===15?4:3];
  return [a.carry,a.defense,a.passing,a.kicking,a.goalKicking,a.ruck]
    .reduce((sum,v,k)=>sum+w[k]*v,0)/100;
}
export function publicPlayer(p){
  return {...p,overall:grade(technical(p.position,p.attributes)),attributes:grades(p.attributes),
    ...(p.rugby?{rugby:grades(p.rugby)}:{})};
}

// Centre the senior squad on this season's GRL. Keep the player's technical
// strengths, compressing the spread near 99 so the weighted GRL still fits.
const limit=n=>Math.max(1,Math.min(99,Math.round(n)));
function relativeProfile(p,overall){
  const centre=technical(p.position,p.attributes);
  const top=Math.max(...Object.values(p.attributes));
  const scale=Math.min(.7,(99-overall)/Math.max(1,top-centre));
  const project=(values,factor)=>Object.fromEntries(Object.entries(values).map(([key,value])=>
    [key,key==='stars'?value:limit(overall+(value-centre)*factor)]));
  return {...p,overall,attributes:project(p.attributes,scale),rugby:project(p.rugby,.7)};
}
export function seniorRatings(players,clubs,people){
  const teams=new Map();
  for(const p of players){
    if(!teams.has(p.teamId))teams.set(p.teamId,[]);
    teams.get(p.teamId).push(p);
  }
  const centres=new Map();
  for(const [id,team] of teams){
    if(!clubs[id])continue;
    const mean=team.reduce((n,p)=>n+p.overall,0)/team.length;
    const spread=Math.sqrt(team.reduce((n,p)=>n+(p.overall-mean)**2,0)/team.length);
    centres.set(id,{mean,spread:Math.max(1,spread)});
  }
  return players.map(p=>{
    const g=people?.[p.playerId]?.path;
    if(g)return {...relativeProfile(p,g.overall),growth:g.delta,...(p.age<=23?{projected:g.ceiling}:{})};
    const team=centres.get(p.teamId);
    if(!team)return p;
    const offset=Math.max(-4,Math.min(4,Math.round(2*(p.overall-team.mean)/team.spread)));
    return relativeProfile(p,limit(clubs[p.teamId].overall+offset));
  });
}
export function publicAcademy(group,estimate){
  const project=p=>({...publicPlayer(p),...(estimate?{projected:estimate(p)}:{})});
  const squads=Object.fromEntries(Object.entries(group.squads??{}).map(([key,s])=>
    [key,{...s,players:s.players.map(project)}]));
  return {...group,players:group.players.map(project),squads};
}
