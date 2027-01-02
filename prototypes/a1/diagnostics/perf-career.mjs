// Exercise the same private reducer as journal replay, without timing IDB or
// re-encoding the entire history on every step. Node 24.24.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {initialEnvelope,prepareCommand,sealBody} from '../persistence/envelope.mjs';
import {TOP14_RATED,seasonDays} from '../competition/catalog.mjs';
registerHooks({load(url,context,next){
  const module=next(url,context);
  if(url.endsWith('/career/career.mjs'))return {...module,source:module.source+'\nexport {transitionSnapshot};'};
  return module;
}});
const {createCareerInitial,MANIFEST,transitionSnapshot}=await import('../career/career.mjs');
const universeId='perf-cirano', managedTeamId='urba-san-cirano-first';
const init=await createCareerInitial({edition:{universeId,mode:TOP14_RATED},managedTeamId,seed:'00112233445566778899aabbccddeeff',constraints:[]});
const {checksum,...b}=await initialEnvelope(MANIFEST,universeId,init);
async function step(type,payload){
  const {command,requestHash}=await prepareCommand({type,payload,universeId,expectedRevision:b.revision,commandId:'perf-'+b.revision});
  const d=await transitionSnapshot(b,command);
  assert.ok(d.accepted,d.reasonCodes?.join());
  b.state=d.state;b.revision++;b.simDate=d.simDate;b.cursors=d.cursors;
  b.log.push(...d.appendEvents);b.eventCursor=b.log.length;
  b.receipts.push({universeId,commandId:command.commandId,requestHash,accepted:true,newRevision:b.revision,reasonCodes:[],resultRef:d.resultRef});
}
const now=()=>Math.round(performance.now());
for(let year=1;year<=Number(process.argv[2]??20);year++){
  const e=b.state.edition, t=now(), rounds=[];
  for(const [i,day] of seasonDays(e).entries()){
    const start=now(),round=i+1;
    const f=e.fixtures.find(x=>x.round===round&&[x.homeTeamId,x.awayTeamId].includes(managedTeamId));
    await step('PLAY',{fixtureId:f.fixtureId});
    await step('RIVALS',{round});
    await step('CLOSE_WEEK',{day:day+1,dispositions:[],clubManagement:true});
    assert.equal(b.state.cycle.academy.results.length,round);
    rounds.push(now()-start);
  }
  const end=now();
  await step('NEXT_SEASON',{});
  const transition=now()-end, history=b.state.cycle.history;
  assert.equal(history.length,year);
  assert.equal(new Set(history.at(-1).results.map(x=>x.fixtureId)).size,182);
  assert.equal(new Set(history.at(-1).m19.map(x=>x.round)).size,26);
  const row={year,ms:end-t,transition,rounds,events:b.eventCursor};
  if([1,5,10,20].includes(year)){
    const start=now(),save=await sealBody(b,MANIFEST,universeId);
    Object.assign(row,{seal:now()-start,checksum:save.checksum,bytes:Buffer.byteLength(JSON.stringify(save))});
  }
  global.gc?.();
  console.log(JSON.stringify({...row,heap:process.memoryUsage().heapUsed}));
}
