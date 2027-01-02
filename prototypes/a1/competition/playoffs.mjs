import {urbaForm} from './urba-ratings.mjs';
import {playerVariation} from '../players/rugby-profile.mjs';

export function previousOrder(clubs,history=[]){
  const last=history.at(-1);
  if(last)return last.cup?.ranking??last.table.map(r=>r.teamId);
  // The archive contains 2026 league positions, including the two promoted
  // sides in Primera A. Keep the divisions separate when seeding the game.
  const prior=id=>{
    const r=urbaForm(id).find(row=>row[0]===2026);
    return r?(r[1]===2025176?0:12)+r[3]:99;
  };
  return clubs.map(c=>c.teamId).sort((a,b)=>prior(a)-prior(b));
}
export const priorRanks=order=>Object.fromEntries(order.map((id,i)=>[id,i+1]));
export function knockoutFixture(e,index,homeTeamId,awayTeamId){
  const localDate=new Date(Date.parse(e.fixtures.at(-1).localDate)+[13,14,21][index]*86400000).toISOString().slice(0,10);
  const stage=index===2?'FINAL':'SEMIFINAL',round=27+index;
  return {universeId:e.universeId,editionId:e.editionId,stageId:e.editionId+'-playoffs',
    fixtureId:e.editionId+'-ko-'+(index+1),localDate,localTime:'15:30',timezone:e.fixtures[0].timezone,
    homeTeamId,awayTeamId,stage,round,neutral:true,scheduleRevision:1,resultRevision:1,
    label:['Semifinal 1','Semifinal 2','Final'][index]};
}
export function drawCup(e,table){
  const order=table.map(t=>t.teamId);
  return {order,fixtures:[knockoutFixture(e,0,order[0],order[3]),knockoutFixture(e,1,order[1],order[2])],games:[]};
}
export const scheduled=(s,e,id)=>e.fixtures.find(f=>f.fixtureId===id)??s.cup?.fixtures.find(f=>f.fixtureId===id);
export const nextCup=cup=>cup?.fixtures[cup.games.length];
export function chronology(events){
  const actions=[];
  for(const {type,payload:p,period,clockMs,teamId,actorIds} of events){
    const minute=(period-1)*40+Math.floor(clockMs/60000)+1;
    if(type==='SCORE')actions.push({minute,teamId,kind:p.kind==='PENALTY_TRY'?'TRY':p.kind,points:p.points});
    if(type==='INFRINGEMENT'&&p.ruling?.card){
      const card={minute,teamId:p.offendingTeamId??teamId,kind:p.ruling.card,playerId:actorIds[0]};
      if(p.ruling.second)actions.push({...card,kind:'YELLOW'});
      actions.push(card);
    }
  }
  return actions;
}
const rules=[['TRY','tries'],['DROP_GOAL','drops'],['PENALTY_GOAL','penales'],['CONVERSION','conversiones'],
  ['RED','rojas'],['YELLOW','amarillas']];
export function decision(f,score,actions,order){
  const ids=[f.homeTeamId,f.awayTeamId], [a,b]=ids;
  const best=order.indexOf(a)<order.indexOf(b)?a:b;
  if(score[a]!==score[b])return {winner:score[a]>score[b]?a:b,reason:'Resultado'};
  if(f.stage!=='FINAL')return {winner:best,reason:'Ventaja deportiva'};
  for(const [kind,label] of rules){
    const count=id=>actions.filter(x=>x.kind===kind&&x.teamId===id).length;
    const less=kind==='RED'||kind==='YELLOW',gap=count(a)-count(b);
    if(gap)return {winner:(less?gap<0:gap>0)?a:b,reason:(less?'Menos ':'Más ')+label};
  }
  for(const [kind,label] of [['TRY','try'],['DROP_GOAL','drop'],['PENALTY_GOAL','penal']]){
    const first=actions.find(x=>x.kind===kind);
    if(first)return {winner:first.teamId,reason:'Primer '+label};
  }
  return {winner:best,reason:'Mejor puesto de la fase regular'};
}

// The XV tape ends at 80. Extra time uses an independent minute-by-minute
// summary, not a replacement for the pinned match log or a shootout.
export function extraTime(ids,random,strength){
  const toss=ids[Number(random()>=.5)],choice=random()<.5?'Saque':'Campo';
  const start=choice==='Saque'?toss:ids.find(id=>id!==toss);
  for(let half=0;half<2;half++){
    const kick=half?ids.find(id=>id!==start):start;
    for(let minute=1;minute<=10;minute++){
      if(random()>=.14)continue;
      const edge=Math.max(-.12,Math.min(.12,(strength[0]-strength[1])*.006));
      const teamId=ids[Number(random()>=.5+edge+(minute===1?(kick===ids[0]?-.04:.04):0))];
      const r=random(),kind=r<.43?'TRY':r<.94?'PENALTY_GOAL':'DROP_GOAL';
      return {toss,choice,start,half:half+1,minute:80+half*10+minute,teamId,kind,points:kind==='TRY'?5:3};
    }
  }
  return {toss,choice,start,half:2,minute:100};
}
export function recordCup(s,e,f,regulation,events){
  const cup=structuredClone(s.cup),actions=chronology(events);
  const ids=[f.homeTeamId,f.awayTeamId],score={...regulation};
  let extra=null;
  if(f.stage==='FINAL'&&score[ids[0]]===score[ids[1]]){
    let seed=playerVariation(s.seed+'|'+f.fixtureId+'|extra');
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    extra=extraTime(ids,random,ids.map(id=>s.finances?.clubs?.[id]?.overall??80));
    if(extra.teamId){
      score[extra.teamId]+=extra.points;
      actions.push({minute:extra.minute,teamId:extra.teamId,kind:extra.kind,points:extra.points});
    }
  }
  const outcome=decision(f,score,actions,cup.order);
  if(extra?.teamId)outcome.reason='Muerte súbita';
  const game={fixtureId:f.fixtureId,regulation,score,extra,actions,...outcome};
  cup.games.push(game);
  if(cup.games.length===2)cup.fixtures.push(knockoutFixture(e,2,cup.games[0].winner,cup.games[1].winner));
  if(f.stage==='FINAL'){
    cup.champion=game.winner;
    cup.runnerUp=ids.find(id=>id!==game.winner);
    cup.ranking=[cup.champion,cup.runnerUp,...cup.order.filter(id=>!ids.includes(id))];
  }
  return cup;
}
