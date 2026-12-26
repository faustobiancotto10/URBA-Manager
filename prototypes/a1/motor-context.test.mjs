import assert from 'node:assert/strict';
import test from 'node:test';
import {makeEdition,matchInput,TOP14_RATED} from './competition/catalog.mjs';
import {openPlayOptions} from './match/decision.mjs';
import {simulateMatch} from './match/engine.mjs';
import {TACTICAL_SPATIAL_MODEL,TICK_MS,distance,direction,progress} from './match/spatial-laws.mjs';
import {moves,rugbyProfile,selectFootwork} from './players/rugby-profile.mjs';
import {validateSportLog} from './sport-validation.mjs';

const territorial={width:.42,kickBias:.82,carryBias:.46,pace:.50};
const wide={width:.82,kickBias:.25,carryBias:.47,pace:.72};
const base={field:12,support:1,space:2,gap:3,score:0,remaining:1000,load:.25,pressure:.7,
  pass:{value:0,depth:4,kickingOutlet:false},canKick:true,box:false,grass:3,kicking:12,
  tactic:territorial,vision:12,decision:12};
const preference=context=>openPlayOptions(context).sort((a,b)=>b.weight-a.weight)[0].kind;

test('territory, field space and match time change the ball-carrier decision',()=>{
  assert.equal(preference(base),'KICK');
  assert.equal(preference({...base,field:9,space:12,gap:10,support:5,tactic:wide}),'CARRY');
  assert.equal(preference({...base,field:63,space:6,gap:4,score:-5,remaining:120,
    pass:{value:5.2,depth:3,kickingOutlet:false},tactic:wide}),'PASS');
});

test('permanent skills follow the player and gate the repertoire',()=>{
  const player={playerId:'third-line-example',position:7,age:25,attributes:{carry:14,passing:13,defense:15}};
  assert.deepEqual(rugbyProfile({...player,teamId:'urba-sic-first'}),rugbyProfile({...player,teamId:'urba-san-cirano-first'}));
  const trained=rugbyProfile({...player,matchMinutes:1300,trainingMinutes:2500});
  assert.ok(trained.vision>rugbyProfile(player).vision&&trained.stars>=rugbyProfile(player).stars);
  const used=new Set();
  for(const gap of [2,2.6,3.2,3.6]){
    for(let stars=1;stars<=5;stars++){
      for(let i=0;i<50;i++){
        const move=selectFootwork({...trained,stars},{gap,load:.2,support:true,lateral:4,random:[0,i/50]});
        if(move){assert.ok(moves[move].stars<=stars);used.add(move);}
      }
    }
  }
  assert.deepEqual(used,new Set(Object.keys(moves)));
});

test('paired Top 14 fixtures expose coaching effects without changing replay results',async()=>{
  const edition=makeEdition({mode:TOP14_RATED,universeId:'tactical-samples'});
  const totals={};
  for(const [label,tactics] of [['territory',territorial],['wide',wide]]){
    const sums=totals[label]={kicks:0,exits:0,tries:0,passes:0,returnedRucks:0,points:0,skills:0,negativeCarries:0,carries:0};
    for(let i=0;i<8;i++){
      const fixture=edition.fixtures[i*2],home=fixture.homeTeamId;
      const match=matchInput(edition,fixture.fixtureId,(i+704).toString(16).padStart(32,'0'));
      match.pins.phaseModel=match.input.phaseModel=TACTICAL_SPATIAL_MODEL;
      match.input.penaltyPlan={teamId:home,choice:'AUTO'};
      Object.assign(match.tactics[home],tactics);
      const result=await simulateMatch(match);
      assert.equal(result.status,'COMPLETED',result.diagnostics.join(','));
      sums.points+=Object.values(result.score).reduce((a,b)=>a+b,0);
      let last=false;
      for(const event of result.events){
        const {payload:p,type,teamId,period}=event;
        if(type==='SCORE'&&p.kind==='TRY'){
          assert.equal(last,false);
          last=true;
          if(teamId===home)sums.tries++;
        }
        if(type==='CONVERSION_ATTEMPT')last=false;
        if(teamId!==home)continue;
        const sign=direction(teamId,home,period);
        if(['KICK','BOX_KICK'].includes(type)&&['TERRITORY','BOX'].includes(p.kind)){
          sums.kicks++;
          if(progress(p.from.x,sign)<=22)sums.exits++;
        }
        if(type==='SKILL')sums.skills++;
        if(type==='PASS')sums.passes++;
        if(type==='RUCK'&&p.outcome==='RETAINED')sums.returnedRucks++;
        if(type==='CARRY'){
          sums.carries++;
          if(p.metersDelta*sign< -3)sums.negativeCarries++;
        }
      }
      assert.equal(last,false);
      if(i===0&&label==='territory'){
        const replay=await simulateMatch(match,{capture:true,continuous:true});
        assert.equal(replay.logHash,result.logHash);
        assert.deepEqual(replay.score,result.score);
        assert.ok(replay.segments.some(segment=>segment.fast)&&replay.segments.some(segment=>!segment.fast));
        for(const clip of replay.segments.filter(segment=>!segment.fast)){
          assert.ok(clip.samples.length>10);
          for(let n=1;n<clip.samples.length;n++){
            const a=clip.samples[n-1],b=clip.samples[n];
            assert.ok(distance({x:a[1],y:a[2]},{x:b[1],y:b[2]})<=8);
            for(let p=7;p<97;p+=3)assert.ok(Math.hypot(a[p]-b[p],a[p+1]-b[p+1])<=9*TICK_MS/1000+.05);
          }
        }
        const bad=structuredClone(result.events);
        const skill=bad.find(e=>e.type==='SKILL');
        assert.ok(skill,'a simulated footwork attempt must appear in the recorded match');
        skill.payload.stars=0;
        assert.throws(()=>validateSportLog(match.input,match.pins,
          {universeId:match.input.universeId,fixtureId:match.input.fixtureId,resultRevision:match.resultRevision},bad),/SPATIAL_SKILL/);
      }
    }
  }
  console.log('Motor contextual, ocho pares',JSON.stringify(totals));
  assert.ok(totals.territory.kicks-totals.territory.exits>totals.wide.kicks-totals.wide.exits);
  assert.ok(totals.wide.passes>totals.territory.passes);
  for(const sample of Object.values(totals)){
    assert.ok(sample.exits>0&&sample.skills>0&&sample.tries>0);
    assert.ok(sample.negativeCarries/sample.carries<.05);
  }
});
