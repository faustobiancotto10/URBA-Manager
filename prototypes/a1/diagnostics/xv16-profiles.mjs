import {setup} from './balance.mjs';
import {simulateMatch} from '../match/engine.mjs';
import {moveAthlete} from '../match/spatial.mjs';
import {buildTraits} from '../players/rugby-profile.mjs';
import {adaptation} from '../players/positions.mjs';
import {createPlayerCycle,playerReadModel} from '../players/cycle.mjs';
import {makeEdition} from '../competition/catalog.mjs';
import {TOP14_SQUADS} from '../competition/top14-squads.mjs';

const read=playerReadModel(await createPlayerCycle(makeEdition({mode:TOP14_SQUADS})));
const mean=a=>+(a.reduce((s,n)=>s+n,0)/a.length).toFixed(2);
const players=new Map();
for(let i=0;i<7;i++)for(const p of setup(i,16).input.snapshots)players.set(p.playerId,p);
for(const slot of [1,4,6,13,14]){
  const group=[...players.values()].filter(p=>p.eligiblePositions[0]===slot);
  const runs=group.map(p=>{
    const profile=p.rugby,build=buildTraits(p.playerId,slot,true);
    const runner={x:30,y:30,vx:6,vy:0,profile,build,world:true,physical:true,freeRun:true,
      acceleration:1.9+profile.acceleration*.30,brake:4.05+profile.agility*.175,load:0,
      speed:Math.min(9.12,Math.max(4.8,3.25+profile.speed*.315+(build.stride-1)*1.6-(build.width-1)*2.25))};
    for(let i=0;i<5;i++)moveAthlete(runner,{x:30,y:65},1);
    return runner;
  });
  const squad=read.filter(p=>p.position===slot);
  const ratings=Object.fromEntries([slot,7,10,13,14].map(n=>[n,mean(squad.map(p=>adaptation(p,n).effective))]));
  console.log({slot,count:runs.length,x:mean(runs.map(p=>p.x-30)),y:mean(runs.map(p=>p.y-30)),ratings});
}
if(process.argv.includes('--cpu')){
  for(let i=-1;i<4;i++)for(const version of i%2?[16,15]:[15,16]){
    const m=setup(Math.max(0,i),version);
    const start=process.cpuUsage();
    const result=await simulateMatch(m,{capture:false,continuous:true});
    const {user,system}=process.cpuUsage(start);
    if(i>=0)console.log(JSON.stringify({version,i,cpuMs:Math.round((user+system)/1000),hash:result.logHash}));
  }
}
