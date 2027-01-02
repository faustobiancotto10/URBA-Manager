import {test} from 'node:test';
import assert from 'node:assert/strict';
import {top14Table} from './competition/season.mjs';
import {priorRanks,previousOrder,decision,drawCup,recordCup,extraTime,nextCup} from './competition/playoffs.mjs';

const teams=['A','B','C','D'];
const clubs=teams.map(teamId=>({teamId,name:teamId}));
const rank=games=>top14Table(clubs,games,priorRanks([...teams].reverse()));
const vs=(a,b,x,y,t=0,u=0)=>({score:{[a]:x,[b]:y},tries:{[a]:t,[b]:u}});
test('Top 14 · bonus at three net tries, losing margin seven and no bonus in a draw',()=>{
 for(const [x,y,t,u,w,l] of [[35,14,5,2,5,0],[28,21,4,3,4,1],[21,15,3,0,5,1],[28,20,4,2,4,0],[24,24,4,0,2,2]]){
  const rows=rank([vs('A','B',x,y,t,u)]);
  assert.deepEqual(['A','B'].map(id=>rows.find(r=>r.teamId===id).points),[w,l]);
 }
});
test('Top 14 · direct result before global difference, mini-table and previous ranking',()=>{
 const a=vs('A','B',15,0),b=vs('B','C',44,0),c=vs('C','A',12,0);
 const order=games=>rank(games).map(r=>r.teamId).join('');
 assert.equal(order([a,b]),'ABDC');
 assert.equal(order([a,b,c]),'BACD');
 assert.equal(order([]),'DCBA');
 // A beats B/C. B and C draw, then split their outside games by different margins.
 const shared=[vs('A','B',20,0),vs('A','C',20,0),vs('B','C',0,0),vs('C','D',22,0),vs('B','D',32,0),vs('B','D',0,0),vs('C','D',0,0)];
 assert.equal(order(shared),'ABCD');
});
test('Top 14 · final ties use counts, discipline, first score and seeding',()=>{
 const f={homeTeamId:'A',awayTeamId:'B',stage:'FINAL'};
 const winner=actions=>decision(f,{A:10,B:10},actions,['B','A']).winner;
 const card=(teamId,kind)=>({teamId,kind});
 assert.equal(winner([]),'B');
 for(const kind of ['TRY','DROP_GOAL','PENALTY_GOAL','CONVERSION'])assert.equal(winner([card('A',kind)]),'A');
 for(const kind of ['YELLOW','RED'])assert.equal(winner([card('B',kind)]),'A');
 assert.equal(winner([card('A','TRY'),card('B','TRY')]),'A');
 assert.equal(winner([card('A','TRY'),card('B','TRY'),card('A','RED')]),'B');
 const rolls=[0,0,...Array(10).fill(1),0,0,0];
 const goal=extraTime(['A','B'],()=>rolls.shift(),[80,80]);
 assert.deepEqual([goal.minute,goal.half,goal.points],[91,2,5]);
 assert.equal(extraTime(['A','B'],()=>.8,[80,80]).minute,100);
});
test('Top 14 · semifinals, no third-place game, regular ranking frozen, no relegations',()=>{
 const e={editionId:'2027',universeId:'test',fixtures:[{localDate:'2027-10-09',timezone:'America/Argentina/Buenos_Aires'}]};
 const table=Array.from({length:14},(_,i)=>({teamId:teams[i]??String(i)}));
 const s={cup:drawCup(e,table),seed:'x'};
 function complete(a,b,date,x,y){
  const f=nextCup(s.cup);
  assert.deepEqual([f.homeTeamId,f.awayTeamId,f.localDate,f.neutral],[a,b,'2027-10-'+date,true]);
  s.cup=recordCup(s,e,f,{[a]:x,[b]:y},[]);
 }
 complete('A','D',22,14,14);
 complete('B','C',23,12,25);
 complete('A','C',30,18,21);
 assert.equal(s.cup.champion,'C');
 assert.equal(s.cup.runnerUp,'A');
 assert.equal(nextCup(s.cup),undefined);
 assert.deepEqual(s.cup.order,table.map(t=>t.teamId));
 assert.deepEqual(previousOrder(table,[{table,cup:s.cup}]),['C','A','B','D',...s.cup.order.slice(4)]);
});
