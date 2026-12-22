import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {direction} from '../match/spatial-laws.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

// Optional last argument writes a *local* compact clip collection for Chromium QA.
const totals={},inc=k=>totals[k]=(totals[k]||0)+1,examples={};
for(let i=0;i<+(process.argv[2]??1);i++)for(const tactic of ['wide','territory','balanced','carries']){
  const m=scenario(i,tactic,Number(process.argv[4]??11)),r=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  const periods=[1,2].map(period=>r.segments.filter(s=>s.period===period).flatMap((s,j)=>s.samples.slice(j?1:0)));
  const frames=r.events.map(e=>({period:e.period,clockMs:e.clockMs,tick:e.payload.tick,teamId:e.possessionAfter,
    events:[{...e.payload,type:e.type,actorIds:e.actorIds,teamId:e.teamId,...(e.type==='POSTS_KICK'?{shot:e.payload}:{})}]}));
  for(const e of r.events){
    const p=e.payload,c=p.contact,t=p.tick,rows=periods[e.period-1];
    const sign=direction(e.possessionBefore,m.pins.homeTeamId,e.period);
    if(c&&p.outcome==='DOMINANT'&&rows[t+c.ticks]){
      const end=rows[t+c.ticks],delta=sign*(end[1]-rows[t][1]);
      if(delta<-.45)inc('backward');
    }
    if(e.type==='SCORE'&&p.kind==='TRY')inc('tries');
    for(const key of [e.type==='RESTART'?p.kind:null,e.type==='POSTS_KICK'&&p.kind==='DROP'?'DROP_GOAL':null,e.type==='MARK'?'MARK':null,p.ruling?.warning?'WARNING':null,p.aerial,p.finish,p.forward?'FORWARD':null,e.type==='HANDLING_ERROR'?'DROP':null,
      e.type==='LINE_BREAK'?'BREAK':null,c?.angle,c?.duel,c?.assist,p.fend,p.move,c?.release,p.delivery,p.outcome==='BUMP'?'BUMP':null,e.type==='POSTS_KICK'?'SHOT':null]){
      if(!key)continue;
      inc(key);
      if(!process.argv[3]||examples[key]||!rows[t+14])continue;
      const start=Math.max(0,t-(key==='SHOT'?17:key==='TAP_BACK'?12:6));
      let j=start;while(j>0&&rows[j].length<=97)j--;
      const samples=rows.slice(start,t+15),offset=samples[0][0];
      examples[key]={period:e.period,teams:m.input.teams,frames:frames.slice(offset,samples.at(-1)[0]+6),
        clip:{startMs:start*200,samples:samples.map(([n,...rest])=>[n-offset,...rest]),shirtNumbers:rows[j].slice(97),sampleMs:200},t:(t-start)*.2};
    }
  }
  console.log(i,tactic,r.score,totals);
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(examples));
}
