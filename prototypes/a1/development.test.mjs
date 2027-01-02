import test from 'node:test';
import assert from 'node:assert/strict';
import {pathway,reviewPath,recordForm,promotePath,prospect,withProgression} from './players/development.mjs';
import {weekly} from './club/community.mjs';
import {tryScene} from './playable/body-language.mjs';
import {standSamples,standStyle,terrace,sectorPulse} from './playable/ambience.mjs';
import {trainingCap} from './players/cycle.mjs';

const stats=n=>({carry:n,defense:n,passing:n,ruck:n,kicking:n,goalKicking:n});
const player=age=>({age,playerId:'A',teamId:'a',position:6,attributes:stats(12),potential:stats(15),trainingMinutes:0});
function check(age,mark,minutes,final=true,overall=80){
 const p=player(age),path=pathway(p,overall);
 const ceiling=path.ceiling;
 Object.assign(path,{points:mark*minutes/80,weight:minutes/80,minutes,fixtures:13});
 const next=reviewPath({...p,trainingMinutes:1100},{path,m:72},{results:60},final);
 return {path,ceiling,next};
}
test('Two reviews: veteran decline starts at 31, strong form protects and an exceptional year can add one',()=>{
 for(const [age,mark,mins,mid,expected] of [[30,4,900,0,0],[31,5,900,0,-1],[34,4,900,-1,-1],
  [35,6.6,810,0,0],[36,8,850,0,1],[32,10,35,0,-1],[33,0,0,0,-1]]){
  assert.equal(check(age,mark,mins,false).path.delta,mid);
  const {path,next}=check(age,mark,mins);
  assert.equal(path.delta,expected);
  assert.equal(Math.sign(next.attributes.carry-12),expected);
  assert.equal(path.fixtures,0);
 }
 assert.equal(check(34,8,900,true,99).path.overall,99);
 assert.equal(check(35,3,650,true,1).path.overall,1);
});
test('Projection follows a promoted prospect and responds to opportunity, training, team and form',()=>{
 const p=player(19),path=promotePath(p,78);
 assert.equal(path.ceiling,prospect(p,78));
 const good=check(20,8,880),bench=check(20,5,50);
 assert.ok(good.path.ceiling>good.ceiling&&bench.path.ceiling<bench.ceiling);
 assert.ok(good.path.delta>bench.path.delta);
 const top=check(19,9,950,true,99);
 assert.equal(top.path.ceiling,99);assert.equal(top.path.delta,0);
 const n={players:{A:p,B:{...p,playerId:'B'}},life:{people:{A:{path},B:{path:pathway(p,79)}}}};
 const x={ms:4800000,contactActions:4,runningActions:6};
 recordForm(n,{exposure:{A:x,B:{...x,contactActions:12}}},[]);
 assert.ok(n.life.people.B.path.points>path.points&&path.minutes===80);
});
test('Study cannot block Top 14. Partial sessions, medical leave and agreed rest do not trigger absence streaks',()=>{
 const p={...player(20),job:'STUDENT',blockedTrainingDays:[1]};
 const s={players:{A:p},revision:3,life:{week:1,tier:'TOP14',pending:[],later:[],
  people:{A:{priority:'Estudio',m:65,roots:50,practices:[]}}},constraints:[{kind:'STUDY',day:1,playerId:'A',allowedMinutes:0}]};
 const next=withProgression(s,[{playerId:'A',overall:77}]);
 assert.equal(next.life.growthFrom,4);
 assert.equal(trainingCap(next,p,1),100);assert.equal(trainingCap(s,p,1),0);
 const h=next.life.people.A;
 assert.notEqual(h.priority,'Estudio');
 const missed=[0,0,'Trabajo'];
 for(const [sessions,expected] of [[[[0,30,''],missed],0],[[[0,0,'Lesión']],0],[[[0,0,'Descanso acordado']],0],[[missed],1],[[missed],2]]){
  h.practices=sessions;weekly(h,{union:30,leadership:40,results:0},2);
  assert.equal(h.missed,expected);assert.ok(Math.abs(h.delta)<=4);
 }
});
test('Crowd sound has a shared pulse, alternating voices and a break. No cuts at high speed or without fans',async()=>{
 const [a,b,band]=await Promise.all([standSamples(11,false,0),standSamples(12,false,1),terrace(3801)]);
 assert.equal(a.length,band.length);assert.equal(a.length,b.length);
 assert.ok(a.slice(0,32000).some(x=>x>.1)&&b.slice(0,32000).every(x=>x===0));
 assert.ok(b.slice(48000,80000).some(x=>x>.1));
 assert.ok(sectorPulse(14.8,0).rest&&sectorPulse(3.2,1).call);
 assert.notDeepEqual(standStyle('a'),standStyle('b'));
 const beat={tries:2,supported:true};
 assert.equal(tryScene(10,20,beat,1,'auto'),'stand');
 for(const [dur,pace,view] of [[15,1,'auto'],[20,2,'auto'],[20,1,'full']])
  assert.equal(tryScene(10,dur,beat,pace,view),'field');
});
