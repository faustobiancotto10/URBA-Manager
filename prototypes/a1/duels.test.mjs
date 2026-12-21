import assert from 'node:assert/strict';
import test from 'node:test';
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
import {strideAt} from './match/stride.mjs';
import {cleanRun,chooseDuel} from './match/duels.mjs';

test('V10 · partido archivado no cambia con V11',async()=>{
  assert.equal((await simulateMatch(scenario(0,'territory',10))).logHash,'b6398ab0021db8ffd83340fb2de893ad11e178c8a7e6a4ef912e69c3482060b1');
});
test('V11 · reconoce cobertura y no regala la pelota con el ingoal libre',()=>{
  const p={x:87,y:24,speed:8,vx:7,load:0};
  const d={x:92,y:34,speed:7,vx:0,vy:0,down:0,checked:0};
  assert.equal(cleanRun(p,[d],1,2,13),true);
  assert.equal(cleanRun(p,[{...d,y:26}],1,2,13),false);
  assert.equal(cleanRun(p,[{...d,x:86,y:24,vx:9,speed:9}],1,2,13),false);
});
test('V11 · repertorio y apoyos',()=>{
  const used=new Set();
  for(const outside of [true,false])for(let i=0;i<200;i++){
    const m=chooseDuel({stars:5,flair:17,decisions:15,agility:16,balance:13},
      {ttc:.87,space:6,load:.1,speed:6,support:true,edge:true,outside,cover:false,drift:2,random:[.01,i/200]});
    used.add(m);
  }
  for(const m of ['SIDE_STEP','SWERVE','DOUBLE_STEP','IN_OUT','OUT_IN','GOOSE_STEP','PACE','STOP_GO','DUMMY_PASS'])assert.ok(used.has(m),m);
  assert.ok(strideAt('STOP_GO',.36).pace<.24);
  assert.ok(strideAt('IN_OUT',.2).lateral<0&&strideAt('IN_OUT',.62).lateral>0);
});

test('V11 · contacto, ayudas, posesión y control del archivo',async()=>{
  const m=scenario(0,'wide',11);
  const a=await simulateMatch(m,{capture:true,continuous:true}),b=await simulateMatch(m);
  assert.equal(a.status,'COMPLETED');
  assert.equal(a.logHash,b.logHash);
  const counts={};
  for(const [i,e] of a.events.entries()){
    const {contact:c,fend,outcome}=e.payload;
    if(fend)counts[fend]=true;
    if(c){
      counts[c.angle]=true;
      if(c.assist){counts[c.assist]=true;assert.equal(e.actorIds.length,2);}
      if(outcome==='DOMINANT'&&c.net!==undefined)assert.ok(c.net<-.45);
      if(c.release)assert.equal(a.events[i+1].type,'OFFLOAD');
    }
  }
  for(const key of ['FRONT','CHASE','SIDE','DIAGONAL','JOIN','DOUBLE','CLEAR','FAILED'])assert.ok(counts[key],key);
  assert.ok(a.events.some(e=>e.type==='OFFLOAD'));
});

import {replayIndex,replayPosition} from './playable/replay.mjs';
test('Repetición con preparación, reloj parado y segmentos solapados',()=>{
  const timeline=[1,2].flatMap(period=>[{period,durationMs:12000,sampleMs:200},
    {period,durationMs:20000,sampleMs:200},{period,checkpoint:true}]);
  const frames=[{period:2,clockMs:2000,tick:130,events:[{type:'SCORE',kind:'TRY'}]}];
  const [moment]=replayIndex(frames,timeline);
  assert.deepEqual(moment.start,{index:3,elapsed:8});
  assert.deepEqual(moment.end,{index:4,elapsed:16});
  assert.deepEqual(replayPosition(timeline,1,-4),{index:0,elapsed:0});
});

import {lineCall,approach,preferredFoot} from './match/set-play.mjs';
test('Orientación del pie y alternativas de lineout en los dos sentidos',()=>{
  for(const sign of [1,-1])for(const foot of [1,-1]){
    const {back,through}=approach({x:50,y:35},sign,foot);
    assert.ok((back.y-35)*sign*foot<0&&(through.y-35)*sign*foot>0);
    assert.ok((through.x-back.x)*sign>0);
    assert.equal(preferredFoot({dominantFoot:foot},'x'),foot);
  }
  const pack=side=>Array.from({length:8},(_,j)=>({side,slot:j+1,skill:{carry:13,passing:13},
    profile:{balance:14,decisions:11},load:.1,build:{height:1}}));
  let state=23;
  const rand=()=>((state=(state*16807)%2147483647)/2147483647);
  const seen=new Set();
  for(let i=0;i<100;i++){
    const call=lineCall(pack(0),pack(1),{x:i%2?90:45},1,{width:.8},rand);
    seen.add(call.target);seen.add(call.count);seen.add(call.contest);
    assert.equal(call.lifters[0].length,2);
    if(!call.contest)assert.equal(call.steal,0);
  }
  assert.equal(seen.size,7);
});

import {readFileSync} from 'node:fs';
import {breakRead} from './match/duels.mjs';
import {playerStyle} from './players/rugby-profile.mjs';
import {buildAthlete,poseAt} from './playable/athlete.mjs';

test('Los tres servidores locales sirven todos los módulos importados por match/spatial.mjs',()=>{
  const spatial=readFileSync(new URL('./match/spatial.mjs',import.meta.url),'utf8');
  const needed=[...spatial.matchAll(/from '\.\/([a-z0-9-]+\.mjs)'/g)].map(m=>'/match/'+m[1]);
  assert.ok(needed.includes('/match/set-play.mjs')&&needed.includes('/match/duels.mjs'));
  for(const file of ['./playable/server.mjs','./career/browser-check.mjs','./integration/browser-check.mjs']){
    const src=readFileSync(new URL(file,import.meta.url),'utf8');
    for(const mod of needed)assert.ok(src.includes(mod),`${file} missing ${mod}`);
  }
});

test('V11 · lectura post-ruptura distingue try libre, fijar y pasar, duelo y protección',()=>{
  const p={id:'p1',x:86,y:24,speed:8,vx:7.2,vy:0,load:.05,slot:14,profile:{stars:4,decisions:14},style:{boldness:.55,security:.55}};
  const farDef={id:'d1',x:92,y:40,speed:7,vx:0,vy:0,down:0,checked:0,offside:false};
  assert.equal(breakRead(p,[farDef],[p],1,2,14).kind,'SCORE_RUN');
  const lastDef={id:'d2',x:91,y:25,speed:7.2,vx:-1,vy:0,down:0,checked:0,offside:false};
  const sup={id:'p2',x:84.6,y:18,speed:8,vx:7,vy:0,down:0,checked:0,offside:false};
  assert.equal(breakRead(p,[lastDef],[p,sup],1,2,14).kind,'DRAW_AND_PASS');
  assert.equal(breakRead({...p,profile:{stars:4,decisions:12}},[lastDef],[p],1,2,14).kind,'DUEL_LAST');
  const tight1={id:'d3',x:62.5,y:24.5,speed:7,vx:-1,vy:0,down:0,checked:0,offside:false};
  const tight2={id:'d4',x:62.2,y:21.5,speed:7,vx:-1,vy:0,down:0,checked:0,offside:false};
  assert.equal(breakRead({...p,x:60},[tight1,tight2],[p],1,2,40).kind,'PROTECT');
});

test('V11 · personalidad individual, expresividad corporal y 9 evasiones diferenciadas en poseAt',()=>{
  const s1=playerStyle('player-a',{flair:16,agility:15,balance:13,decisions:14},14);
  const s2=playerStyle('player-b',{flair:9,agility:10,balance:15,decisions:14},14);
  assert.deepEqual(s1,playerStyle('player-a',{flair:16,agility:15,balance:13,decisions:14},14));
  assert.notEqual(s1.cadence,s2.cadence);
  assert.ok(s1.boldness>s2.boldness);
  const m=buildAthlete('player-a',14);
  const base=poseAt({heading:0,speed:5.2,stride:.8,action:'RUN',age:.2,carrier:false,model:m});
  const sprint=poseAt({heading:0,speed:8.2,stride:.8,action:'RUN',age:.2,carrier:true,model:m,effort:1});
  const tired=poseAt({heading:0,speed:.2,stride:.8,action:'RUN',age:.2,carrier:false,model:m,fatigue:.9});
  const chase=poseAt({heading:0,speed:7.4,stride:.8,action:'RUN',age:.2,carrier:false,model:m,chase:1});
  assert.ok(sprint.neck[0]>base.neck[0]+1.5,'sprint debe inclinar el torso más adelante');
  assert.ok(chase.neck[0]>base.neck[0]+1.5,'persecución debe mostrar inclinación agresiva');
  assert.ok(tired.head[1]>base.head[1]-1,'fatiga debe modificar postura de reposo');
  const moves=['SIDE_STEP','GOOSE_STEP','SWERVE','DOUBLE_STEP','IN_OUT','OUT_IN','DUMMY_PASS','STOP_GO','PACE'];
  const silhouettes=new Map();
  for(const mv of moves){
    const p=poseAt({heading:0,speed:6.8,stride:1.1,action:mv,age:.28,carrier:true,model:m,skillDir:1,skillAge:.28,sidePass:-1});
    assert.ok(Number.isFinite(p.hip[0])&&Number.isFinite(p.grip[1])&&p.limbs.length===2,mv);
    silhouettes.set(mv,p);
  }
  assert.ok(silhouettes.get('GOOSE_STEP').lift>4,'goose step conserva elevación');
  assert.notEqual(silhouettes.get('SIDE_STEP').hip[1],silhouettes.get('SWERVE').hip[1],'sidestep se diferencia de swerve');
  assert.ok(Math.abs(silhouettes.get('DUMMY_PASS').grip[1])>Math.abs(silhouettes.get('PACE').grip[1]),'dummy extiende pelota lateralmente');
});

