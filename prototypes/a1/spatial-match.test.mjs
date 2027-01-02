import assert from 'node:assert/strict';
import test from 'node:test';
import {makeEdition,matchInput,TOP14_RATED} from './competition/catalog.mjs';
import {simulateMatch} from './match/engine.mjs';
import {SPATIAL_PHASE_MODEL,TICK_MS,direction,distance,fiftyTwentyTwo,passIsLegal} from './match/spatial-laws.mjs';
import {validateSportLog} from './sport-validation.mjs';
import {motionAt,trackedMotion} from './playable/match-motion.mjs';

function fixture(index){
  const e=index%2===0?makeEdition({clubCount:4}):makeEdition({mode:TOP14_RATED,universeId:'pitch-tests'});
  const f=e.fixtures[index*3%e.fixtures.length];
  const match=matchInput(e,f.fixtureId,(index+1).toString(16).padStart(32,'0'));
  match.pins.phaseModel=match.input.phaseModel=SPATIAL_PHASE_MODEL;
  match.input.penaltyPlan={teamId:f.homeTeamId,choice:['GOAL','AUTO','TOUCH','TAP'][index%4]};
  match.tactics[f.homeTeamId].width=index%3===0?.82:.42;
  match.tactics[f.homeTeamId].kickBias=index%3===0?.35:.82;
  return match;
}

const scope=m=>({universeId:m.input.universeId,fixtureId:m.input.fixtureId,resultRevision:m.resultRevision});
const recap=new Map();
test('spatial match samples preserve fitness exposure, tactical roles, legal ball flight and visible conversion geometry',async()=>{
  const seen=new Set(),points=[],contact=[];
  let mixed=0,forwardBreaks=0,backBreaks=0,clipsWithoutPoints=0;
  let secondsCovered=0,onside=0,maxBallStep=0;
  for(let i=0;i<12;i++){
    const match=fixture(i);
    const result=await simulateMatch(match,{capture:true});
    assert.equal(result.status,'COMPLETED',result.diagnostics.join(','));
    const {events,clips,stats}=result,{homeTeamId,awayTeamId}=match.pins;
    points.push(result.score[homeTeamId]+result.score[awayTeamId]);
    contact.push(stats[homeTeamId].tackles+stats[awayTeamId].tackles);
    assert.equal(Object.values(result.minutesPlayed).reduce((a,b)=>a+Math.round(b*60000),0),144000000);
    const players=new Map(match.input.snapshots.map(p=>[p.playerId,p]));
    const position=id=>players.get(id).eligiblePositions[0];
    let kick=null;
    for(const [index,event] of events.entries()){
      const p=event.payload,dir=direction(event.teamId,homeTeamId,event.period);
      seen.add(event.type);
      if(event.type==='PASS'||event.type==='OFFLOAD'){
        seen.add(p.pattern);
        assert.ok(passIsLegal(p.from,p.to,dir,players.get(p.actorId).attributes.passing));
        if((position(p.actorId)<=8)!==(position(p.targetId)<=8))mixed++;
      }
      if(event.type==='LINE_BREAK'){
        if(position(event.actorIds[0])<=8)forwardBreaks++;else backBreaks++;
      }
      if(event.type==='KICK'||event.type==='BOX_KICK')kick=event;
      if(event.type==='HIGH_BALL'){
        for(const [id,clear] of [[p.winnerId,p.cleared],[p.contenderId,p.contenderClearance]]){
          const from=kick.payload.line.find(q=>q.id===id);
          if(from){
            assert.ok(clear&&clear.tick<=p.tick,'offside participant lacked clearance');
            onside++;
          }
        }
      }
      if(event.type==='KICK_TOUCH'&&p.fifty){
        const k=kick.payload;
        assert.ok(fiftyTwentyTwo(k.from,k.to,dir,{bounced:!!k.bounce,eligible:k.eligible}));
        assert.equal(p.feedTeamId,kick.teamId);
        seen.add('50:22');
      }
      if(event.type==='SCORE'&&p.kind==='TRY'){
        assert.equal(events[index+1].type,'POSTS_KICK');
        const conversion=events[index+2];
        assert.equal(conversion.type,'CONVERSION_ATTEMPT');
        assert.equal(conversion.payload.tryEventId,event.eventId);
        assert.ok(Math.abs(conversion.payload.from.y-event.fieldAfter.y*.007)<.012);
        assert.ok(clips.some(c=>c.period===event.period&&c.tickStart<=p.tick&&
          c.tickEnd>=conversion.payload.tick),'conversion must be visible inside the try sequence');
      }
    }
    for(const [index,clip] of clips.entries()){
      const prior=clips[index-1];
      assert.ok(!prior||prior.period<clip.period||prior.tickEnd<clip.tickStart);
      const motion=trackedMotion(clip),seenMoves=new Set();
      assert.equal(motion.samples[0].dots.length,30);
      const highlights=events.slice(clip.start,clip.end+1);
      assert.equal(events[clip.index].period,clip.period);
      assert.ok(clip.samples.length>10);
      assert.ok(!['TACKLE','PASS','OFFLOAD','RUCK','BOX_KICK','RECEPTION'].includes(events[clip.index].type));
      if(!highlights.some(e=>e.type==='SCORE'))clipsWithoutPoints++;
      secondsCovered+=motion.duration;
      for(let j=1;j<motion.samples.length;j++){
        const a=motion.samples[j-1],b=motion.samples[j],d=TICK_MS/1000;
        for(const [slot,athlete] of a.dots.entries()){
          const next=b.dots[slot],travel=distance(athlete,next);
          assert.ok(travel<=9*d+.05,`slot ${slot} teleported ${travel} metres`);
          if(travel>.1)seenMoves.add(slot);
          if(j>1&&athlete.number===next.number){
            const previous=motion.samples[j-2].dots[slot];
            if([athlete,next,previous].every(p=>p.number===athlete.number&&p.x>.1&&p.x<99.9&&p.y>.45&&p.y<69.55)){
              const speedChange=Math.hypot(next.x-2*athlete.x+previous.x,next.y-2*athlete.y+previous.y);
              assert.ok(speedChange<=5.4*d*d+.034,JSON.stringify({speedChange,i,j,slot,previous,athlete,next}));
            }
          }
        }
        const ballTravel=distance(a.ball,b.ball);
        maxBallStep=Math.max(maxBallStep,ballTravel);
        assert.ok(ballTravel<=8,`ball moved ${ballTravel.toFixed(1)} m in one tick; ${events[a.index].type} to ${events[b.index].type}`);
        const sample=motionAt(motion,(j-.5)*d);
        assert.equal(sample.dots.length,30);
        assert.ok(distance(sample.ball,a.ball)<=distance(a.ball,b.ball)+.01);
      }
      assert.ok(seenMoves.size>=27,'collective movement did not include the off-ball players');
    }
    recap.set(i,{match,result});
  }
  assert.ok(mixed>300);
  assert.ok(forwardBreaks>10&&backBreaks>10);
  assert.ok(clipsWithoutPoints>9&&onside>0);
  for(const action of ['POD','INSIDE','OUTSIDE','PULLBACK','WIDE','OFFLOAD','BOX_KICK','HANDLING_ERROR',
    'TURNOVER','DROP_ATTEMPT','CONVERSION_ATTEMPT','GOAL_ATTEMPT','50:22'])assert.ok(seen.has(action),action);
  console.log('Spatial sample',JSON.stringify({points,contact,mixed,forwardBreaks,backBreaks,clipsWithoutPoints,onside,
    minutesOfClips:Math.round(secondsCovered/60),maxBallStep}));
});

test('spatial replay derives the same log and rejects mechanical inconsistencies',async()=>{
  const {match,result}=recap.get(0)??await (async()=>{const match=fixture(0);return {match,result:await simulateMatch(match,{capture:true})};})();
  const ordinary=await simulateMatch(match);
  assert.equal(ordinary.logHash,result.logHash);
  assert.equal(ordinary.inputHash,result.inputHash);
  assert.deepEqual(ordinary.score,result.score);
  const validate=events=>validateSportLog(match.input,match.pins,scope(match),events);
  const badPass=structuredClone(result.events);
  const pass=badPass.find(e=>e.type==='PASS');
  pass.payload.to.x=pass.payload.from.x+direction(pass.teamId,match.pins.homeTeamId,pass.period);
  assert.throws(()=>validate(badPass),/SPATIAL_PASS/);
  const badGoal=structuredClone(result.events);
  const attempt=badGoal.find(e=>e.type==='CONVERSION_ATTEMPT');
  attempt.payload.success=!attempt.payload.success;
  assert.throws(()=>validate(badGoal),/SPATIAL_GOAL_GEOMETRY/);
  const kicked=structuredClone(result.events);
  let launch=null,receive=null;
  for(const e of kicked){
    if(e.type==='KICK'||e.type==='BOX_KICK')launch=e;
    if(e.type==='HIGH_BALL'&&e.teamId===launch.teamId){receive=e;break;}
  }
  assert.ok(receive,'seed must have a ball won by the kicking team');
  const marker=launch.payload.line.find(item=>item.id===receive.payload.winnerId);
  if(marker){receive.payload.cleared=null;}
  else{
    const from=launch.payload.from.x,sign=direction(launch.teamId,match.pins.homeTeamId,launch.period);
    launch.payload.line.push({id:receive.payload.winnerId,x:from+sign,retreating:false});
  }
  assert.throws(()=>validate(kicked),/SPATIAL_KICK_OFFSIDE/);
});

test('50:22 requires own half, legal source of possession, bounce and exit in the opposition 22',()=>{
  const start={x:48,y:46},end={x:84,y:70};
  assert.ok(fiftyTwentyTwo(start,end,1,{bounced:true,eligible:true}));
  assert.ok(fiftyTwentyTwo({x:52,y:26},{x:18,y:0},-1,{bounced:true,eligible:true}));
  assert.ok(!fiftyTwentyTwo(start,end,1,{bounced:false,eligible:true}));
  assert.ok(!fiftyTwentyTwo(start,end,1,{bounced:true,eligible:false}));
  assert.ok(!fiftyTwentyTwo({...start,x:51},end,1,{bounced:true,eligible:true}));
  assert.ok(!fiftyTwentyTwo(start,{...end,x:77},1,{bounced:true,eligible:true}));
});


test('continuous spatial playback spans both halves with shared pitch samples',async()=>{
  const {match}=recap.get(0)??{match:fixture(0)};
  const played=await simulateMatch(match,{capture:true,continuous:true});
  assert.equal(played.status,'COMPLETED');
  if(recap.has(0))assert.equal(played.logHash,recap.get(0).result.logHash);
  for(const period of [1,2]){
    const segments=played.segments.filter(segment=>segment.period===period);
    assert.ok(segments.some(segment=>segment.fast)&&segments.some(segment=>!segment.fast));
    assert.equal(segments[0].samples[0][6],0);
    assert.equal(segments.at(-1).samples.at(-1)[6],2400000);
    for(let i=1;i<segments.length;i++){
      assert.deepEqual(segments[i-1].samples.at(-1).slice(0,97),segments[i].samples[0].slice(0,97));
    }
    const ending=trackedMotion(segments.at(-1));
    assert.equal(motionAt(ending,ending.duration).clockMs,2400000);
  }
});
