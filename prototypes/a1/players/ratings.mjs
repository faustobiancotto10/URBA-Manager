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
export function publicPlayer(p){
  const {position:i,attributes:a}=p;
  const w=weights[i<=8?0:i===9?1:i===10?2:i===15?4:3];
  const overall=grade([a.carry,a.defense,a.passing,a.kicking,a.goalKicking,a.ruck]
    .reduce((sum,v,k)=>sum+w[k]*v,0)/100);
  return {...p,overall,attributes:grades(a),...(p.rugby?{rugby:grades(p.rugby)}:{})};
}
export function publicAcademy(group){
  const squads=Object.fromEntries(Object.entries(group.squads??{}).map(([key,s])=>
    [key,{...s,players:s.players.map(publicPlayer)}]));
  return {...group,players:group.players.map(publicPlayer),squads};
}
