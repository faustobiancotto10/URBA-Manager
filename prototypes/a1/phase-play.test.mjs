import assert from 'node:assert/strict';
import test from 'node:test';
import {captain} from './match/penalty.mjs';
import {cycle,strideAt} from './match/stride.mjs';
import {officiate} from './playable/match-motion.mjs';
import {poseAt,buildAthlete} from './playable/athlete.mjs';
import {simulateMatch} from './match/engine.mjs';
import {scenario} from './diagnostics/phase-audit.mjs';
import {audit} from './diagnostics/xv10.mjs';

test('V10 · referee holds the awarded side through a change of frame in either half',()=>{
  for(const period of [1,2])for(const teamId of ['home','away']){
    const teams=[{teamId:'home'},{teamId:'away'}];
    const frames=['INFRINGEMENT','PENALTY_DECISION','KICK'].map((type,i)=>({
      teamId:null,events:[{type,teamId:i===1?teamId:teamId==='home'?'away':'home'}]
    }));
    const clip={period,samples:[1,2].map(i=>[i,30,35,0,null,null,i*200])};
    officiate([clip],frames,teams);
    for(const ref of clip.officials){
      assert.equal(ref.signal,'PENALTY');
      assert.equal(ref.sign,(period===1)===(teamId==='home')?-1:1);
    }
  }
});

test('V10 · chase a try when three is insufficient, preserve lineout choice only at lineout',()=>{
  const kicker={skill:{kicking:16,goalKicking:17},speed:7,load:0};
  const context={sign:1,kicker,score:-2,left:87,tactic:{pace:.5,kickBias:.4,carryBias:.2},
    attack:[],defence:[],history:{throws:3,lines:3,drive:1,tick:100},point:{x:75,y:35}};
  assert.equal(captain(context),'GOAL');
  assert.equal(captain({...context,score:-12}),'TOUCH');
  assert.equal(captain({...context,left:1800,point:{x:57,y:3}}),'TOUCH');
  const short={...context,point:{x:91,y:6},score:-5};
  assert.equal(captain(short),'TOUCH');
  assert.equal(captain({...short,lineout:true}),'LINEOUT');
});

test('V10 · opposite plants, knee before extension, braking before lateral drive',()=>{
  const pose=(action,time)=>poseAt({action,speed:5,stride:1,heading:0,model:buildAthlete('wing',14),
    age:time,skillAge:time/cycle[action],carrier:true});
  assert.ok(strideAt('SIDE_STEP',.18).pace<.45);
  assert.ok(strideAt('SIDE_STEP',.4).lateral>1);
  assert.ok(strideAt('DOUBLE_STEP',.24).lateral<0);
  assert.ok(strideAt('DOUBLE_STEP',.83).lateral>1);
  assert.ok(pose('GOOSE_STEP',.33).boot[0]>pose('GOOSE_STEP',.14).boot[0]+6);
  assert.ok(pose('GOOSE_STEP',.22).hip[1]<pose('GOOSE_STEP',.5).hip[1]-6);
  assert.notDeepEqual(pose('SIDE_STEP',.18).head,pose('SWERVE',.18).head);
});

test('V10 · complete recorded match preserves support, successful and failed duels and kicks',async()=>{
  const m=scenario(1,'wide',10),r=await simulateMatch(m,{capture:true,continuous:true});
  const c={};audit(m,r,c);
  assert.equal(r.logHash,(await simulateMatch(m)).logHash);
  assert.ok(c.bothShoulders>c.toForward/2);
  assert.ok(c.GOOSE_STEP_TACKLE&&c.SIDE_STEP_EVASION&&c.SIDE_STEP_TACKLE);
  assert.ok(c.caughtBEHIND&&c.caughtTIP&&c.caughtPOP&&c.caughtANGLE);
  assert.equal(c.tries,c.CONVERSION_ATTEMPT);
  for(const s of r.segments)for(let i=1;i<s.samples.length;i++){
    const row=s.samples[i],prev=s.samples[i-1];
    for(let j=7;j<97;j+=3){
      if((row[j+2]|prev[j+2])&8192)continue;
      assert.ok(Math.hypot(row[j]-prev[j],row[j+1]-prev[j+1])<=1.9);
    }
  }
});

test('V10 · two plants need time, even in an expert XV the outcome stays contested',async()=>{
  const m=scenario(2,'wide',10);
  for(const s of m.input.snapshots)Object.assign(s.attributes,{passing:18,carry:18});
  const r=await simulateMatch(m);
  assert.equal(r.status,'COMPLETED');
  const results=new Set();
  for(const e of r.events.filter(e=>e.payload.move==='DOUBLE_STEP')){
    assert.equal(e.payload.stars,5);
    const next=r.events.slice(e.sequence).find(a=>['EVASION','TACKLE','PASS','SCORE'].includes(a.type));
    if(next?.type==='EVASION')assert.ok(next.clockMs-e.clockMs>=600);
    results.add(next?.type);
  }
  assert.ok(results.has('TACKLE')&&results.has('EVASION'));
});

test('V10 · lineout obstruction permits a new throw with the awarded team feeding',async()=>{
  const m=scenario(2,'wide',10);
  m.input.penaltyPlan.choice='LINEOUT';
  for(const s of m.input.snapshots)s.attributes.ruck=s.teamId===m.pins.homeTeamId?17:7;
  const r=await simulateMatch(m);
  assert.equal(r.status,'COMPLETED');
  const repeat=r.events.findIndex(e=>e.payload.choice==='LINEOUT');
  assert.ok(repeat>0);
  assert.equal(r.events[repeat-1].payload.reason,'LINEOUT_CONTACT');
  assert.equal(r.events[repeat+1].type,'LINEOUT');
  assert.equal(r.events[repeat+1].payload.feedTeamId,r.events[repeat].teamId);
});
