import {test} from 'node:test';
import assert from 'node:assert/strict';
import {watchLive,benchLocked,liveClip} from './playable/replay.mjs';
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
