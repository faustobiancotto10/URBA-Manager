import test from 'node:test';
import assert from 'node:assert/strict';
import {makeEdition,matchInput,TOP14_RATED} from './competition/catalog.mjs';
import {TACTICS} from './career/career.mjs';
import {simulateMatch} from './match/engine.mjs';
import {COLLECTIVE_MODEL,TACTICAL_SPATIAL_MODEL,direction,progress,passIsLegal} from './match/spatial-laws.mjs';
import {planPhase,shapeAttack,shapeDefence} from './match/collective.mjs';
import {buildAthlete,poseAt} from './playable/athlete.mjs';

test('phase responsibilities, three depths, guarded breakdown and a single first defender',()=>{
  const xv=x=>Array.from({length:15},(_,i)=>({slot:i+1,x,y:3+i*4.5,vx:0,vy:0,down:0,checked:0,
    load:0,speed:7,skill:{defense:12},profile:{decisions:12}}));
  for(const [style,shape] of [['wide','2-4-2'],['territory','1-3-3-1']]){
    const a=xv(46),d=xv(54),mark={x:50,y:28},t=TACTICS[style];
    const plan=planPhase(a,d,mark,1,t,10);
    assert.equal(plan.shape,shape);
    assert.equal(plan.roles.size,15);
    const targets=new Map(),send=(p,q)=>targets.set(p,q);
    shapeAttack(plan,null,mark,10,t,send);
    assert.equal(targets.size,15);
    assert.ok(new Set([...targets.values()].map(v=>v.x)).size>=5);
    const jobs=[...plan.roles.values()].map(r=>r.job);
    assert.equal(jobs.filter(job=>job==='edge').length,style==='wide'?4:2);
    assert.ok(jobs.includes('pivot')&&jobs.includes('sweep'));
    shapeDefence(plan,d,a,mark,null,10,t,true,send);
    assert.equal([...plan.defence.values()].filter(r=>r.job==='post').length,2);
    plan.released=11;
    shapeDefence(plan,d,a,mark,a[8],11,t,false,send);
    assert.ok(plan.press&&plan.cover&&plan.press!==plan.cover);
    const first=plan.press;
    shapeDefence(plan,d,a,{...mark,y:28.1},a[8],12,t,false,send);
    assert.equal(plan.press,first);
    assert.equal(plan.defence.get(d[14]).job,'safety');
  }
});

test('ball follows both hands and grounding, goose step alters knee and boot',()=>{
  const pose=(action,age)=>poseAt({heading:0,stride:.2,speed:5,model:buildAthlete('fixture',12),carrier:true,action,age});
  const run=pose('RUN',0),tryPose=pose('TRY',.42),step=pose('GOOSE_STEP',.33);
  assert.ok(run.grip[1]<run.hip[1]&&tryPose.grip[1]>-4);
  for(const p of [run,tryPose,step,pose('PASS',.1),pose('CATCH',.1)]){
    for(const l of p.limbs)assert.ok(Math.hypot(l.hand[0]-p.grip[0],l.hand[1]-p.grip[1])<3);
  }
  assert.ok(step.boot[1]<run.boot[1]-6&&step.boot[0]>run.boot[0]+4);
});

function measure(match,result,totals){
  const {homeTeamId:home}=match.pins;
  const slot=new Map(match.input.teams.flatMap(t=>t.starters.map(p=>[p.playerId,p.position])));
  const skill=new Map(match.input.snapshots.map(p=>[p.playerId,p.attributes.passing]));
  const rows=[[],[]];
  for(const s of result.segments)for(const row of s.samples){
    const half=rows[s.period-1],prior=half.at(-1);
    if(prior&&row[6]===prior[6]&&row[6]<2400000)continue;
    if(prior)for(let j=7;j<97;j+=3){
      if(Math.hypot(row[j]-prior[j],row[j+1]-prior[j+1])>1.9)assert.fail('player jumped between ticks');
    }
    half.push(row);
  }
  let ruck=null,prior=null,chain=0;
  totals.points+=Object.values(result.score).reduce((a,b)=>a+b);
  for(const e of result.events){
    const {teamId:t,type,payload:p,period}=e;
    const sign=direction(t,home,period);
    if(type==='SUBSTITUTION')slot.set(p.inPlayerId,p.position);
    if(e.possessionAfter!==e.possessionBefore||['KICK','BOX_KICK','HIGH_BALL','STOPPAGE','RESTART'].includes(type)){
      ruck=null;chain=0;
    }
    if(type==='TACKLE')totals.tackles++;
    if(type==='SKILL')totals.skills++;
    if(type==='CONVERSION_ATTEMPT')totals.conversions++;
    if(type==='SCORE'&&p.kind==='TRY')totals.tries++;
    if(type==='RUCK'&&p.outcome==='RETAINED'){
      const x=progress(e.fieldAfter.x/100,sign);
      if(ruck!==null){
        totals.linked++;totals.gain+=x-ruck;
        if(x-ruck< -4)totals.lost++;
      }
      ruck=x;chain=0;
    }
    if(t===home&&p.intent&&['KICK','BOX_KICK'].includes(type)){
      if(progress(p.from.x,sign)<=22)totals.exits++;
      else totals.kicks++;
    }
    if(type==='PASS'||type==='OFFLOAD'){
      assert.ok(passIsLegal(p.from,p.to,sign,skill.get(p.actorId)));
      if(t===home)totals.passes++;
      if((slot.get(p.actorId)<=8)!==(slot.get(p.targetId)<=8))totals.mixed++;
      if(type==='PASS'){
        if(++chain===3)totals.chains++;
        totals[p.to.y>p.from.y?'left':'right']++;
      }
    }
    if(type==='RECEPTION'&&prior?.type==='PASS'){
      const a=rows[period-1][p.tick],b=rows[period-1][p.tick-1];
      const j=7+3*((t===home?0:15)+slot.get(p.receiverId)-1);
      assert.equal(a[6],e.clockMs);
      assert.ok(a[j+2]&4);
      totals.received++;
      if(sign*(a[j]-b[j])>.24)totals.running++;
    }
    prior=e;
  }
}
test('paired XV games measure receivers in stride and net gain within unbroken possession',async()=>{
  const edition=makeEdition({mode:TOP14_RATED,universeId:'tactical-samples'});
  const stats=[];
  for(const model of [TACTICAL_SPATIAL_MODEL,COLLECTIVE_MODEL]){
    for(const tactic of ['territory','wide']){
      const totals={model,tactic,points:0,tackles:0,skills:0,tries:0,conversions:0,passes:0,mixed:0,
        kicks:0,exits:0,chains:0,left:0,right:0,gain:0,linked:0,lost:0,received:0,running:0};
      for(let i=0;i<3;i++){
        const f=edition.fixtures[i*2],m=matchInput(edition,f.fixtureId,(704+i).toString(16).padStart(32,'0'));
        m.input.phaseModel=m.pins.phaseModel=model;
        m.input.penaltyPlan={teamId:f.homeTeamId,choice:'AUTO'};
        Object.assign(m.tactics[f.homeTeamId],TACTICS[tactic]);
        const r=await simulateMatch(m,{capture:true,continuous:true});
        assert.equal(r.status,'COMPLETED',r.diagnostics.join(','));
        measure(m,r,totals);
        if(model===COLLECTIVE_MODEL&&i===0){
          const replay=await simulateMatch(m);
          assert.equal(replay.logHash,r.logHash);
          assert.deepEqual(replay.score,r.score);
        }
      }
      totals.gain=Number(totals.gain.toFixed(2));
      stats.push(totals);
      console.log('XV',JSON.stringify(totals));
    }
  }
  const [oldT,oldW,t,w]=stats;
  for(const [before,after] of [[oldT,t],[oldW,w]]){
    assert.ok(after.running/after.received>before.running/before.received);
    assert.ok(after.lost/after.linked<before.lost/before.linked);
    assert.ok(after.mixed&&after.chains&&after.left&&after.right&&after.exits&&after.skills);
    assert.equal(after.conversions,after.tries);
  }
  assert.ok(t.kicks>w.kicks&&w.passes>t.passes);
});
