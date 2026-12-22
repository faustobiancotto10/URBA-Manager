// Example: node --experimental-strip-types diagnostics/why.mjs 0 wide 1 600 730
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
const [fixture='0',style='wide',period=1,from=0,to=100]=process.argv.slice(2);
const entries=[];
const result=await simulateMatch(scenario(+fixture,style,13),{trace(entry){
  if(entry.period===+period&&entry.tick>=+from&&entry.tick<=+to)entries.push(entry);
}});
for(const entry of entries)console.log(JSON.stringify(entry));
console.error(result.status,result.logHash);
