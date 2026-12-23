import test from 'node:test';
import assert from 'node:assert/strict';
import {packReport,unpackReport} from './playable/career-runner.mjs';
import {trackedMotion,motionAt} from './playable/match-motion.mjs';
import {batteryFrameGate} from './playable/replay.mjs';
import {rasterProfile} from './playable/pitch.mjs';
import {makeEdition,validateEdition,seasonDays,TOP14_RATED} from './competition/catalog.mjs';

test('transferable replay preserves rucks, signed flags, replacements, interpolation and precision',()=>{
  const shirts=Array.from({length:30},(_,i)=>i%15+1);
  const row=[0,Math.PI,0,0,null,null,0,...shirts.flatMap(n=>[n+.12,5.2,-2147483648+n])];
  const ruck=[...row];ruck[4]=1.09;ruck[5]=0;ruck[6]=200;
  const clip={sampleMs:200,shirtNumbers:shirts,samples:[[...row,...shirts],ruck,[...row,16,...shirts.slice(1)]]};
  const report={segments:[structuredClone(clip)]};
  const transfer=packReport(report);
  const received=unpackReport(structuredClone(report,{transfer}));
  assert.equal(transfer[0].byteLength,0);
  const original=trackedMotion(clip),copy=trackedMotion(received.segments[0]);
  assert.deepEqual(copy,original);
  for(const t of [0,.023,.2,.35,.4])assert.deepEqual(motionAt(copy,t),motionAt(original,t));
  assert.throws(()=>unpackReport({segments:[{samples:new Float64Array([127,5])}]}),/INVALID_REPLAY/);
});

test('auto raster needs sustained pressure, fixed profiles ignore dropped frames',()=>{
  const auto=rasterProfile('auto'),high=rasterProfile('high');
  for(let i=0;i<239;i++)assert.equal(auto.observe(32),false);
  assert.equal(auto.observe(32),true);
  assert.equal(auto.density(820,360,3),1.5);
  for(let i=0;i<960;i++){auto.observe(33);high.observe(33)}
  assert.equal(auto.density(820,360,3),1);
  assert.equal(high.density(820,360,3),2);
  assert.equal(rasterProfile('battery').density(820,360,3),1);
  assert.equal(rasterProfile('balanced').density(820,360,3),1.5);
});

test('edition memo cannot be poisoned through exported dates or mutable copies',()=>{
  const edition=makeEdition({mode:TOP14_RATED,universeId:'memo'});
  const dates=seasonDays(edition),day=dates[0];
  dates[0]=0;
  assert.equal(seasonDays(edition)[0],day);
  assert.equal(validateEdition(edition),edition);
  const copy=structuredClone(edition);
  validateEdition(copy);
  copy.fixtures[0].localDate='2027-12-01';
  assert.throws(()=>validateEdition(copy),/CATALOG_MISMATCH/);
});

test('battery pacing keeps its deadline despite fractional refresh, without a burst after suspension',()=>{
  for(const refresh of [30,50,55,60,90,120,144]){
    const draw=batteryFrameGate(0);
    let frames=0;
    for(let i=1;i<=refresh*10;i++)if(draw(i*1000/refresh))frames++;
    assert.equal(frames,300,'refresh '+refresh);
    assert.equal(draw(30000),true);
    assert.equal(draw(30001),false);
    assert.equal(draw(30016),false);
    assert.equal(draw(30034),true);
  }
});
