import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition,matchInput,TOP14_RATED} from './competition/catalog.mjs';
import {TACTICS} from './career/career.mjs';
import {simulateMatch} from './match/engine.mjs';
import {UNIT_MODEL,COLLECTIVE_MODEL,direction,progress,passIsLegal} from './match/spatial-laws.mjs';
import {grounding,bindWorkers,contactDrive,formationTarget,readPhase,touchMark,wrapDistance} from './match/unit.mjs';
import {planPhase,shapeAttack,shapeDefence} from './match/collective.mjs';
import {trackedMotion,motionAt} from './playable/match-motion.mjs';
import {buildAthlete,poseAt} from './playable/athlete.mjs';

test('new phase replaces bound runners, trails a pass and reserves a sweeper',()=>{
  const team=x=>Array.from({length:15},(_,i)=>({x,y:3+i*4.5,slot:i+1,vx:0,vy:0,checked:0,
    down:0,speed:7,load:0,skill:{defense:12},profile:{decisions:13}}));
  for(const tactic of [TACTICS.wide,TACTICS.carries]){
    const a=team(46),d=team(54),mark={x:50,y:28};
    const plan=planPhase(a,d,mark,1,tactic,10);
    readPhase(plan,{mark:{x:49},stalled:1},'RUCK',tactic,a,d,10);
    const pod=[...plan.roles].find(([,role])=>role.job==='tip'&&!role.delay);
    bindWorkers(plan,[pod[0]],10);
    assert.notEqual(plan.roles.get(pod[0]),pod[1]);
    assert.equal(plan.stalled,2);
    const targets=new Map(),send=(p,q)=>targets.set(p,q);
    shapeAttack(plan,null,mark,10,tactic,send);
    assert.ok(new Set([...targets.values()].map(q=>q.x)).size>=5);
    shapeDefence(plan,d,a,mark,null,10,tactic,true,send);
    assert.equal(plan.defence.get(d[8]).job,'sweeper');
    assert.equal(plan.defence.get(d[14]).job,'safety');
    plan.released=11;plan.passers.add(a[8]);
    shapeAttack(plan,a[9],mark,12,tactic,send);
    assert.equal(plan.routes.get(a[8]).task,'TRAIL');
    assert.equal(plan.routes.get(pod[0]).task,'FOLD');
  }
});

test('contact, touch and formation geometry are mirrored across halves',()=>{
  for(const sign of [1,-1]){
    const from={x:sign===1?18:82,y:6},exit={x:50,y:0};
    assert.deepEqual(touchMark(from,exit,sign,false,false,false),{x:from.x,noGain:true});
    for(const args of [[true,false,false],[false,true,false],[false,false,true]]){
      assert.deepEqual(touchMark(from,exit,sign,...args),{x:50,noGain:false});
    }
    const p={x:50+sign,y:5,vx:sign*7,vy:0,skill:{carry:12}};
    const q={x:50-sign,y:5,vx:-sign*7,vy:0,skill:{defense:12}};
    assert.ok(wrapDistance(p,q)<.01);
    assert.ok(contactDrive(p,q,sign,true).metres<0&&contactDrive(p,q,sign,false).metres>0);
    for(const kind of ['LINEOUT','SCRUM']){
      const points=Array.from({length:8},(_,i)=>formationTarget(kind,{slot:i+1},{x:50,y:kind==='SCRUM'?35:1},sign));
      assert.equal(new Set(points.map(p=>p.x+','+p.y)).size,8);
    }
  }
});

test('goose step drives the lead knee at any entry cadence, contact has a lower grip',()=>{
  for(const heading of [0,Math.PI])for(let stride=0;stride<6.3;stride+=.5){
    const pose=action=>poseAt({heading,stride,speed:6,action,age:.33,carrier:true,model:buildAthlete('p',11)});
    const step=pose('GOOSE_STEP');
    assert.ok(step.boot[0]*Math.cos(heading)>6&&step.boot[1]<-9);
    assert.ok(pose('WRAP').grip[1]>pose('RUN').grip[1]);
  }
});

const ed=makeEdition({mode:TOP14_RATED,universeId:'tactical-samples'});
function fixture(i,tactic,model=UNIT_MODEL){
  const f=ed.fixtures[i*2],m=matchInput(ed,f.fixtureId,(704+i).toString(16).padStart(32,'0'));
  m.input.phaseModel=m.pins.phaseModel=model;
  m.input.penaltyPlan={teamId:f.homeTeamId,choice:'AUTO'};
  Object.assign(m.tactics[f.homeTeamId],TACTICS[tactic]);
  return m;
}
test('v3 still reproduces its saved log',async()=>{
  const r=await simulateMatch(fixture(0,'territory',COLLECTIVE_MODEL));
  assert.equal(r.logHash,'bd3ddf152dbe6324dca2cfbb62830c13ac30a8b6c346da52ee9e7e05a13912e4');
});

test('six matched scenarios track complete phases, distribution and restarts',async()=>{
  const checks=[];
  for(const tactic of ['territory','wide']){
    const total={tactic,tackles:0,tries:0,conversions:0,points:0,liveMs:0,homePass:0,homeKick:0,
      linked:0,gain:0,lost:0,stalled:0,mixed:0,received:0,running:0,maul:0,drive:0,passes:0,scrums:0,lines:0};
    const origins={},patterns=new Set();
    for(let i=0;i<3;i++){
      const m=fixture(i,tactic),home=m.pins.homeTeamId;
      const r=await simulateMatch(m,{capture:true,continuous:true});
      assert.equal(r.status,'COMPLETED',r.diagnostics.join());
      if(i===0)assert.equal((await simulateMatch(m)).logHash,r.logHash);
      total.points+=Object.values(r.score).reduce((a,b)=>a+b);
      const slots=new Map(m.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
      const skill=new Map(m.input.snapshots.map(p=>[p.playerId,p.attributes.passing]));
      const rows=[[],[]];
      for(const segment of r.segments){
        const half=rows[segment.period-1];
        for(const row of segment.samples.slice(half.length?1:0)){
          const prev=half.at(-1);
          if(prev)for(let j=7;j<97;j+=3){
            if(Math.hypot(row[j]-prev[j],row[j+1]-prev[j+1])>1.9)assert.fail('discontinuous player');
          }
          half.push(row);
        }
        if(i===0){
          const motion=trackedMotion(segment);
          for(const rate of [1,4,8])assert.equal(motionAt(motion,motion.duration*rate).index,segment.samples.at(-1)[0]);
        }
      }
      let last,ruck,source='RESTART';
      for(const e of r.events){
        const {type,teamId:t,payload:p,period}=e,sign=direction(t,home,period);
        if(type==='SUBSTITUTION')slots.set(p.inPlayerId,p.position);
        if(last?.period===period&&e.possessionBefore)total.liveMs+=e.clockMs-last.clockMs;
        if(e.possessionAfter!==e.possessionBefore||['HIGH_BALL','KICK','BOX_KICK','RESTART','STOPPAGE'].includes(type))ruck=null;
        if(['SCRUM','LINEOUT','TURNOVER','HIGH_BALL','RESTART'].includes(type))source=type;
        if(type==='RUCK'&&p.outcome==='RETAINED'){
          origins[source]=(origins[source]??0)+1;
          const x=progress(e.fieldAfter.x/100,sign);
          if(ruck!=null){
            total.linked++;total.gain+=x-ruck;
            if(x-ruck< -4)total.lost++;
            if(x-ruck<1)total.stalled++;
          }
          ruck=x;
        }
        if(type==='PASS'||type==='OFFLOAD'){
          assert.ok(passIsLegal(p.from,p.to,sign,skill.get(p.actorId)));
          if((slots.get(p.actorId)<=8)!==(slots.get(p.targetId)<=8))total.mixed++;
          if(t===home)total.homePass++;
          total.passes++;patterns.add(p.pattern);
        }
        const row=rows[period-1][p.tick];
        if(type==='RECEPTION'&&last?.type==='PASS'){
          const j=7+3*((t===home?0:15)+slots.get(p.receiverId)-1);
          assert.ok(row[j+2]&4);
          total.received++;
          if(sign*(row[j]-rows[period-1][p.tick-1][j])>.24)total.running++;
        }
        if(type==='MAUL'){
          assert.ok(row.filter((v,n)=>n>=9&&n<97&&n%3===0&&(v&64)).length>=3);
          total.maul++;
        }
        if(type==='TACKLE'){
          total.tackles++;
          if(p.outcome!=='HELD'){
            const j=9+3*((t===home?15:0)+slots.get(p.carrierId)-1);
            assert.ok(row[j]&128);total.drive++;
          }
        }
        if(type==='SCRUM')total.scrums++;
        if(type==='LINEOUT')total.lines++;
        if(t===home&&p.intent&&['KICK','BOX_KICK'].includes(type)&&progress(p.from.x,sign)>22)total.homeKick++;
        if(type==='SCORE'&&p.kind==='TRY')total.tries++;
        if(type==='CONVERSION_ATTEMPT')total.conversions++;
        last=e;
      }
      assert.equal(last.type,'MATCH_END');
      assert.ok(rows.every(half=>half.at(-1)[6]===2400000));
    }
    for(const key of ['LINEOUT','SCRUM','TURNOVER','HIGH_BALL'])assert.ok(origins[key]);
    for(const key of ['POD','PULLBACK','INSIDE','OUTSIDE','WIDE'])assert.ok(patterns.has(key));
    assert.ok(total.drive&&total.mixed&&total.running>total.received*.65);
    assert.equal(total.tries,total.conversions);
    total.gain=+total.gain.toFixed(2);
    console.log('UNIT',JSON.stringify({total,origins}));checks.push(total);
  }
  assert.ok(checks[0].maul+checks[1].maul>0);
  assert.ok(checks[0].homeKick>checks[1].homeKick&&checks[1].homePass>checks[0].homePass);
});

test('the final reach can be short, grounded or held up by cover',()=>{
  for(const sign of [1,-1]){
    const p={x:sign===1?99.6:.4,y:13,profile:{balance:12},skill:{carry:11},load:0};
    const q={x:sign===1?100:0,y:13,skill:{defense:13,ruck:10}};
    const drive={metres:.8};
    assert.equal(grounding(p,q,false,sign,drive),'GROUND');
    assert.equal(grounding(p,q,true,sign,drive),'HELD_UP');
    assert.equal(grounding({...p,x:p.x-sign},q,false,sign,drive),'SHORT');
  }
});
