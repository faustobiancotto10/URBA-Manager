// Run from prototypes/a1. Each lane compares an identical baseline with a
// one-setting change. Keep the other plans untouched in the positive trial.
import assert from 'node:assert/strict';
import {scenario} from './phase-audit.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {book,settings,preset,freshPractice,validBook,resolve,duty} from '../match/strategy.mjs';
const [start=0,step=1,seed=705]=process.argv.slice(2).map(Number);
const m=scenario(1,'balanced',13);
m.seed=seed.toString(16).padStart(32,'0');
const coach=()=>({book:{...book(),library:{v:2,focus:0,moves:[],history:[],next:1}},practice:freshPractice(),changes:[]});
m.coaching=[coach(),coach()];
const home=m.coaching[0],base=m.tactics[m.pins.homeTeamId];
const standard=Object.assign(preset(),{origin:4,maul:2,kicks:2,receiver:1,decoy:5});
home.book.plans[0]=standard;
const reference=await simulateMatch(m);
assert.equal(reference.status,'COMPLETED');
const keys=[...Object.keys(settings),...Array.from({length:15},(_,i)=>'role'+i),...Array.from({length:6},(_,i)=>'duty'+i)];
const context={period:1,tick:70,field:30,margin:0,left:4400,numbers:0,source:'RUCK'};
for(let i=start;i<keys.length;i+=step){
 const key=keys[i],alt=structuredClone(standard);
 if(key.startsWith('role'))alt.jobs[Number(key.slice(4))][0]=1;
 else if(key.startsWith('duty'))alt.jobs[Number(key.slice(4))===2?6:9][Number(key.slice(4))+1]=2;
 else if(key==='scrum')alt.scrum=2;
 else alt[key]=alt[key]===0?settings[key].length-2:0;
 home.book.plans=[standard,alt,preset()];
 assert.ok(validBook(home.book));
 const unchanged=resolve(home,base,context);
 home.book.plans[1]=standard;
 assert.deepEqual(resolve(home,base,context),unchanged);
 home.book.plans[0]=alt;
 const changed=resolve(home,base,context);
 assert.notDeepEqual(changed,unchanged);
 if(key.startsWith('role')){
   const n=Number(key.slice(4))+1;
   assert.notDeepEqual(duty(changed,n),duty(unchanged,n));
 }
 const result=await simulateMatch(m);
 assert.equal(result.status,'COMPLETED',key);
 const at=result.events.findIndex((e,j)=>JSON.stringify(e)!==JSON.stringify(reference.events[j]));
 console.log(JSON.stringify({i,key,seed,control:reference.logHash,log:result.logHash,changed:result.logHash!==reference.logHash,first:at,event:result.events[at]?.type??null}));
}
