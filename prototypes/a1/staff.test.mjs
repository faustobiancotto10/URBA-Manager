import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCareerInitial,createVerifier,transition,MANIFEST} from './career/career.mjs';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {seasonDays} from './competition/catalog.mjs';
import {settleFinances} from './club/finances.mjs';
import {agenda,staffAction,sessionDay} from './club/microcycle.mjs';
import {proposal} from './club/week.mjs';
import {book} from './match/strategy.mjs';
import {template,emptyLibrary} from './match/playbook.mjs';
import {preparePlayerFixture} from './players/cycle.mjs';
import {CONSOLIDATED} from './match/spatial-laws.mjs';

const id='urba-san-cirano-first',universeId='staff-test';
async function career(){
 let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({
  edition:{universeId,mode:TOP14_SQUADS},managedTeamId:id,seed:'00000000000000000000000000000012',constraints:[]
 }));
 async function step(type,payload,error){
  const p=await prepareCommand({universeId,type,payload,expectedRevision:b.revision,commandId:'s'+b.revision});
  const d=await transition(b,p.command);
  if(error){assert.deepEqual(d.reasonCodes,[error]);return}
  assert.ok(d.accepted,JSON.stringify(d.reasonCodes));
  b=(await prepareNext(b,p,d,MANIFEST)).envelope;
 }
 return {step,get b(){return b},get s(){return b.state.cycle},e:b.state.edition,staff:x=>step('STAFF',x)};
}
test('Roles are shared, payroll per person has a fixed term, manual overrides survive delegation',async()=>{
 const c=await career();
 await c.staff({op:'role',key:'line',id:3});
 assert.equal(c.s.staff.roles.fw,c.s.staff.roles.line);
 assert.equal(c.s.finances.ledger.length,0);
 await c.staff({op:'join',id:7,duration:3});
 await c.staff({op:'leave',id:7});
 await c.staff({op:'join',id:7,duration:3});
 assert.equal(c.s.finances.ledger.length,1);
 await c.staff({op:'role',id:7,key:'pf'});
 await c.staff({op:'rule',id:7,key:'gym',mode:2});
 const f=settleFinances(c.s,'2027-03-08','2027-06-08');
 assert.equal(f.finances.ledger.filter(x=>x.action==='STAFF').length,3);
 assert.equal(settleFinances(f,'2027-03-08','2027-06-08').finances.ledger.length,f.finances.ledger.length);
 await c.staff({op:'rule',key:'fw',mode:2,id:3});
 const blocks=structuredClone(c.s.staff.week.blocks);
 const fw=blocks.find(b=>b.drill==='scrum');
 assert.equal(fw.lead,3);fw.minutes=35;
 await c.staff({op:'plan',priority:1,blocks,template:1});
 await c.staff({op:'rule',key:'fw',mode:0,id:-1});
 const kept=c.s.staff.week.blocks.find(b=>b.drill==='scrum');
 assert.equal(kept.minutes,35);assert.equal(kept.lead,-1);
 assert.equal(c.s.staff.templates[0].blocks.find(b=>b.drill==='scrum').lead,3);
 await c.step('STAFF',{op:'plan',priority:0,blocks:[fw,fw]},'STAFF_OVERLAP');
 assert.throws(()=>staffAction({...c.s,finances:{...c.s.finances,cash:1}},c.e,id,{op:'join',id:15,duration:6}),/FINANCE_CASH/);
});
test('Injuries override attendance, parallel units cannot share one coach and past sessions stay locked',async()=>{
 const c=await career();
 const state=structuredClone(c.s);
 const players=Object.values(state.players).filter(p=>p.teamId===id&&!p.blockedTrainingDays.includes(0));
 const [absent,present]=players;
 absent.injury={until:9,days:9,kind:'Golpe'};
 const b={day:0,slot:0,level:'Primera',unit:'all',drill:'pass',lead:4,minutes:40,intensity:2,move:0};
 const plan=blocks=>staffAction(state,c.e,id,{op:'plan',priority:0,blocks});
 assert.throws(()=>plan([{...b,unit:'fw'},{...b,unit:'bk'}]),/STAFF_CONFLICT/);
 const n=await sessionDay(plan([b]),c.e,id,{day:0,start:0});
 assert.equal(n.players[absent.playerId].trainingMinutes,0);
 assert.equal(n.players[present.playerId].trainingMinutes,40);
 assert.ok(n.staff.week.reports[0].sessions[0].changes.passing>0);
 assert.throws(()=>staffAction(n,c.e,id,{op:'plan',priority:0,blocks:[b]}),/STAFF_INVALID/);
});
test('Saved move, minutes, attendance and medical limits survive a full microcycle, match and reload',async()=>{
 const c=await career(),b=book();
 b.library={...emptyLibrary(),focus:1,next:3,moves:[template(1,1),template(2,2)]};
 await c.step('COACH',{book:b});
 await c.staff({op:'join',id:9,duration:3});
 const blocks=proposal(c.s.staff,c.s.coach,3);
 blocks.find(x=>x.drill==='moves').move=2;
 blocks[0].lead=9;
 blocks.push({...blocks[0],level:'M19',lead:3,drill:'pass',day:2,slot:2});
 await c.staff({op:'plan',blocks,priority:3});
 await c.step('PLAY',{fixtureId:'a'},'STAFF_DATE');
 for(let day=0;day<5;day++)await c.step('SESSION_DAY',{day,start:0});
 await c.step('SESSION_DAY',{day:4,start:0},'STAFF_DATE');
 assert.equal(c.s.staff.week.reports.length,5);
 const tuesday=c.s.staff.week.reports[1].sessions;
 assert.ok(tuesday.length&&tuesday.every(row=>row.absent.length===0),'Top 14 has no study block');
 assert.ok(c.s.staff.week.reports[3].sessions.some(row=>row.absent.length),'work conflicts remain');
 assert.ok(c.s.academy.players[0].trainingMinutes>0);
 assert.equal(c.s.finances.ledger.filter(x=>x.action==='STAFF').length,1);
 assert.deepEqual(c.s.coach.book,b);
 assert.ok(c.s.coach.work[2].together>0);
 assert.equal(c.s.coach.work[1],undefined);
 const f=c.e.fixtures.find(f=>f.round===1&&[f.homeTeamId,f.awayTeamId].includes(id));
 const fixtureId=f.fixtureId;
 const team=preparePlayerFixture(c.s,c.e,fixtureId).match.input.teams.find(t=>t.teamId===id);
 const selection={starters:team.starters.map(x=>x.playerId),bench:team.bench.map(x=>x.playerId),launcher:10};
 await c.step('PLAY',{fixtureId,phaseModel:CONSOLIDATED,tactic:'balanced',selection,penalty:'AUTO',medical:1,execution:5});
 assert.ok(c.s.confirmed[fixtureId].coaching.some(t=>t.work?.[2]?.together>0));
 assert.equal(c.s.academy.results.length,1);
 await c.step('RIVALS',{round:1});
 await c.step('CLOSE_WEEK',{day:6,dispositions:[],clubManagement:true});
 assert.equal(c.s.staff.history[0].reports.length,5);
 if(process.env.URBA_SYNTHETIC_SAVE){
  const {writeFileSync}=await import('node:fs');
  writeFileSync(process.env.URBA_SYNTHETIC_SAVE,JSON.stringify(c.b),{flag:'wx'});
 }
 const loaded=await createVerifier()(JSON.parse(JSON.stringify(c.b)));
 assert.deepEqual(loaded.envelope.state.cycle.staff,c.s.staff);
 // Even a re-sealed envelope cannot substitute an altered match or phase.
 for(const alter of [b=>{b.log[0].eventId='wrong'},b=>{b.state.cycle.confirmed[fixtureId].phases.push({})}]){
  const {checksum,...body}=structuredClone(c.b);
  alter(body);
  await assert.rejects(createVerifier()(await sealBody(body,MANIFEST,universeId)),/CAREER_REPLAY_MISMATCH/);
 }
 assert.equal(agenda(c.s,c.e,id).round,2);
});
test('Staff and mentors persist over annual roster changes without recharging contracts',async()=>{
 const c=await career();
 await c.staff({op:'join',id:7,duration:3});
 for(let season=2027;season<=2028;season++){
  const e=c.b.state.edition;
  for(const [i,day] of seasonDays(e).entries()){
   const dispositions=e.fixtures.filter(f=>f.round===i+1).map(f=>({fixtureId:f.fixtureId,status:'NOT_PLAYED',reason:'Calendar isolation'}));
   await c.step('CLOSE_WEEK',{day:day+1,dispositions,clubManagement:true});
  }
  await c.step('NEXT_SEASON',{});
  assert.equal(c.b.state.edition.season,season+1);
  assert.equal(c.s.staff.people[7].active,false);
  assert.equal(c.s.finances.ledger.filter(r=>r.action==='STAFF').length,3);
  if(season===2027){
   assert.ok(c.s.staff.requests.some(r=>r.id===5));
   await c.staff({op:'request',id:5,choice:'follow'});
   assert.ok(c.s.staff.youth.M19.includes(5));
  }
 }
 assert.equal(c.s.staff.history.length,52);
 assert.ok(c.s.staff.people[6].teaching>12);
});

import {currentStaff,roles,levels,paidThisMonth} from './club/staff.mjs';
import {sealBody} from './persistence/envelope.mjs';

test('Each specialty starts covered and can be scouted without hiring',async()=>{
 const c=await career(),s=currentStaff(c.s.staff);
 assert.equal(c.s.staff,undefined);
 assert.equal(new Set(Object.values(s.roles)).size,Object.keys(roles).length-1);
 for(const k of Object.keys(roles).slice(1)){
  const pool=s.people.filter(p=>!p.active&&p.skills[k]);
  const volunteers=pool.filter(p=>p.bond==='Socio'&&!p.fee&&!p.term);
  const specialist=pool.find(p=>p.term===1&&p.fee>0&&p.skills[k]>=18);
  assert.ok(volunteers.some(v=>specialist.skills[k]>v.skills[k]),k);
  if(k!=='youth')assert.ok(s.people[s.roles[k]].active&&s.people[s.roles[k]].skills[k]);
 }
 for(const l of levels)assert.ok(s.youth[l].every(i=>s.people[i].active&&s.people[i].skills.youth));
 assert.deepEqual(currentStaff(),s);
});

test('Hire transfers future responsibility, guards stale offers and stops future pay on replacement',async()=>{
 const c=await career(),s=currentStaff(),out=s.roles.pf;
 const hire={roster:2,op:'join',key:'pf',out,id:7,duration:3};
 await c.staff({roster:2,op:'rule',key:'gym',id:out,mode:2});
 const before=structuredClone(c.s);
 assert.throws(()=>staffAction({...c.s,finances:{...c.s.finances,cash:0}},c.e,id,hire),/FINANCE_CASH/);
 assert.deepEqual(before,c.s);
 await c.staff(hire);
 assert.equal(c.s.staff.roles.pf,7);
 assert.equal(c.s.staff.rules.gym.id,7);
 assert.ok(!c.s.staff.people[out].active);
 assert.ok(c.s.staff.week.blocks.every(b=>b.lead!==out));
 await c.step('STAFF',{...hire,id:16},'STAFF_INVALID');
 await c.staff({...hire,id:16,out:7});
 assert.equal(c.s.staff.roles.pf,16);
 assert.equal(c.s.staff.people[7].active,false);
 const f=settleFinances(c.s,'2027-03-08','2027-06-08');
 assert.equal(f.finances.ledger.filter(x=>x.action==='STAFF').length,1);
 const loaded=await createVerifier()(structuredClone(c.b));
 assert.deepEqual(loaded.envelope.state.cycle.staff,c.s.staff);
});

test('v1 contracts migrate once and replacing a shared coach preserves remaining jobs',async()=>{
 const c=await career();
 await c.staff({op:'join',id:7,duration:3});
 const preview=currentStaff(c.s.staff);
 assert.equal(preview.roles.pf,7);
 assert.ok(paidThisMonth(c.s.finances.ledger,'2027-03-08',preview.people[7]));
 const fw=preview.people.find(p=>!p.active&&p.skills.fw);
 await c.staff({roster:2,op:'join',key:'fw',out:3,id:fw.id,duration:3});
 assert.equal(c.s.staff.roles.fw,fw.id);
 assert.equal(c.s.staff.roles.line,3);
 assert.ok(c.s.staff.people[3].active);
 const youth=c.s.staff.people.find(p=>!p.active&&p.skills.youth);
 await c.staff({roster:2,op:'join',key:'youth',level:'M19',slot:0,out:3,id:youth.id,duration:3});
 assert.deepEqual(c.s.staff.youth.M19,[youth.id,4]);
 assert.equal(c.s.staff.roles.line,3);
 assert.equal(c.s.finances.ledger.length,1);
 assert.deepEqual((await createVerifier()(c.b)).envelope.state.cycle,c.s);
});
