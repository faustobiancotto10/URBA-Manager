import {test} from 'node:test';
import assert from 'node:assert/strict';
import {watchLive,benchLocked,liveClip,canBrowse,tryReplay,scoringFrame} from './playable/replay.mjs';
import {liveBenchPanel} from './playable/desk.mjs';

test('El banco no retrocede con el visor, incluso cuando se repite el segundo tiempo',()=>{
  const r={live:true,selected:7,elapsed:10};
  watchLive(r);
  r.selected=6;r.elapsed=120;
  watchLive(r);
  assert.equal(benchLocked(r),true);
  assert.deepEqual(r.liveEdge,{index:7,elapsed:10});
  const panel=liveBenchPanel({lineup:{}},r,false);
  assert.match(panel,/Repetición/);
  assert.doesNotMatch(panel,/data-action="live-sub/);
  r.selected=7;r.elapsed=9.9;
  assert.equal(benchLocked(r),true);
  r.elapsed=10;
  assert.equal(benchLocked(r),false);
  r.review={};
  assert.equal(benchLocked(r),true);
  r.elapsed=14;watchLive(r);
  assert.equal(r.liveEdge.elapsed,10);
});

test('El final de una repetición en vivo no revela una jugada futura',()=>{
  const r={live:true,selected:1,elapsed:15};
  watchLive(r);
  const clip={start:{index:1,elapsed:3},end:{index:1,elapsed:17}};
  const bounded=liveClip(r,clip);
  assert.equal(bounded.end.elapsed,15);
  assert.equal(clip.end.elapsed,17);
  assert.equal(liveClip({},clip),clip);
  r.selected=2;r.elapsed=0;watchLive(r);
  assert.equal(liveClip(r,clip),clip);
});

test('El directo y el primer visionado son lineales. El archivo admite búsquedas fuera de un clip',()=>{
  assert.equal(canBrowse({live:true}),false);
  assert.equal(canBrowse({broadcast:true}),false);
  assert.equal(canBrowse({review:{}}),false);
  assert.equal(canBrowse({live:false,broadcast:false}),true);
});

test('Sólo se repite un try observado, hasta el instante actual aunque se haya detenido el reloj',()=>{
  const frame={period:2,tick:50,clockMs:2400000,events:[{type:'SCORE',kind:'TRY',teamId:'home'}]};
  const report={broadcast:true,frames:[frame],selected:3,elapsed:5.6,seen:0,timeline:[
    {period:1,sampleMs:200,durationMs:2400000},{period:1,checkpoint:true},
    {period:2,durationMs:5000},{period:2,durationMs:10000}]};
  const clip=tryReplay(report,scoringFrame(report.frames,-1,0));
  assert.deepEqual(clip.start,{index:2,elapsed:4});
  assert.deepEqual(clip.end,{index:3,elapsed:5.6});
  assert.equal(clip.slowFrom,8.4);
  assert.equal(clip.title,'80:00 · Try');
  for(const change of [{review:clip},{seen:-1},{lastReplay:0},{broadcast:false}]){
    assert.equal(tryReplay({...report,...change},0),null);
  }
  frame.events[0].kind='PENALTY_TRY';
  assert.equal(tryReplay(report,0),null);
});
