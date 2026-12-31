// Node 22.16 --experimental-strip-types diagnostics/cover-audit.mjs 24
import {setup} from './balance.mjs';
import {simulateMatch} from '../match/engine.mjs';
const n=Number(process.argv[2]||24),start=Number(process.argv[3]||0);
for(const version of ['16b','16c']){
 const tally={version,n,start,points:0,tries:0,evaded:0,breaks:0,tackles:0,shots:0,low:0,wide:0,goals:0,blocked:0,long:0};
 for(let i=start;i<start+n;i++){
  const {events}=await simulateMatch(setup(i,version,'coached',true));
  for(const {type,payload:p} of events){
   if(type==='SCORE'){tally.points+=p.points;if(p.kind==='TRY')tally.tries++}
   if(type==='EVASION')tally.evaded++;
   if(type==='LINE_BREAK')tally.breaks++;
   if(type==='TACKLE')tally.tackles++;
   if(type==='POSTS_KICK'&&p.kind!=='DROP'){
    if(Math.hypot(p.from.x-p.to.x,35-p.from.y)>40){tally.long++;continue}
    tally.shots++;
    if(p.impact==='BLOCK')tally.blocked++;
    else if(p.height<3)tally.low++;
    else if(p.impact||Math.abs(p.to.y-35)>=2.8)tally.wide++;
    else tally.goals++;
   }
  }
 }
 console.log(JSON.stringify(tally));
}
