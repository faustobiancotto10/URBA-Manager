import test from 'node:test';
import assert from 'node:assert/strict';
import {connectCareer} from './playable/career-runner.mjs';

test('a silent career worker releases the menu and never retries a create',async t=>{
  const previous=globalThis.Worker;
  const calls=[];
  let stopped=false;
  globalThis.Worker=class {
    postMessage({id,method}){
      calls.push(method);
      if(method==='open')this.onmessage({data:{id}});
    }
    terminate(){stopped=true}
  };
  t.after(()=>{if(previous)globalThis.Worker=previous;else delete globalThis.Worker});
  t.mock.timers.enable({apis:['setTimeout']});
  const client=await connectCareer('test','worker.mjs');
  const slots=assert.rejects(client.slots(),/CAREER_TIMEOUT/);
  const creation=assert.rejects(client.create({}),/CAREER_TIMEOUT/);
  t.mock.timers.tick(15000);
  await slots;
  assert.equal(stopped,false);
  t.mock.timers.tick(45000);
  await creation;
  assert.equal(stopped,true);
  assert.deepEqual(calls,['open','slots','create']);
});
