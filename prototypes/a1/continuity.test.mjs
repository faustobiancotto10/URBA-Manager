import test from 'node:test';
import assert from 'node:assert/strict';
import {scenario,measure} from './diagnostics/phase-audit.mjs';
import {simulateMatch} from './match/engine.mjs';
import {passIsLegal,direction} from './match/spatial-laws.mjs';
import {cornerRead,penaltyRead,readContest} from './match/continuity.mjs';
import {buildAthlete,poseAt} from './playable/athlete.mjs';
import {TACTICS} from './career/career.mjs';

test('confirmed V4 fixture survives evolution of the match model',async()=>{
  assert.equal((await simulateMatch(scenario(0,'territory',4))).logHash,
    'd7934a7990a2742e870bec2d684ae7f51f1f73608d5fc5369967625688c113c6');
});

function player(x,y){
  return {x,y,vx:0,vy:0,slot:4,profile:{decisions:12,balance:12,flair:15,vision:15},
    skill:{ruck:14,kicking:17,goalKicking:16},load:0,down:0,checked:0,speed:7};
}
test('jackal must be square, beat the cleaner and survive the clear-out',()=>{
  const p=player(50,17),g=player(51,17),a=player(49,17);
  const c={p,mark:p,started:1};
  assert.equal(readContest(c,[],[g],2,1),undefined);
  assert.equal(c.hands,2);
  assert.equal(readContest(c,[a,a],[g],3,1),undefined);
  assert.equal(c.settled,true);
  assert.equal(readContest(c,[],[g],9,1),undefined);
  const late={p,mark:p,started:1,formed:true,firstClean:2};
  assert.equal(readContest(late,[a],[{...g,vx:-4,profile:{...g.profile,decisions:8}}],5,1),'LATE_HANDS');
  const isolated={p,mark:p,started:1};
  readContest(isolated,[],[g],2,1);
  assert.equal(readContest(isolated,[],[g],8,1),'JACKAL');
});

test('read the corner in both directions and prefer possession when three points cannot rescue the game',()=>{
  for(const sign of [-1,1]){
    const p=player(50-sign*3,11),corner=player(50+sign*29,3);
    assert.equal(cornerRead(p,sign,[corner],6,TACTICS.territory,0),false);
    assert.equal(cornerRead(p,sign,[player(50,49)],6,TACTICS.territory,0),true);
    const opts={point:player(50+sign*34,35),kicker:p,sign,attack:[p],defence:[corner],left:80,
      tactic:TACTICS.balanced,history:{lines:1,throws:2,drive:0,tick:2}};
    assert.equal(penaltyRead({...opts,score:-2}),'GOAL');
    assert.notEqual(penaltyRead({...opts,score:-5}),'GOAL');
  }
});

test('a protected carry leaves the opposite arm free and keeps the inside hand on the grip',()=>{
  const model=buildAthlete('a',8);
  assert.notEqual(model.stride,buildAthlete('bigger',8).stride);
  const pose=tuck=>poseAt({heading:0,speed:7,stride:1.2,action:'RUN',age:0,carrier:true,model,tuck,shield:1});
  const arm=(p,i)=>Math.hypot(p.limbs[i].hand[0]-p.grip[0],p.limbs[i].hand[1]-p.grip[1]);
  assert.ok(arm(pose(1),0)>arm(pose(0),0)&&arm(pose(-1),1)>arm(pose(0),1));
  assert.ok(arm(pose(1),1)<2.5&&arm(pose(-1),0)<2.5);
});

test('two full matches retain legal timing, support links, distinct hands and continuous trajectories',async()=>{
  const stats={};
  for(const [i,tactic] of [[0,'territory'],[1,'wide']]){
    const m=scenario(i,tactic,5),r=await simulateMatch(m,{capture:true,continuous:true});
    measure(m,r,stats);
    if(!i)assert.equal((await simulateMatch(m)).logHash,r.logHash);
    const skills=new Map(m.input.snapshots.map(p=>[p.playerId,p.attributes.passing]));
    for(const e of r.events){
      const p=e.payload;
      if(e.type==='PASS'||e.type==='OFFLOAD'){
        assert.ok(passIsLegal(p.from,p.to,direction(e.teamId,m.pins.homeTeamId,e.period),skills.get(p.actorId)));
        assert.ok(p.airMs>=400);
      }
    }
    for(const period of [1,2]){
      let prev;
      for(const clip of r.segments.filter(s=>s.period===period))for(const row of clip.samples){
        if(prev)for(let j=7;j<97;j+=3)assert.ok(Math.hypot(row[j]-prev[j],row[j+1]-prev[j+1])<=1.9);
        prev=row;
      }
      assert.equal(prev[6],2400000);
    }
  }
  for(const k of ['caughtBEHIND','caughtTIP','caughtPOP','caughtANGLE','caughtTRANSFER','quickBall','slowBall',
    'pickForward','JACKAL','SKILL','EVASION','HOLDING_ON','OFF_FEET'])assert.ok(stats[k],k);
  assert.equal(stats.tries,stats.CONVERSION_ATTEMPT);
  assert.equal(stats.pickBack,undefined);
});
