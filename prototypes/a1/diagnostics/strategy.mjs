import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,preset,freshPractice} from '../match/strategy.mjs';
const [start=0,step=1,count=100]=process.argv.slice(2).map(Number);
for(let i=start;i<count;i+=step){
 const m=scenario(Math.floor(i/2)%6,'balanced',13);
 m.seed=(704+Math.floor(i/2)).toString(16).padStart(32,'0');
 const style=i%2?3:1;
 m.coaching=[style,Math.floor(i/2)%7].map((s,side)=>{
   const b=book();
   b.plans[0]={...preset(s),origin:4,shape:Math.floor(i/2)%4,foot:Math.floor(i/2)%9};
   return {book:b,changes:side?[[2,0,1]]:[],practice:freshPractice()};
 });
 const r=await simulateMatch(m);
 assert.equal(r.status,'COMPLETED',i+' '+r.diagnostics);
 const events=r.events.filter(e=>e.teamId===m.pins.homeTeamId);
 const phases=r.phases.filter(p=>p.side===0);
 assert.ok(r.phases.filter(p=>p.side===1&&p.period===2).every(p=>p.index===1));
 const countType=(...ts)=>events.filter(e=>ts.includes(e.type)).length;
 console.log(JSON.stringify({i,style,log:r.logHash,score:r.score,passes:countType('PASS'),kicks:countType('KICK','BOX_KICK'),phases:phases.length,
  calls:phases.filter(p=>p.route).length,sent:phases.filter(p=>p.sent!=null).length,served:phases.filter(p=>p.delivered).length}));
}
