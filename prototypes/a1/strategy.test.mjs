import test from 'node:test';
import assert from 'node:assert/strict';
import {book,preset,validBook,validChanges,trained,resolve,duty,routeCall,opposition,freshPractice} from './match/strategy.mjs';
const base={width:.5,pace:.5,kickBias:.5,carryBias:.5,defensivePressure:.5};
const state={period:1,tick:80,field:45,left:4000,numbers:0,margin:0,source:'RUCK'};
test('coaching validates three independent plans, roster duties and ordered live changes',()=>{
 const b=book();
 assert.ok(validBook(b));
 for(let i=0;i<8;i++){b.plans[0]=preset(i);assert.ok(validBook(b))}
 b.plans[0].jobs[0][0]=3;assert.ok(!validBook(b));
 assert.ok(validChanges([[1,31,2],[2,0,1]]));
 assert.ok(!validChanges([[2,0,1],[1,31,2]]));
 assert.ok(!validChanges([[1,4,3]]));
});
test('area, score, missing player and live order precedence, only at due tick',()=>{
 const c={book:book(),practice:freshPractice(),changes:[[1,81,1]]};
 c.book.rules=[2,0,0,3,2,3,3,2,3];
 const at=delta=>resolve(c,base,{...state,...delta});
 assert.ok(at({field:10}).kickBias>at({}).kickBias);
 assert.equal(at({field:80}).index,2);
 assert.equal(at({left:100,margin:-1,numbers:-1}).index,1);
 assert.equal(at({source:'TURNOVER'}).index,2);
 assert.equal(at({tick:81,field:80}).index,1);
 assert.equal(at({tick:80,field:80}).index,2);
 assert.ok(validBook(opposition(base,[],1).book));
});
test('changing a role reduces only its practice, routes need the relevant restart',()=>{
 const b=book(),before={book:structuredClone(b),practice:b.plans.map(()=>Array(7).fill(60))};
 b.plans[0].jobs[9][0]=3;
 assert.ok(duty(b.plans[0],10).pass<duty(before.book.plans[0],10).pass);
 assert.deepEqual(trained(before,b)[0],[60,60,42,60,60,60,60]);
 const t={...preset(),origin:1,trigger:2};
 assert.ok(routeCall(t,'SCRUM',82,2));assert.ok(!routeCall(t,'LINEOUT',82,2));assert.ok(!routeCall(t,'SCRUM',40,2));
});

import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {seasonDays} from './competition/catalog.mjs';
import {emptyLibrary,template} from './match/playbook.mjs';
import {CONSOLIDATED} from './match/spatial-laws.mjs';
for(const board of [0,3,4,5])test('Top 14 saves, trains and replays actual instructions independently of later edits · '+(board?'board '+board:'legacy'),async()=>{
 const universeId='coaching-xv',managedTeamId='urba-san-cirano-first';
 const options={edition:{universeId,mode:TOP14_SQUADS},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[]};
 let save=await initialEnvelope(MANIFEST,universeId,await createCareerInitial(options));
 const e=save.state.edition;
 async function step(type,payload,accepted=true){
   const request=await prepareCommand({type,payload,universeId,expectedRevision:save.revision,commandId:'cmd-'+save.revision});
   const decision=await transition(save,request.command);
   assert.equal(decision.accepted,accepted,decision.reasonCodes?.join(','));
   if(accepted)save=(await prepareNext(save,request,decision,MANIFEST)).envelope;
 }
 const b=book();b.plans[0].origin=4;
 if(board)b.library={...emptyLibrary(),moves:[template(3,1)],next:2,focus:1};
 await step('COACH',{book:b});
 await step('TRAIN',{day:seasonDays(e)[0]-4,plan:{focus:'SKILLS',minutes:55},study:5});
 assert.ok(save.state.cycle.coach.practice[0][5]>0);
 const f=e.fixtures.find(x=>x.round===1&&[x.homeTeamId,x.awayTeamId].includes(managedTeamId));
 const ids=e.clubs.find(c=>c.teamId===managedTeamId).players.map(p=>p.playerId);
 const play={fixtureId:f.fixtureId,tactic:'balanced',penalty:'AUTO',phaseModel:CONSOLIDATED,
  selection:{starters:ids.slice(0,15),bench:ids.slice(15),launcher:10},changes:[[2,0,2]]};
 await step('PLAY',{...play,changes:[[1,9,1],[1,8,0]]},false);
 await step('PLAY',{...play,execution:99},false);
 if(board)play.execution=board;
 await step('PLAY',play);
 await step('COACH',{book:null});
 const loaded=await createVerifier()(JSON.parse(JSON.stringify(save)));
 const {phases}=loaded.envelope.state.cycle.confirmed[f.fixtureId];
 const own=phases.filter(p=>p.side===Number(f.awayTeamId===managedTeamId));
 if(board){
   assert.ok(own.some(p=>p.compiler===board));
   assert.deepEqual(loaded.envelope.state.cycle.confirmed[f.fixtureId],save.state.cycle.confirmed[f.fixtureId]);
 }
 assert.ok(own.some(p=>p.period===1&&p.route)&&own.some(p=>p.period===2&&p.reason==='Banco'));
 assert.ok(own.every(p=>p.index===(p.period===1?0:2)));
});

test('sideline edits only change the selected plan after the order, including roles',()=>{
 const coach={book:book(),practice:freshPractice(),changes:[]};
 const p=preset(3);p.jobs[8][0]=2;p.depth=2;
 coach.changes=[[1,83,0,p]];
 assert.ok(validChanges(coach.changes));
 assert.deepEqual(resolve(coach,base,state),resolve({...coach,changes:[]},base,state));
 const now=resolve(coach,base,{...state,tick:83});
 assert.equal(now.depth,2);assert.ok(duty(now,9).territorial);
 assert.equal(coach.book.plans[0].depth,1);
 assert.ok(!validChanges([[1,83,0,{...p,lift:99}]]));
});

import {lineCall} from './match/set-play.mjs';
test('a five-man line can call the 8 with props and fall back when unavailable',()=>{
 const pack=Array.from({length:8},(_,i)=>({slot:i+1,build:{height:1},load:0,
   skill:{carry:10,passing:10},profile:{balance:10,decisions:10}}));
 const t={...preset(),line:1,lift:1,jumper:5,target:2,f:freshPractice()[0]};
 const call=a=>lineCall(a,structuredClone(pack),{x:60,y:0},1,t,()=>.5);
 const selection=call(pack);
 assert.equal(selection.jumpers[0].slot,8);
 assert.deepEqual(selection.lifters[0].map(p=>p.slot),[1,3]);
 assert.equal(new Set(selection.groups[0]).size,5);
 assert.notEqual(call(pack.slice(0,7)).jumpers[0].slot,8);
});
