import {playerVariation} from './rugby-profile.mjs';
import {technical} from './ratings.mjs';

// Preserve the historical catalogue pin, ID and senior GRL. The exact centre
// channel isn't confirmed. 12 is the display slot and 13 equally familiar.
const centre='urba-san-cirano-first-x22';
export const natural=p=>p.playerId===centre?12:p.position;
export function roleProfile(p){
  if(p.playerId!==centre||p.position!==10)return p;
  const a=p.attributes;
  const b={...a,carry:a.kicking,defense:a.goalKicking,kicking:a.carry,goalKicking:a.defense};
  const scale=technical(10,a)/technical(12,b);
  return {...p,position:12,attributes:Object.fromEntries(Object.entries(b).map(([k,v])=>[k,Math.min(20,Math.max(1,v*scale))]))};
}

const roles=Array.from({length:15},(_,i)=>i+1);
const groups=[
  [.98,4,5],[.99,6,7],[.90,6,7,8],[.99,11,14],[.92,11,14,15],[.96,12,13],
  [.68,10,12],[.62,10,15],[.74,13,14,11],[.70,4,5,6],[.55,2,6],[.64,1,3],
  [.55,4,5,8],[.53,9,10],[.42,6,13],[.12,8,10],[.05,1,14],[.05,3,15],[.08,5,9]
];
export function affinity(a,b){
  if(a===b)return 1;
  let best=0;
  for(const [score,...set] of groups)if(set.includes(a)&&set.includes(b))best=Math.max(score,best);
  return best||((a<=8)===(b<=8)?.46:.18);
}
export const versatility=p=>p.versatility??1+playerVariation(p.playerId+'#utility')%99;
export function adaptation(p,slot){
  const home=natural(p),v=versatility(p)/99;
  const near=affinity(home,slot),minutes=p.matchMinutes??(p.matchMs??0)/60000;
  const experience=Math.min(1,minutes/1600);
  const known=p.playerId===centre&&slot===13;
  const initial=known?1:near+(1-near)*(.33*v+.08*experience);
  const practice=p.positionXP?.[slot]??0;
  const familiarity=1-(1-initial)*Math.exp(-practice/1300);
  const factor=1-(1-familiarity)*(.60-.13*v);
  const ability=technical(slot,p.attributes)/Math.max(1,technical(home,p.attributes));
  const effective=Math.max(1,Math.min(99,Math.round(p.overall*factor*Math.min(1,ability))));
  const label=home===slot||known?'Natural':familiarity>=.78?'Compatible':familiarity>=.5?'En adaptación':'Poco familiar';
  return {effective,factor,familiarity:Math.round(100*familiarity),label};
}
export function learn(p,slot,minutes){
  if(slot===natural(p)||!minutes)return;
  const fit=technical(slot,p.attributes)/20;
  const speed=.32+affinity(natural(p),slot)*.46+versatility(p)/180+fit*.3;
  const xp=p.positionXP??={};
  xp[slot]=Math.round(((xp[slot]??0)+minutes*speed)*100)/100;
}
// Assign one reserve per shirt. Protect natural covers before allocating
// duplicate specialists, independent of the order in which the user swaps.
export function coversFor(bench){
  const map=new Map(),free=new Set(roles);
  const place=(p,n)=>{map.set(p.playerId,n);free.delete(n)};
  for(const p of bench)if(free.has(natural(p)))place(p,natural(p));
  for(const p of bench)if(!map.has(p.playerId)){
    const value=n=>adaptation(p,n).factor*technical(n,p.attributes)*(n<=3?.5:1);
    place(p,[...free].sort((a,b)=>value(b)-value(a))[0]);
  }
  return map;
}
