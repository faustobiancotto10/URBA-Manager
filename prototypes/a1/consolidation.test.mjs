import {test} from 'node:test';
import assert from 'node:assert/strict';
import {corridor,compareOutlet,considerDrop,zone} from './match/reading.mjs';
const player=(x,y,vx=6)=>({x,y,vx,vy:0,speed:8,load:.1,acceleration:5,down:0,checked:0,skill:{kicking:15,goalKicking:15},profile:{decisions:14,flair:12}});
test('V13 · camino libre, relevo, cobertura, presión e intercepción en ambos sentidos',()=>{
  for(const sign of [1,-1]){
    const at=(x,y,v=6)=>player(sign===1?x:100-x,y,sign*v);
    const p=at(87,34),q=at(86,45),guard=at(92,34,-4),marked=at(87,45,-2);
    const evaluate=d=>compareOutlet(p,q,q,d,sign,10,corridor(p,d,sign,10),.63,true);
    assert.equal(corridor(p,[],sign,10).goal,true);
    assert.equal(evaluate([]).viable,false);
    assert.equal(evaluate([guard]).viable,true);
    assert.equal(evaluate([guard,marked]).viable,false);
    assert.equal(evaluate([guard,at(87,39,0)]).blocked,true);
    assert.equal(corridor(p,[{...guard,offside:true}],sign,10).goal,true);
  }
});
test('V13 · drop a distancia viable, presión, free kick, tanteador y sector',()=>{
  const p=player(74,35),c={range:26,gap:7,left:50,margin:-2,crosswind:2,phase:2};
  assert.ok(considerDrop(p,c));
  for(const x of [{restricted:true},{gap:2},{margin:-5},{range:50},{blocked:true}])assert.ok(!considerDrop(p,{...c,...x}));
  assert.deepEqual([12,33,50,60,86,96].map(zone),['EXIT','BUILD','HALFWAY','PRESS','FINISH','LINE']);
});
import {referee,seniorXV,tackleRisk} from './match/discipline.mjs';
test('V13 · advertir por reiteración del equipo, aislar antecedentes y expulsar por segunda amarilla',()=>{
  const rule=referee(seniorXV);
  const foul=(id,time,reason='OFF_FEET',danger=0)=>rule({id,time,team:'a',reason,danger,redZone:true});
  assert.equal(foul('a',0).warning,false);
  assert.equal(foul('b',30000).warning,false);
  assert.ok(foul('c',60000).warning);
  assert.equal(foul('a',61000,'SIDE_ENTRY').card,null);
  assert.equal(foul('d',62000).cause,'AFTER_WARNING');
  assert.equal(foul('d',63000,'HIGH_TACKLE',1).second,true);
  assert.equal(foul('f',64000,'HIGH_TACKLE',2).card,'RED');
  assert.equal(foul('a',850000).card,null);
});
test('V13 · velocidad de cruce por sí sola no demuestra contacto frontal directo',()=>{
  const danger=(square,cut)=>tackleRisk({vx:8,vy:5,y:1},{vx:-6,vy:0,y:0,load:.2,profile:{decisions:8},skill:{defense:8}},1,cut,()=>0,true,{square}).danger;
  assert.deepEqual([danger(true,false),danger(false,false),danger(true,true)],[2,1,1]);
});
import {scenario} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
test('V13 · partido entero con sorteo, capitán sustituido, pelota de reposición y tiempo cumplido',async()=>{
  const m=scenario(0,'wide',13);
  m.seed=(704).toString(16).padStart(32,'0');
  const team=m.input.teams.find(t=>t.plannedSubstitutions.length);
  const captain=team.plannedSubstitutions[0].outPlayerId;
  const vice=team.starters.find(s=>!team.plannedSubstitutions.some(sub=>sub.outPlayerId===s.playerId)).playerId;
  m.input.leaders={teamId:team.teamId,captain,vice};
  const idx=Number(team.teamId!==m.pins.homeTeamId);
  const r=await simulateMatch(m,{capture:true,continuous:true});
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  const starts=r.events.filter(e=>e.type==='RESTART'&&e.payload.kind==='KICKOFF');
  assert.equal(starts.length,2);
  assert.equal(starts[0].payload.toss.first,starts[0].teamId);
  assert.notEqual(starts[0].teamId,starts[1].teamId);
  assert.equal(starts[0].payload.leaders[idx],captain);
  const change=r.events.find(e=>e.payload.outPlayerId===captain);
  assert.equal(change.payload.leaders[idx],vice);
  assert.ok(r.events.some(e=>e.type==='PERIOD_END'&&e.payload.tick>12000));
  assert.equal(r.events.at(-1).type,'MATCH_END');
  const kicks=r.events.filter(e=>e.type==='RESTART'&&e.payload.kind==='SCORE_RESTART');
  assert.ok(kicks.length);
  for(const period of [1,2]){
    const rows=r.segments.filter(c=>c.period===period).flatMap((c,i)=>c.samples.slice(i?1:0));
    for(const row of rows){
      assert.ok(row.every(v=>v===null||Number.isFinite(v)));
      for(const off of [9,54]){
        let count=0;
        for(let i=off;i<off+45;i+=3)if(row[i]<0)count++;
        assert.equal(count,1);
      }
    }
    for(const e of kicks.filter(k=>k.period===period)){
      const t=e.payload.tick;
      assert.ok(rows[t-4][3]>.9&&rows[t-2][3]<.9&&rows[t-1][3]===0);
      assert.ok(Math.abs(rows[t-1][1]-50)<.1);
    }
  }
});
import {trackedMotion,motionAt} from './playable/match-motion.mjs';
import {buildAthlete,poseAt} from './playable/athlete.mjs';
test('V13 · el cambio de pelota corta y el vuelo se interpola fuera del reloj nominal',()=>{
  const row=x=>[1,x,35,1,null,null,2400000,x,35,-2147483648];
  const motion=trackedMotion({startMs:2405000,samples:[row(102),row(50),row(46)],shirtNumbers:[10],sampleMs:200});
  assert.equal(motionAt(motion,.1).ball.x,102);
  assert.equal(motionAt(motion,.3).ball.x,48);
  assert.equal(motionAt(motion,.3).playMs,2405300);
  assert.ok(motionAt(motion,.3).dots[0].captain);
});
test('V13 · la indicación del capitán cambia el brazo sin mover apoyos ni interferir con la posesión',()=>{
  const args={model:buildAthlete('cap',10,2),heading:0,speed:0,stride:0,action:'RUN',age:.4,carrier:false};
  const gesture={kind:'CALL',amount:1};
  const a=poseAt(args),b=poseAt({...args,gesture});
  assert.notDeepEqual(a.limbs[1].hand,b.limbs[1].hand);
  assert.deepEqual(a.limbs.map(l=>l.toe),b.limbs.map(l=>l.toe));
  assert.deepEqual(poseAt({...args,carrier:true}),poseAt({...args,carrier:true,gesture}));
});
import {chargeDown,probableTry} from './match/reading.mjs';
test('V13 · barrida del bloqueo sólo para un defensor habilitado y al alcance',()=>{
  const d=Object.assign(player(51,20,-3),{skill:{defense:14}});
  const check=q=>chargeDown({x:50,y:20},{x:53,y:20,z:2.8},[q],1,5);
  assert.equal(check(d).d,d);
  for(const data of [{offside:true},{absent:true},{down:7},{y:23},{vx:1},{x:52.9}])assert.equal(check({...d,...data}),null);
});
test('V13 · sin el infractor la cobertura efectiva impide inferir try probable',()=>{
  const p=player(97,30),q=player(98,30,-2);
  assert.ok(probableTry(p,q,[q],1,5));
  assert.ok(!probableTry(p,q,[q,player(99.6,30,-.5)],1,5));
  assert.ok(!probableTry({...p,y:.45},q,[q],1,5));
});

import {seniorProjection,seniorPriorWeight} from './players/rugby-profile.mjs';
test('V13 · separar el antecedente del club de la mejora entrenada y de juveniles promovidos',()=>{
  const p={origin:'SYNTHETIC_ADULT',attributes:{carry:14,defense:14,ruck:14,passing:13,kicking:15,goalKicking:18}};
  const base=seniorProjection(p,2);
  assert.equal(base.attributes.carry,12+2*seniorPriorWeight);
  const trained=seniorProjection({...p,attributes:{...p.attributes,carry:15}},2);
  assert.equal(trained.attributes.carry-base.attributes.carry,1);
  assert.equal(p.attributes.carry,14);
  assert.equal(seniorProjection(p,0),p);
  const promoted={...p,origin:'ACADEMY_GRADUATE'};
  assert.equal(seniorProjection(promoted,-2),promoted);
  assert.equal(seniorProjection(p,-2).attributes.kicking,16-seniorPriorWeight);
});

import {officiate} from './playable/match-motion.mjs';
test('V13 · después del 80 se ven try penal, tarjeta y fin de señal sin duplicar el paso del juez',()=>{
  const frames=[{type:'ADVANTAGE',kind:'PENALTY',outcome:'PLAY',teamId:'a'},
    {type:'INFRINGEMENT',teamId:'b',ruling:{card:'YELLOW'}},
    {type:'SCORE',teamId:'a',kind:'PENALTY_TRY'}].map(e=>({events:[e]}));
  const row=i=>[i,80,35,0,null,null,2400000,...Array.from({length:30},()=>[5,25,8192]).flat()];
  const a={period:2,startMs:2400200,sampleMs:200,samples:[row(0),row(2),row(2)]};
  const b={period:2,startMs:2400600,sampleMs:200,samples:Array.from({length:20},()=>row(2))};
  officiate([a,b],frames,[{teamId:'a'},{teamId:'b'}]);
  assert.equal(a.officials[0].advantage,'PENALTY');
  assert.equal(a.officials[1].signal,'TRY');
  assert.equal(a.officials[1].advantage,null);
  assert.equal(a.assistants[1][0].signal,null);
  assert.equal(a.officials.at(-1),b.officials[0]);
  assert.equal(b.officials[4].signal,'YELLOW');
  assert.equal(b.officials.at(-1).signal,null);
});

import {strike,flightPoint} from './match/place-kick.mjs';
test('V13 · la preparación modifica el drop, conserva el tee y permite cortar la trayectoria en ambos sentidos',()=>{
  for(const sign of [1,-1]){
    const from={x:sign===1?75:25,y:35},p=player(from.x,35);
    const hurried={speed:6,pressure:1};
    const shoot=(kind,state)=>strike(from,sign,p,kind,()=>.76,false,null,state);
    const set=shoot('DROP',{speed:0,pressure:0}),rush=shoot('DROP',hurried);
    assert.ok(Math.abs(rush.land.y-35)>Math.abs(set.land.y-35));
    assert.notEqual(rush.velocity.z,set.velocity.z);
    assert.deepEqual(shoot('CONVERSION',hurried),shoot('CONVERSION'));
    assert.deepEqual(shoot('PENALTY',hurried),shoot('PENALTY'));
    const path=flightPoint(set,from,.2);
    const d=Object.assign(player(from.x+sign*2,35,-3*sign),{skill:{defense:14}});
    const hit=chargeDown(from,path,[d],sign,10);
    assert.ok(hit&&hit.d===d&&hit.z<path.z&&hit.z>.58);
    assert.ok(sign*(hit.x-from.x)>0&&sign*(path.x-hit.x)>0);
    assert.equal(chargeDown(from,path,[{...d,offside:true}],sign,10),null);
  }
});

test('V13 · toda ventaja termina una vez antes de otra falta, cambio de posesión o pelota muerta',async()=>{
  const m=scenario(0,'balanced',13);
  m.seed=(707).toString(16).padStart(32,'0');
  const r=await simulateMatch(m,{capture:false,continuous:true});
  assert.equal(r.status,'COMPLETED',r.diagnostics.join());
  let pending=null,calls=0;
  for(const e of r.events){
    const p=e.payload;
    if(e.type==='ADVANTAGE'){
      if(p.outcome==='PLAY'){
        assert.equal(pending,null);
        pending=e;
      }else{
        assert.equal(e.teamId,pending.teamId);
        assert.deepEqual(e.actorIds,pending.actorIds);
        assert.deepEqual(p.origin,pending.payload.origin);
        if(p.resolution==='SECOND_PENALTY'){
          assert.equal(r.events[r.events.indexOf(e)+1].type,'INFRINGEMENT');
          assert.equal(p.outcome,p.selected==='FIRST'?'RETURN':'OVER');
        }
        calls++;
        pending=null;
      }
    }
    if(pending)assert.equal(e.possessionAfter,pending.teamId,e.sequence+' · '+e.type);
  }
  assert.ok(calls>0);
  assert.equal(pending,null);
});

import {preferEarlierMark,secondPenalty} from './match/penalty.mjs';
test('V13 · un segundo penal cierra exactamente una ventaja en la marca de la nueva infracción',()=>{
  for(const sign of [1,-1]){
    const at=(x,y)=>({x:sign>0?x:100-x,y});
    const origin=at(72,35),mark=at(79,2);
    for(const [kind,margin,prevented,first] of [
      ['PENALTY',-2,false,true],['PENALTY',-10,false,false],
      ['PENALTY',-2,true,false],['SCRUM',-2,false,false]
    ]){
      const calls=[];
      const selected=secondPenalty({kind,origin},mark,sign,margin,60,prevented,(...args)=>calls.push(args));
      assert.equal(selected,first?origin:mark);
      assert.deepEqual(calls,[[mark,first?'RETURN':'OVER',
        {resolution:'SECOND_PENALTY',selected:first?'FIRST':'SECOND'}]]);
    }
  }
});
test('V13 · el capitán compara las dos marcas según ángulo, tanteador y tiempo',()=>{
  for(const sign of [1,-1]){
    const at=(x,y)=>({x:sign>0?x:100-x,y});
    assert.ok(preferEarlierMark(at(72,35),at(79,2),sign,-2,60));
    assert.ok(!preferEarlierMark(at(72,35),at(79,2),sign,-10,60));
    assert.ok(!preferEarlierMark(at(72,35),at(82,35),sign,-2,60));
  }
});

import {refereeMeeting,meetingPose} from './playable/match-motion.mjs';
test('V13 · sorteo, aviso y tarjeta incluyen a los protagonistas aun con dos eventos en el mismo tick',()=>{
  const teams=['a','b'].map(teamId=>({teamId,starters:[{position:8,playerId:teamId}],
    bench:[{playerId:teamId+'16'},{playerId:teamId+'17'}]}));
  const frames=[
    {toss:{winner:'a',choice:'END'},leaders:['a','b']},
    {teamId:'a',ruling:{warning:true},leaders:['a','b']},
    {teamId:'b',actorIds:['b16'],ruling:{card:'YELLOW'},leaders:['a','b17']},
    {type:'PENALTY_DECISION'}
  ].map((e,i)=>({tick:Math.min(i,2),events:[e]}));
  const scene=after=>refereeMeeting(frames,teams,after,3);
  assert.deepEqual(scene(-1).members.map(a=>a.id),['a','b']);
  assert.deepEqual(scene(0).members.map(a=>a.id),['a']);
  const card=scene(1);
  assert.deepEqual(card.members.map(a=>a.number),[17,16]);
  assert.equal(card.members[0].captain,true);
  assert.equal(meetingPose(card).actors[0].signal,null);
  assert.equal(meetingPose({...card,elapsed:2}).actors[0].signal,'YELLOW');
  assert.deepEqual(meetingPose(card),meetingPose(scene(1)));
  assert.equal(scene(2),null);
  assert.equal(card.elapsed,0);
});
