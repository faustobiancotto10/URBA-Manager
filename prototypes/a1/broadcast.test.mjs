import test from 'node:test';
import assert from 'node:assert/strict';
import {blend,effects,reactionPicker} from './playable/ambience.mjs';
import {broadcastCue,matchBeats} from './playable/body-language.mjs';
import {advanceLive,hasResumed} from './playable/replay.mjs';

function reportFor(events,fast=false){
  const teams=[{teamId:'a'},{teamId:'b'}];
  const frames=events.map((e,i)=>({period:1,tick:i,events:[{teamId:'a',...e}]}));
  return {frames,beats:matchBeats({teams,frames}),segment:{fast},soundThrough:-1};
}

test('Only full matches and directed highlights can shout on heavy or high tackles',()=>{
  for(const hit of [{type:'TACKLE',outcome:'DOMINANT'},{type:'INFRINGEMENT',reason:'HIGH_TACKLE'}]){
    for(const mode of ['director','full','highlights'])for(const fast of [true,false]){
      const r=reportFor([hit,{type:'PENALTY_DECISION'},hit],fast);
      const cue=broadcastCue(r,0,mode);
      if(fast&&mode!=='full')assert.equal(cue,null);
      else assert.equal(cue.side,hit.type==='TACKLE'?0:1);
      r.segment.fast=false;
      assert.equal(broadcastCue(r,0,'full'),null);
      assert.equal(broadcastCue(r,1,'director'),null);
      assert.ok(broadcastCue(r,2,mode));
      r.review={automatic:true};
      assert.equal(broadcastCue(r,0,mode),null);
      assert.equal(r.soundThrough,2);
    }
  }
});

test('An accelerated frame cannot lose a score under another shout',()=>{
  const r=reportFor([{type:'LINE_BREAK'},{type:'SCORE',kind:'TRY',points:5},{type:'TACKLE',outcome:'DOMINANT'}],true);
  assert.equal(broadcastCue(r,2,'director').cue,'try');
  assert.equal(broadcastCue(r,2,'director'),null);
});

test('All reactions alternate real buffers, including the two ends sharing a bag',()=>{
  const buffers=new Map(effects.map(id=>[id,{id}]));
  for(const cue of ['try','ovacion','points','conversion','tackle','alta','corte','cincuenta']){
    const pick=reactionPicker(buffers,()=>0);
    const takes=Array.from({length:12},(_,side)=>pick({cue,side:side%2}));
    assert.equal(new Set(takes.slice(0,3)).size,3);
    assert.ok(takes.every((b,i)=>b&&b!==takes[i-1]));
  }
  assert.equal(reactionPicker(new Map([['tackle',42]]))({cue:'tackle'}),42);
});

test('The dissolve ducks both chants at the crossing without silence or a peak',()=>{
  let previous=blend(0);
  for(let i=1;i<=128;i++){
    const pair=blend(i/128);
    assert.ok(pair[0]<=previous[0]&&pair[1]>=previous[1]);
    assert.ok(Math.hypot(...pair)>.65&&Math.hypot(...pair)<=1.001);
    previous=pair;
  }
  assert.ok(blend(.5).every(v=>v>.45&&v<.5));
});

test('Cutaways yield to play, the live clock runs underneath a replay and protects the run-up',()=>{
  const {frames}=reportFor([{type:'SCORE',kind:'TRY'},{type:'STOPPAGE'},{type:'POSTS_KICK'}]);
  assert.equal(hasResumed(frames,0,1),false);
  assert.equal(hasResumed(frames,0,2),true);
  for(const type of ['RESTART','LINEOUT','PASS','SCORE','KICK','PERIOD_END']){
    assert.ok(hasResumed(reportFor([{type:'INFRINGEMENT'},{type}]).frames,0,1));
  }
  frames.splice(1,1);
  frames[1].tick=40;
  const samples=Array.from({length:9},(_,i)=>({clockMs:i*1000,playMs:i*1000,index:i===8?1:0,
    ball:{x:0,y:0,height:0},dots:[]}));
  const pos={motion:{duration:8,step:1,samples},elapsed:2,seen:0};
  assert.ok(advanceLive(pos,frames,.5));
  assert.equal(pos.clockMs,2500);
  assert.equal(advanceLive(pos,frames,2),false);
  assert.equal(pos.elapsed,2.5);
  samples[3].index=1;
  assert.equal(advanceLive(pos,frames,1),false);
});
