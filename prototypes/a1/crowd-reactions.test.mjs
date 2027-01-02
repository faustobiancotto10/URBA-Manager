import test from 'node:test';
import assert from 'node:assert/strict';
import {matchBeats,reaction} from './playable/body-language.mjs';
import {effects,tracks,tryGain} from './playable/ambience.mjs';
import {makeServer} from './playable/server.mjs';

const teams=[{teamId:'a'},{teamId:'b'}];
const timeline=events=>matchBeats({teams,frames:events.map((e,i)=>({
  period:1,tick:5*i,clockMs:0,events:[{teamId:'b',...e}]
}))});

test('Only confirmed plays trigger a response for the right section',()=>{
  for(const e of [{type:'TACKLE',outcome:'GROUNDED'},{type:'TACKLE',outcome:'HELD'},
    {type:'KICK',intent:'FIFTY_OPTION'},{type:'KICK_TOUCH',fifty:false},
    {type:'CONVERSION_ATTEMPT',success:false},{type:'POSTS_KICK',kind:'CONVERSION'}]){
    assert.equal(timeline([e])[0].last,null);
  }
  const beats=timeline([{type:'TACKLE',outcome:'DOMINANT'},{type:'LINE_BREAK'},
    {type:'KICK_TOUCH',fifty:true},{type:'SCORE',kind:'CONVERSION',points:2},
    {type:'SCORE',kind:'TRY',points:5},{type:'SCORE',kind:'PENALTY_TRY',points:7},{type:'RESTART'}]);
  assert.deepEqual(beats.slice(0,6).map(b=>b.last.cue),['tackle','corte','cincuenta','conversion','try','ovacion']);
  assert.equal(beats[6].last,beats[5].last);
  const power=beats.map((b,i)=>{
    assert.equal(reaction(b,i*1000,2,1).energy,0);
    assert.ok(reaction(b,i*1000,1,1).mood>0);
    assert.ok(reaction(b,i*1000,1,0).mood<0);
    return reaction(b,i*1000,1,1).energy;
  });
  assert.ok(power[0]<power[1]&&power[3]<power[2]&&power[2]<power[4]);
  assert.equal(tryGain({total:320,local:320,visitors:0},1),0);
});

test('Effects are served as audio, outside the rotating songs',async t=>{
  const server=makeServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  for(const id of effects.filter(id=>id!=='try')){
    assert.ok(!tracks.includes(id));
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/playable/media/tribuna-'+id+'.mp3');
    assert.equal(r.status,200);
    assert.equal(r.headers.get('content-type'),'audio/mpeg');
    const data=Buffer.from(await r.arrayBuffer());
    assert.ok(data.length>9000);
    assert.equal(data.toString('ascii',0,3),'ID3');
  }
});

test('Fast playback finds the confirmed dead ball, never a missed attempt or live play',async()=>{
  const {standFrame}=await import('./playable/replay.mjs');
  const frames=[{type:'LINE_BREAK'},{type:'TACKLE',outcome:'DOMINANT'},
    {type:'KICK_TOUCH',fifty:true},{type:'STOPPAGE'},{type:'CONVERSION_ATTEMPT',success:false},
    {type:'SCORE',kind:'CONVERSION'},{type:'RESTART'}].map(e=>({events:[e]}));
  assert.equal(standFrame(frames,-1,1),null);
  assert.equal(standFrame(frames,0,3),2);
  assert.equal(standFrame(frames,2,4),null);
  assert.equal(standFrame(frames,3,6),5);
  assert.equal(standFrame(frames,5,6),null);
});

test('The scoring section jumps on a reversal, even on a conversion or penalty, on either side',()=>{
  for(const [ours,theirs] of [['a','b'],['b','a']]){
    const score=(teamId,kind,points)=>({type:'SCORE',teamId,kind,points});
    const tryFor=score(ours,'TRY',5),penalty=score(ours,'PENALTY_GOAL',3);
    const beats=timeline([score(theirs,'PENALTY_GOAL',3),tryFor,
      score(theirs,'PENALTY_GOAL',3),penalty,score(theirs,'PENALTY_GOAL',3),score(theirs,'TRY',5),tryFor,score(ours,'CONVERSION',2)]);
    for(const i of [1,3,7]){
      const e=beats[i].last;
      assert.equal(e.side,ours==='a'?0:1);
      assert.equal(e.comeback,true);
      assert.equal(e.motion,'jump');
      assert.equal(reaction(beats[i],1000*i,1,e.side).motion,'jump');
      assert.equal(reaction(beats[i],1000*i,1,1-e.side).motion,null);
    }
    assert.equal(beats[6].last.comeback,false);
    assert.equal(beats[6].last.motion,'wave');
    assert.equal(beats[0].last.motion,'clap');
  }
});

test('A runaway score gets arm swings, a normal conversion gets applause and a 50:22 gets a wave',()=>{
  const t={type:'SCORE',kind:'TRY',points:5};
  const events=[t,t,t,t,{type:'SCORE',kind:'CONVERSION',points:2},
    {...t,teamId:'a'},{type:'KICK_TOUCH',fifty:true}];
  const beats=timeline(events);
  assert.deepEqual(beats.slice(2).map(b=>b.last.motion),['arms','arms','clap','arms','wave']);
  assert.deepEqual(timeline(events.slice(0,4)),beats.slice(0,4));
  assert.equal(timeline([t,{...t,teamId:'a'}])[1].last.comeback,false);
});

test('Only a successful penalty at goal cuts to its supporters',async()=>{
  const {standFrame}=await import('./playable/replay.mjs');
  const frames=[{type:'PENALTY_DECISION'},{type:'GOAL_ATTEMPT',success:false},
    {type:'SCORE',kind:'PENALTY_GOAL'},{type:'RESTART'}].map(e=>({events:[e]}));
  assert.equal(standFrame(frames,-1,1),null);
  assert.equal(standFrame(frames,0,3),2);
});
