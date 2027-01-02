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

import {passReleaseLegal,classifyPass,classifyKick,createBall3D,stepBall3D,checkPostCollision,checkPlayerCollision} from './match/ball-physics.mjs';

test('V11 · pase forward según criterio World Rugby (manos atrás vs inercia de carrera)',()=>{
  assert.equal(passReleaseLegal({x:50,y:35},{x:50.4,y:40},1,13,0,.45,true),false);
  assert.equal(passReleaseLegal({x:50,y:35},{x:50.65,y:41},1,13,8,.45,true),true);
  assert.equal(passReleaseLegal({x:50,y:35},{x:52.2,y:41},1,13,8,.45,true),false);
  assert.equal(passReleaseLegal({x:50,y:35},{x:49.35,y:41},-1,13,-8,.45,true),true);
  assert.equal(passReleaseLegal({x:50,y:35},{x:47.8,y:41},-1,13,-8,.45,true),false);
});

test('V11 · física 3D de pelota ovalada, rebotes, fricción, colisiones con postes/jugadores y rotaciones',()=>{
  const a=createBall3D({x:40,y:35,z:2.5,vx:8,vy:1,vz:-4,spinType:'TUMBLE',seed:17});
  const b=createBall3D({x:40,y:35,z:2.5,vx:8,vy:1,vz:-4,spinType:'TUMBLE',seed:17});
  const c=createBall3D({x:40,y:35,z:2.5,vx:8,vy:1,vz:-4,spinType:'TUMBLE',seed:91});
  let bounced=false;
  for(let i=0;i<40;i++){
    const r=stepBall3D(a,.1);stepBall3D(b,.1);stepBall3D(c,.1);
    if(r.bounced)bounced=true;
  }
  assert.ok(bounced,'la pelota debe rebotar al tocar el césped');
  assert.deepEqual({x:a.x,y:a.y,z:a.z},{x:b.x,y:b.y,z:b.z},'rebotes ovalados deben ser deterministas');
  assert.notEqual(a.vy,c.vy,'la geometría ovalada debe variar el pique según semilla/orientación');
  assert.ok(Math.hypot(a.vx,a.vy)<2,'fricción de rodamiento debe disipar energía');
  const postHit=checkPostCollision({x:96,y:32.2,z:4},{x:103,y:32.2,z:4});
  assert.equal(postHit?.hit,'POST');
  const barHit=checkPostCollision({x:96,y:35,z:3},{x:103,y:35,z:3});
  assert.equal(barHit?.hit,'BAR');
  const hit=checkPlayerCollision({x:45,y:35,z:1.5},{x:55,y:35,z:1.5},[{id:'p1',x:50,y:35.2,down:0,absent:false}]);
  assert.equal(hit?.zone,'HAND');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:49,y:38},shape:'TIP',offload:false}).delivery,'HANDS');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:49,y:40},shape:'POD',offload:false}).delivery,'SHORT');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:48,y:44},shape:'WIDE',offload:false}).spinType,'SPIRAL');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:47,y:49},shape:'WIDE',offload:false}).delivery,'LONG');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:49,y:39},shape:'OFFLOAD',offload:true,release:'GROUND'}).delivery,'GROUND');
  assert.equal(classifyPass({from:{x:50,y:35},to:{x:49,y:39},shape:'OFFLOAD',offload:true,errant:true}).spinType,'WOBBLE');
  assert.equal(classifyKick({kind:'TERRITORY',intent:'GRUBBER',from:{x:80,y:35},land:{x:94,y:38}}).kickStyle,'GRUBBER');
  assert.equal(classifyKick({kind:'TERRITORY',intent:'CHIP',from:{x:60,y:35},land:{x:72,y:37}}).kickStyle,'CHIP');
  assert.equal(classifyKick({kind:'TERRITORY',intent:'EXIT',from:{x:20,y:35},land:{x:55,y:68}}).kickStyle,'SPIRAL');
  const m=buildAthlete('offload-1',12);
  const oneH=poseAt({heading:0,speed:3,stride:1,action:'OFFLOAD',age:.2,carrier:false,model:m,lower:.85,sidePass:1,offloadHands:1});
  const twoH=poseAt({heading:0,speed:3,stride:1,action:'OFFLOAD',age:.2,carrier:false,model:m,lower:.85,sidePass:1,offloadHands:2});
  assert.ok(oneH.hip[1]>-8,'offload en caída conserva cuerpo bajo sin enderezar');
  assert.notEqual(oneH.limbs[0].hand[1],twoH.limbs[0].hand[1],'offload a 1 mano libera el brazo opuesto');
});

test('V11 · pateadores con variación individual, lineouts completos y scrums sin esperas muertas',async()=>{
  const a=approach({x:65,y:25},1,1,'kicker-a'),b=approach({x:65,y:25},1,1,'kicker-b');
  assert.notEqual(a.back.x,b.back.x,'pateadores distintos presentan variación discreta de rutina');
  for(const sign of [1,-1])for(const foot of [1,-1]){
    const r=approach({x:50,y:35},sign,foot,'kicker-a');
    assert.ok((r.back.y-35)*sign*foot<0&&(r.through.y-35)*sign*foot>0,'lateralidad preservada en ambos sentidos');
  }
  const m=scenario(0,'wide',11);
  const res=await simulateMatch(m);
  assert.equal(res.status,'COMPLETED');
  let scrums=0,maxSetup=0;
  for(let i=1;i<res.events.length;i++){
    const e=res.events[i],prev=res.events[i-1];
    if(e.type==='SCRUM'&&prev.period===e.period){
      scrums++;
      maxSetup=Math.max(maxSetup,(e.clockMs-prev.clockMs)/1000);
    }
  }
  assert.ok(scrums>0&&maxSetup<=38,`scrums=${scrums}, maxSetup=${maxSetup}s`);
});

import {referee,policyFor} from './match/discipline.mjs';

test('V11 · tarjeta roja de 20 minutos parametrizable y diferenciada de roja definitiva',()=>{
  const perm=referee(policyFor('PERMANENT'));
  const rPerm=perm({team:'A',id:'p1',reason:'HIGH_TACKLE',time:300000,danger:2});
  assert.equal(rPerm.card,'RED');
  assert.equal(rPerm.until,null);
  assert.equal(rPerm.redKind,undefined);

  const mod=referee(policyFor('RED_20_MIN'));
  const r20=mod({team:'A',id:'p2',reason:'HIGH_TACKLE',time:300000,danger:2});
  assert.equal(r20.card,'RED');
  assert.equal(r20.redKind,'RED_20_MIN');
  assert.equal(r20.banned,true);
  assert.equal(r20.until,1500000);

  const rDelib=mod({team:'A',id:'p3',reason:'HIGH_TACKLE',time:400000,danger:3});
  assert.equal(rDelib.card,'RED');
  assert.equal(rDelib.redKind,'PERMANENT');
  assert.equal(rDelib.banned,true);
  assert.equal(rDelib.until,null);

  const y1=mod({team:'B',id:'p4',reason:'HIGH_TACKLE',time:500000,danger:1});
  assert.equal(y1.card,'YELLOW');
  const y2=mod({team:'B',id:'p4',reason:'HIGH_TACKLE',time:1200000,danger:1});
  assert.equal(y2.card,'RED');
  assert.equal(y2.second,true);
  assert.equal(y2.redKind,'RED_20_MIN');
  assert.equal(y2.until,2400000);
});

test('V11 · cambio en vivo conserva historia previa exacta y modifica el partido desde la próxima interrupción',async()=>{
  const base=scenario(0,'wide',11);
  const firstPlan=base.input.teams[0].plannedSubstitutions[0];
  const mA=structuredClone(base);
  mA.input.teams[0].plannedSubstitutions=[];
  const mB=structuredClone(base);
  mB.input.teams[0].plannedSubstitutions=[{period:2,notBeforeClockMs:480000,outPlayerId:firstPlan.outPlayerId,inPlayerId:firstPlan.inPlayerId}];
  const [resA,resB]=await Promise.all([simulateMatch(mA),simulateMatch(mB)]);
  assert.equal(resA.status,'COMPLETED');
  assert.equal(resB.status,'COMPLETED');
  const before48=e=>e.period===1||(e.period===2&&e.clockMs<480000);
  const preA=resA.events.filter(before48).map(e=>`${e.period}:${e.clockMs}:${e.type}`);
  const preB=resB.events.filter(before48).map(e=>`${e.period}:${e.clockMs}:${e.type}`);
  assert.deepEqual(preA,preB,'el tramo anterior al minuto del cambio debe permanecer idéntico');
  const subEvent=resB.events.find(e=>e.type==='SUBSTITUTION'&&e.actorIds[1]===firstPlan.inPlayerId);
  assert.ok(subEvent,'el cambio en vivo debe ejecutarse en una interrupción válida');
  assert.ok(subEvent.period===2&&subEvent.clockMs>=480000);
  assert.notEqual(resA.logHash,resB.logHash,'el partido debe reflejar el cambio tras ejecutarse');
});


