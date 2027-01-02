import {defaultCoach} from './club/identity.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialEnvelope,prepareCommand,prepareNext} from './persistence/envelope.mjs';
import {createCareerInitial,createVerifier,MANIFEST,transition} from './career/career.mjs';
import {TOP14_SQUADS} from './competition/top14-squads.mjs';
import {seasonDays} from './competition/catalog.mjs';
import {academyLeague} from './players/academy-league.mjs';
import {academyReadModel} from './players/academy.mjs';
import {simultaneous,preparePlayerFixture} from './players/cycle.mjs';
import {CONTACT_XV} from './match/spatial-laws.mjs';
import {weekly,absence,candidates,renew,influence} from './club/community.mjs';
import {withLife,lifeView} from './club/life.mjs';

const id='urba-san-cirano-first',universeId='life-test';
async function start(index){
 const seed=index.toString(16).padStart(32,'0');
 let b=await initialEnvelope(MANIFEST,universeId,await createCareerInitial({edition:{mode:TOP14_SQUADS,universeId},managedTeamId:id,seed,constraints:[]}));
 async function step(type,payload,invalid=false){
  const p=await prepareCommand({universeId,type,payload,commandId:'cmd-'+b.revision,expectedRevision:b.revision});
  const d=await transition(b,p.command);
  if(invalid){assert.equal(d.accepted,false);return}
  assert.equal(d.accepted,true,JSON.stringify(d.reasonCodes));
  b=(await prepareNext(b,p,d,MANIFEST)).envelope;
 }
 const act=(op,key,value=0,invalid=false)=>step('LIFE',{op,key,value},invalid);
 return {step,act,get b(){return b},get n(){return b.state.cycle},get e(){return b.state.edition},
  get l(){return lifeView(withLife(this.n,this.e,id),id)},
  async close(round){
   const dispositions=this.e.fixtures.filter(f=>f.round===round&&!this.n.confirmed[f.fixtureId]&&!this.n.rivalResults[f.fixtureId])
    .map(f=>({fixtureId:f.fixtureId,status:'NOT_PLAYED',reason:'prueba aislada de calendario'}));
   await step('CLOSE_WEEK',{day:seasonDays(this.e)[round-1]+1,dispositions});
  }};
}
test('Motivation, presence, deterministic training, distinct tiers and recovery',()=>{
 const h={m:8,roots:50,priority:'Estudio',load:60,until:3,duty:'Exámenes',practices:[],missed:0};
 const c={union:74,leadership:65,results:10,captain:'a',vice:'b'};
 const people={a:{lead:90,practices:[]},b:{lead:65,practices:[]}};
 assert.ok(influence(c,people,{a:{},b:{}})>influence(c,people,{a:{injury:{}},b:{}}));
 const counts=new Set();
 for(let week=0;week<100;week++){
  const attendance=tier=>[0,1,2].map(i=>absence('seed',tier,'a',week,i,h));
  assert.deepEqual(attendance('TOP14'),['','','']);
  assert.deepEqual(attendance('PRIMERA_A'),attendance('PRIMERA_A'));
  counts.add(attendance('PRIMERA_A').filter(x=>!x).length);
  const prior=h.m;weekly(h,c,week);
  assert.ok(Math.abs(h.m-prior)<=6&&h.m>=0&&h.m<=100);
 }
 assert.ok(counts.has(0)&&counts.has(1)&&counts.has(3));
});
test('Juveniles: retention and teaching over five seasons, two routes',()=>{
 const outcomes=[0,1].map(route=>{
  const retained=[0,0,0,0,0],quality=retained.slice();
  for(let i=0;i<200;i++){
   const p=candidates('seed'+i,2027,'M15',1)[route][0];
   for(let year=0;year<5;year++){
    retained[year]++;quality[year]+=p.skills.youth;
    if(!renew(p,'seed'+i,2028+year,false))break;
   }
  }
  return [0,2,4].map(k=>[retained[k],quality[k]/retained[k]]);
 });
 console.log('Cohortes de 200 · temporadas 1/3/5 · [presentes, capacidad]',JSON.stringify(outcomes));
 const [outside,local]=outcomes;
 assert.ok(outside[0][1]>local[0][1]&&local[2][1]>local[0][1]&&outside[2][0]>0&&local[2][0]<200&&local[2][0]>outside[2][0]);
});
test('Private interest, independent decision, real score, read state and replay',async()=>{
 const g=await start(8);
 assert.ok(!g.n.life);
 assert.ok(g.l.articles.every(a=>a.type==='Previa'));
 const interest=g.l.pending.find(x=>x.kind==='Interés'),pid=interest.subject;
 await g.act('answer',interest.uid,0);
 await g.act('answer',interest.uid,0,true);
 await g.act('talk',pid);await g.act('talk',pid,0,true);
 await g.act('rest',g.l.vice);
 await g.step('TRAIN',{day:1,plan:{focus:'SKILLS',minutes:55}});
 assert.equal(g.l.people[g.l.vice].practices[0][1],0);
 const f=g.e.fixtures.find(x=>[x.homeTeamId,x.awayTeamId].includes(id));
 await g.step('PLAY',{fixtureId:f.fixtureId});
 const article=g.l.articles.find(x=>x.type==='URBA');
 assert.equal(article.date,f.localDate);
 const {totals}=await createVerifier()(g.b),score=totals.results[0].score;
 assert.ok(article.deck.includes(score[f.homeTeamId]+' – '+score[f.awayTeamId]));
 await g.act('read',article.articleId);
 await g.step('RIVALS',{round:1});await g.close(1);
 await g.act('answer',g.l.pending.find(x=>x.kind==='Propuesta').uid,1);
 assert.equal(g.l.history.at(-1).result,'Continúa');
 const loaded=await createVerifier()(JSON.parse(JSON.stringify(g.b)));
 assert.equal(loaded.envelope.state.cycle.life.articles.find(a=>a.articleId===article.articleId).read,true);
 assert.equal(new Set(g.l.articles.map(a=>a.articleId)).size,g.l.articles.length);
});
test('Decision -> vacancy or renewal, external exit, two seasons, valid XV and cold reload',async()=>{
 const g=await start(22);
 const director={...defaultCoach,first:'Ariel',last:'Luna',scheme:2};
 await g.act('director','{}',0,true);
 await g.act('director',JSON.stringify(director));
 const initial=g.l.pending,interest=initial.find(x=>x.kind==='Interés');
 await g.act('answer',initial.find(x=>x.kind==='Formación').uid,0);
 assert.ok(g.n.staff.youth.M15.every(i=>g.n.staff.people[i].source==='externos'));
 await g.act('answer',interest.uid,1);
 await g.close(1);
 await g.act('answer',g.l.pending.find(x=>x.kind==='Propuesta').uid,3);
 assert.equal(g.l.exits[0].pid,interest.subject);
 for(let year=0;year<2;year++){
  for(let round=year?1:2;round<=26;round++)await g.close(round);
  await g.step('NEXT_SEASON',{});
  assert.deepEqual(g.l.director,director);
  assert.equal(g.n.players[interest.subject],undefined);
  assert.equal(g.l.archive[0].pid,interest.subject);
  assert.equal(Object.keys(g.n.players).length,14*23);
  for(const f of g.e.fixtures.filter(x=>x.round===1)){
   const ready=preparePlayerFixture(g.n,g.e,f.fixtureId,{teamId:id,phaseModel:CONTACT_XV,penalty:'AUTO'});
   assert.equal(ready.status,'READY');
   for(const t of ready.match.input.teams)assert.equal(new Set([...t.starters,...t.bench].map(x=>x.playerId)).size,23);
  }
 }
 await createVerifier()(JSON.parse(JSON.stringify(g.b)));
});
test('A later M15 appointment cannot rewrite an existing result or its news',async()=>{
 const g=await start(12);
 await g.close(1);
 const result=()=>academyLeague(g.n,g.e,id,'M15',academyReadModel(g.n,g.e,id,'M15'),true).squads.A.results[0];
 const first=result(),article=g.l.articles.find(a=>a.source==='M15-1');
 assert.ok(article.title.includes(first.score+' – '+first.against));
 const quality=g.n.life.academyWeeks[1].M15[id];
 await g.act('answer',g.l.pending.find(x=>x.kind==='Formación').uid,1);
 await g.close(2);
 assert.notEqual(g.n.life.academyWeeks[2].M15[id],quality);
 assert.deepEqual(result(),first);
 assert.ok(g.l.articles.some(a=>a.articleId===article.articleId&&a.title===article.title));
});

test('League-wide previews, stable migration and seven match reports per round',async()=>{
 const g=await start(2);
 const previews=g.l.articles.filter(a=>a.type==='Previa');
 assert.equal(previews.length,7);
 assert.equal(new Set(previews.flatMap(a=>a.teams)).size,14);
 const legacy=withLife(g.n,g.e,id,false);
 assert.equal(legacy.life.articles.length,1);
 const upgraded=withLife(legacy,g.e,id);
 assert.equal(upgraded.life.articles.length,7);
 assert.equal(legacy.life.articles.length,1);
 const away=previews.find(a=>!a.teams.includes(id));
 await g.act('read',away.articleId);
 const f=g.e.fixtures.find(f=>[f.homeTeamId,f.awayTeamId].includes(id));
 const expected=await simultaneous(g.n,g.e,f);
 const keys=Object.keys(expected);
 assert.equal(keys.length,6);
 const staggered={...g.e,fixtures:g.e.fixtures.map(x=>x.fixtureId===keys[0]?{...x,localTime:'18:00'}:x)};
 const { [keys[0]]:late,...others }=expected;
 assert.deepEqual(await simultaneous(g.n,staggered,f),others);
 for(const {score,half} of Object.values(expected))
  for(const team of Object.keys(score))assert.ok(half[team]>=0&&half[team]<=score[team]);
 assert.equal(Object.keys(g.n.rivalResults).length,0);
 await g.step('PLAY',{fixtureId:f.fixtureId,matchday:1});
 assert.deepEqual(g.n.rivalResults,expected);
 assert.equal(g.l.articles.filter(a=>a.type==='URBA').length,7);
 await g.step('RIVALS',{round:1},true);
 await g.close(1);
 assert.equal(g.l.articles.filter(a=>a.type==='URBA').length,7);
 assert.equal(g.l.articles.filter(a=>a.type==='Previa').length,14);
 const {envelope}=await createVerifier()(JSON.parse(JSON.stringify(g.b)));
 assert.equal(envelope.state.cycle.life.articles.find(a=>a.articleId===away.articleId).read,true);
});

test('Headlines use pre-match standings, streaks, derbies and only previous results',async()=>{
 const {matchStory}=await import('./club/press.mjs');
 const [home,away,casi]=['sic','cuba','casi'].map(k=>'urba-'+k+'-first');
 const fixture={round:6,homeTeamId:home,awayTeamId:away};
 const table=[home,'b','c','d','e',away,casi].map((teamId,i)=>({teamId,points:21-i*3}));
 const state={life:{table,articles:[],clubs:{[home]:{run:['G','G','G']},[away]:{run:Array(5).fill('P')},[casi]:{run:[]}}}};
 const s=matchStory(state,fixture,{[home]:19,[away]:20},id);
 assert.match(s.title,/CUBA.*5 derrotas en cancha de SIC/);
 assert.match(s.body,/por un punto como visitante/);
 assert.match(s.body,/SIC \(1º, 21 pts\).*CUBA \(6º, 6 pts\)/);
 assert.ok(s.relevance>6);
 assert.equal(state.life.clubs[away].streak,1);
 const derby={...fixture,awayTeamId:casi};
 state.life.articles=[{teams:[home,casi],score:{[home]:14,[casi]:7}}];
 const classic=matchStory(state,derby,{[home]:20,[casi]:31},id);
 assert.match(classic.title,/CASI ganó el clásico de San Isidro de visitante/);
 assert.match(classic.body,/SIC 14 – 7 CASI/);
 assert.match(matchStory(state,derby,{[home]:20,[casi]:20},id).title,/empataron el clásico/);
});

test('Appearance follows each player ID, validates options and resets independently',async()=>{
 const g=await start(47);
 const [a,b]=Object.keys(g.n.players);
 const before=structuredClone(g.n.players[a]);
 const face={skin:1,hair:5,eyes:0,jaw:0,cut:4,beard:3};
 await g.act('face',a,face);
 await g.act('face',b,{...face,skin:4});
 await g.act('face',b,{...face,eyes:5},true);
 await g.act('face','not-a-player',face,true);
 assert.deepEqual(g.n.players[a],before);
 assert.deepEqual(g.l.faces[a],face);
 await g.act('face',a,null);
 const {envelope}=await createVerifier()(JSON.parse(JSON.stringify(g.b)));
 assert.deepEqual(envelope.state.cycle.life.faces,{[b]:{...face,skin:4}});
});

test('Private requests are rare, adult, temporary, deterministic and absent from the press',async()=>{
 const {conversation}=await import('./club/community.mjs');
 let count=0,example;
 for(let i=1;i<=400;i++){
  const seed=i.toString(16).padStart(32,'0');
  const dates=Array.from({length:26},(_,j)=>conversation(seed,2027,id,j+1,26));
  const personal=dates.filter(x=>x&&x.kind!=='Liderazgo');
  assert.ok(personal.length<=1);
  count+=personal.length;
  if(personal.length&&dates[1]===personal[0])example=i;
 }
 console.log('Private requests in 400 seasons',count);
 assert.ok(count>32&&count<120);
 assert.ok(example);
 const g=await start(example);
 await g.close(1);
 const x=g.l.pending.find(x=>['Casamiento','Mudanza','Paternidad'].includes(x.kind));
 const p=g.n.players[x.subject];
 assert.ok(p.age>=18&&p.teamId===id);
 const prior=g.l.people[x.subject].m;
 await g.act('answer',x.uid,1);
 assert.equal(g.l.people[x.subject].availability,'Descanso');
 assert.equal(g.l.people[x.subject].m,prior);
 await g.close(2);
 assert.ok(g.l.history.some(r=>r.subject===x.subject&&r.kind==='Regreso'));
 assert.ok(!JSON.stringify(g.l.articles).includes(x.kind));
 await createVerifier()(JSON.parse(JSON.stringify(g.b)));
});

test('Camera holds complete shots or omits them at high speeds',async()=>{
 const {tryScene}=await import('./playable/body-language.mjs');
 const scene=(t,pace=1,tries=1,length=30)=>tryScene(t,length,{tries},pace,'auto');
 assert.equal(scene(10),'bench');
 assert.equal(scene(10,2),'field');
 assert.equal(scene(10,1,2),'field');
 assert.equal(scene(10,1,1,15),'field');
 assert.equal(scene(7,2),'huddle');
 assert.equal(scene(7,8),'field');
 assert.equal(scene(2),'field');
});

test('Crowd layers have headroom, non-identical sides and soft effect boundaries',async()=>{
 const {standSamples}=await import('./playable/ambience.mjs');
 const [home,away,cheer]=await Promise.all([standSamples(383),standSamples(384),standSamples(865,true)]);
 assert.notDeepEqual(home,away);
 for(const data of [home,away,cheer]){
  const peak=data.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
  assert.ok(peak>.75&&peak<.81);
 }
 assert.equal(Math.abs(cheer[0])+Math.abs(cheer.at(-1)),0);
});
