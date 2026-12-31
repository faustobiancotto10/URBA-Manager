import {setup} from './balance.mjs';
import {simulateMatch} from '../match/engine.mjs';
const [version,start=0,stride=1,n=206]=process.argv.slice(2);
for(let i=+start;i<+n;i+=+stride){
 const m=setup(i%182,version,i>=182?'coached':'league');
 if(process.env.TEAM&&!m.input.teams.some(t=>t.teamId===process.env.TEAM))continue;
 const t=performance.now(), r=await simulateMatch(m,{capture:false,continuous:true});
 if(r.status!=='COMPLETED')throw Error('Incomplete fixture '+i);
 const [a,b]=Object.values(r.score), row={i,a,b,ms:Math.round(performance.now()-t),hash:r.logHash,pens:[]};
 const count=(k,n=1)=>row[k]=(row[k]??0)+n;
 const scores={},origin={};let lastTeam;
 for(const e of r.events){
  const p=e.payload,k=e.type,id=e.teamId;
  if(e.possessionAfter&&e.possessionAfter!==lastTeam){lastTeam=e.possessionAfter;origin[lastTeam]=k}
  if(k==='SCORE'){
   scores[id]=(scores[id]??0)+p.points;
   if(p.kind==='TRY'){count('try');count('from_'+(origin[id]??'other'));count('finish_'+p.finish)}
  }
  if(k==='PENALTY_DECISION'){
   const home=id===m.pins.homeTeamId,sign=home===(e.period===1)?1:-1;
   const dist=Math.hypot((sign===1?100:0)-e.fieldAfter.x/100,35-e.fieldAfter.y*.007);
   const rival=home?m.pins.awayTeamId:m.pins.homeTeamId;
   row.pens.push([p.choice,Math.round(dist),Math.round((e.period-1)*2400+e.clockMs/1000),(scores[id]??0)-(scores[rival]??0)]);
   count('pen_'+p.choice)
  }
  if(['LINE_BREAK','SKILL','TACKLE','OFFLOAD','EVASION','PASS','RUCK'].includes(k))count(k);
  if(k==='EVASION')count('escape_'+(p.outcome??p.response??'unspecified'));
  if(k==='TACKLE'){
    if(Number.isFinite(p.contact?.net)){count('metres',p.contact.net);count('measured')}
    count('angle_'+p.contact?.angle);count('duel_'+p.contact?.duel);
    if(p.contact?.assist)count('assisted');
  }
 }
 console.log(JSON.stringify(row));
}
