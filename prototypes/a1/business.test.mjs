import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition} from './competition/catalog.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {createPlayerCycle,makeTrainingWindow,applyTraining,playerReadModel} from './players/cycle.mjs';
import {grade,publicPlayer} from './players/ratings.mjs';
import {matchCrowd} from './club/support.mjs';
import {withClubs,withManagement,settleFinances,financeAction,financeReadModel,settleMatch} from './club/finances.mjs';

const id='urba-san-cirano-first',other='urba-newman-first',date='2027-03-08';
const fresh=()=>withManagement(withClubs({revision:0},date,id),date);
const act=(s,a)=>financeAction(s,s.finances.month+'-08',a);
const view=(s,games=[])=>financeReadModel(s,s.finances.month+'-08',games);
const until=(s,m)=>settleFinances(s,date,m+'-01');
const game=(fixtureId,home=true)=>({fixtureId,localDate:'2027-03-13',homeTeamId:home?id:other,awayTeamId:home?other:id});
function play(s,f,total=500,win=true){
 const confirmed={...s.confirmed,[f.fixtureId]:{crowd:{total}}};
 return settleMatch({...s,confirmed},date,f,{[id]:win?17:12,[other]:12});
}

test('Public attributes span 1–99 and the same technical profile is rated by position',()=>{
 assert.deepEqual([-2,1,10.5,20,24].map(grade),[1,1,50,99,99]);
 const attributes={carry:10,defense:10,ruck:1,kicking:20,goalKicking:20,passing:20};
 const role=position=>publicPlayer({position,attributes,rugby:{stars:3,speed:20}});
 assert.ok(role(10).overall>role(2).overall);
 assert.deepEqual(role(2).rugby,{stars:3,speed:99});
 assert.equal(attributes.ruck,1);
});

test('Gym upgrades cost more each month and improve physical training only for the owner',async()=>{
 const e=makeEdition({mode:TOP14_SQUADS,universeId:'finance-gym'});
 const s=await createPlayerCycle(e);
 for(const p of playerReadModel(s)){
  assert.ok([p.overall,...Object.values(p.attributes),...Object.values(p.rugby)].every(n=>Number.isInteger(n)&&n>=1&&n<=99));
  assert.ok(s.players[p.playerId].attributes.carry<=20);
 }
 const a=fresh(),b=act(a,'GYM'),c=act(act(until(b,'2028-03'),'REQUEST_GYM_FITNESS'),'GYM');
 assert.deepEqual([a,b,c].map(k=>view(k).monthly.breakdown.gym),[12,21,41]);
 assert.throws(()=>act(c,'GYM'),/FINANCE_ACTION/);
 const w=makeTrainingWindow(s,e,1,[id,other].map(teamId=>({teamId,focus:'SCRUM',minutes:100})));
 const runs=await Promise.all([a,b,c].map(k=>applyTraining({...s,finances:k.finances},e,w)));
 const fit=team=>runs.map(r=>Object.values(r.players).filter(p=>p.teamId===team).reduce((t,p)=>t+p.fitness.CONTACT,0));
 const [x,y,z]=fit(id);
 assert.ok(x<y&&y<z);
 assert.equal(new Set(fit(other)).size,1);
});

test('Fee groups partition the roll and changing a rate affects both dues and retention',()=>{
 const s=fresh(),m=view(s).monthly;
 assert.equal(m.dues,150);
 assert.equal(m.categories.reduce((n,r)=>n+r.members,0),2500);
 const high=act(s,'FEE_2_2'),low=act(s,'FEE_2_0');
 assert.ok(view(high).monthly.dues>150&&view(low).monthly.dues<150);
 assert.ok(view(high).monthly.count<2500&&view(low).monthly.count>2500);
 assert.equal(view(high).monthly.dues,until(high,'2027-04').finances.ledger.at(-1).dues);
 assert.throws(()=>act(high,'FEE_4_1'),/FINANCE_ACTION/);
});

test('Fixed contract pays once per month, expires and cannot stack with old or new offers',()=>{
 const a=act(fresh(),'SIGN_FIXED');
 assert.equal(a.finances.cash,1290);
 assert.throws(()=>act(a,'SIGN_WINS'),/FINANCE_ACTION/);
 assert.equal(act(a,'CANCEL_DEAL').finances.cash,1160);
 const b=until(a,'2028-10');
 assert.equal(b.finances.ledger.filter(r=>r.sponsor===82).length,18);
 assert.equal(b.finances.deal,null);
 assert.equal(view(b).offers.length,3);
 const old=act(withClubs({revision:0},date,id),'SPONSOR');
 const upgraded=withManagement(old,date);
 assert.equal(view(upgraded).monthly.sponsor,95);
 assert.throws(()=>act(upgraded,'SIGN_GATE'),/FINANCE_ACTION/);
 assert.equal(view(act(upgraded,'END_SPONSOR')).offers.length,3);
});

test('Wins sponsor counts only confirmed victories, once, and resets at the quarter',()=>{
 let s=act(fresh(),'SIGN_WINS');
 s=play(s,game('a'));
 assert.equal(settleMatch(s,date,game('a'),{}),s);
 s=play(s,game('b',false));
 s=play(s,game('c'),600,false);
 assert.equal(view(s).year[2].sponsor,55);
 s=play(s,game('d'));
 assert.equal(view(s).year[2].sponsor,265);
 const june=until(s,'2027-06');
 assert.equal(june.finances.deal.progress,0);
 assert.equal(june.finances.ledger.at(-1).bonus,210);
 const end=until(june,'2027-12');
 assert.equal(end.finances.lastDeal.earned,210);
 assert.equal(end.finances.deal,null);
 assert.equal(end.finances.ledger.at(-1).bonus,0);
});

test('Crowd contract uses home attendance only. Away travel and actual sales reconcile to cash',()=>{
 const a=act(fresh(),'SIGN_GATE');
 const b=play(a,game('b',false),1800);
 assert.equal(b.finances.cash,a.finances.cash-12);
 assert.equal(b.finances.deal.progress,0);
 const c=play(b,game('c'),1250);
 const row=c.finances.ledger.at(-1);
 assert.ok(row.buffet>0&&row.tickets>0&&row.merch>0);
 assert.equal(Math.round((row.tickets+row.buffet+row.merch)*100),row.amount*100);
 assert.equal(until(c,'2027-06').finances.deal.earned,135);
});

test('Board funds require justification, stay earmarked and are drawn only on execution',()=>{
 let s=act(fresh(),'REQUEST_GYM_YOUTH');
 assert.ok(s.finances.board.request.verdict);
 assert.throws(()=>act(s,'REQUEST_GYM_FITNESS'),/FINANCE_ACTION/);
 s=until(s,'2027-04');
 const a=act(s,'REQUEST_GYM_FITNESS');
 assert.equal(a.finances.cash,s.finances.cash);
 assert.throws(()=>act(a,'SCHOOL'),/FINANCE_BUDGET/);
 assert.equal(act(a,'RELEASE_GRANT').finances.board.grant,null);
 const b=act(a,'GYM');
 assert.equal(b.finances.board.spent,156);
 assert.equal(b.finances.cash,a.finances.cash-156);
 assert.equal(b.finances.board.grant,null);
 assert.throws(()=>act(b,'GYM'),/FINANCE_BUDGET/);
 const starter=act(fresh(),'REQUEST_STARTER_YOUTH');
 assert.throws(()=>act(starter,'SCHOOL'),/FINANCE_BUDGET/);
 assert.equal(until(b,'2028-03').finances.board.spent,0);
});

test('12 monthly forecasts reconcile without speculative prizes, events or renewals',()=>{
 const s=act(act(fresh(),'EVENT'),'SIGN_WINS');
 assert.throws(()=>act(s,'EVENT'),/FINANCE_ACTION/);
 const games=[game('a'),game('b',false)];
 const m=view(s,games).year;
 assert.deepEqual(view(s,[...games,{...game('c'),localDate:'2027-06-01'}]).quarter,{games:2,home:1});
 assert.equal(m.length,12);
 assert.equal(m[0].games,2);
 assert.equal(m[0].travel,12);
 assert.equal(m[9].sponsor,0);
 const next=games.reduce((q,g)=>play(q,g,matchCrowd(s.finances,g).total),s);
 assert.equal(m[0].balance,until(next,'2027-04').finances.cash);
 assert.equal(m.at(-1).balance,until(next,'2028-03').finances.cash);
 assert.equal(s.finances.ledger.length,2);
});

test('First-team grades track each club across seasons without rewriting the simulation',async()=>{
 const e=makeEdition({mode:TOP14_SQUADS,universeId:'club-grades'});
 const s=await createPlayerCycle(e),{finances}=fresh();
 const players=playerReadModel(s);
 assert.equal(Object.keys(finances.clubs).length,14);
 for(const [team,c] of Object.entries(finances.clubs)){
  const squad=players.filter(p=>p.teamId===team);
  assert.equal(squad.length,23);
  const grades=squad.map(p=>p.overall);
  assert.ok(grades.every(n=>Math.abs(n-c.overall)<=4&&n<=99));
  assert.ok(Math.abs(grades.reduce((a,b)=>a+b,0)/grades.length-c.overall)<.25);
  assert.ok(new Set(grades).size>=5);
  if(team===id)assert.deepEqual([Math.min(...grades),Math.max(...grades)],[75,82]);
 }
 for(const overall of [81,99]){
  const clubs={...finances.clubs,[id]:{...finances.clubs[id],overall}};
  const next=playerReadModel({...s,finances:{...finances,clubs}});
  next.forEach((p,i)=>{
   const old=players[i],original=s.players[p.playerId];
   if(p.teamId!==id)assert.deepEqual(p,old);
   else assert.equal(p.overall,Math.min(99,old.overall+overall-78));
   assert.equal(p.rugby.stars,old.rugby.stars);
   assert.ok(Object.values(original.attributes).every(n=>n<=20));
  });
 }
});
