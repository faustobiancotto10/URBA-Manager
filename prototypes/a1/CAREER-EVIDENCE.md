# P0 A1 — career save composition (experimental)
Mandate 7849886842; exact base PR19 e00eebe021d9742fedcbcacefd6fa10d1805096f. Reuses player cycle v2, match engine v2, existing confirmation/standings and native IndexedDB adapter; no changes to inherited modules, no official 2027 rules, adoption, merge or production API.

## Juane: small local interface
Import `openCareer` from `career/career.mjs`, then:
```js
const game = await openCareer('urba-local-prototype');
const u = 'career-demo';
let view = await game.create({
  edition: {universeId:u, clubCount:4},
  seed:'00112233445566778899aabbccddeeff',
  constraints:[]
});
// On reopening an existing universe, call read(u) rather than create().
const train = {universeId:u, commandId:'week1-tue', expectedRevision:view.revision,
  type:'TRAIN', payload:{day:1,plans:view.clubs.map(c=>({teamId:c.teamId,focus:'SCRUM',minutes:60}))}};
const outcome = await game.execute(train);
view = await game.read(u);
const f = view.fixtures.find(x=>x.round===1&&x.status==='PENDING');
const selection = await game.selection(u,f.fixtureId); // automatic, not editable lineup
if(selection.status==='READY'){
  await game.execute({universeId:u,commandId:'match-1',expectedRevision:view.revision,
    type:'PLAY',payload:{fixtureId:f.fixtureId}});
}
// Complete all other fixtures or explicitly close them unplayed.
// CLOSE_WEEK payload {day:6,dispositions:[{fixtureId,status,reason}]}.
// Next week: TRAIN day 8/10, PLAY round 2, CLOSE_WEEK day 13.
view = await game.read(u);
game.close();
```
Keep command ID and original payload/revision for retry after ambiguous loss. New intent uses new ID and current revision. COMMITTED/REJECTED carry receipt; REPLAY returns original receipt, STALE_REVISION and IDEMPOTENCY_CONFLICT do not write. Always refresh read model after outcome. UI never sends log, pins, exposure, score, arbitrary state or reducer. selection is a read-only suggested XV and bench with planned substitutions; engine prepares again from the verified state when PLAY executes. No manual lineup UI yet. Date/day model is the inherited relative week clock; closing Sunday advances to day 6+7n, next training starts next week. No official bonus, external adjudication or priorRank. Table is 4/2/0 derived from confirmed logs and frozen pins; clubs with no matches display zero. Bye has no points/exposure. A closure disposition explicitly marks unresolved fixtures without result; it is not a claim that a match was simulated. Synthetic 23-player rosters, no real names or minors.

## Atomicity and integrity
- Canonical command capture before awaits. Verify native envelope checksum/manifest, rebuilt synthetic edition, catalog hash and bytes, seed, accepted command chronology/receipt digests, state revision, log, cursor, exposure and exact historical pins. Store accepted effective commands in journal; rebuild by executing original commands with inherited deterministic modules from genesis, comparing full state and event bytes. Cache only a previously verified prefix, matched by exact genesis, catalog, commands and log; a cold load replays all. No reconstruction of pins from latest player state.
- Async transition prepared outside IDB transaction. Existing adapter executes an internal synchronous reducer which checks full canonical base equality, then uses its native full-envelope CAS. A changed base with same revision (rejection receipt) triggers outer reread/reclassification/recomputation; never apply prepared decision to a different base. Fault hooks only for test harness. No async reducer, no memory substitute for browser store.
- Accepted journal and match events, player state, exposure, cursors, receipt and new revision persist in one adapter transaction. Rejected receipt writes do not change revision/read model. Accepted receipt can be rederived exactly; inherited rejected receipts contain hash/reason/revision but no payload, so only structure, reason allowlist and chronology can be verified, not their original hash preimage. Do not claim authentication. Full-history replacement and resealing by an attacker with equivalent valid commands is outside checksum trust model.
- This is a single-envelope prototype, O(save bytes) copy/hash and replay costs; cold load recomputes matches and training. Browser quota, crash/power-loss durability, performance budgets, migration, export/import, cross-engine behavior, multi-device sync and schema adoption are not established. No actual fixtures beyond inherited synthetic rules. Rejection of actual interrupted result is implemented; explicit disposition tests do not force the engine to generate an interruption. Browser injection abort/response-loss and graceful restart are not a physical crash. Node season test exercises sealed envelopes/replay, not IDB performance for a full season.

## Reproduce and evidence
From prototypes/a1: `npm ci --ignore-scripts --no-audit --no-fund`, `npm run check`, `node persistence/browser-check.mjs`, `node integration/browser-check.mjs`, `node career/browser-check.mjs`. Native Chrome via CDP, no extra packages; CHROME_BIN override supported. Workflow only push to assigned branch, pinned Node, no persisted checkout credentials; inherited coordination suite and path scope guard. Tests include accepted journal, forged state/pins/catalog/log/receipt, mutable commands, blocked and pending closure/bye, sealed 12-week Node scenario; native browser races use harness-only digest barrier and native readwrite observation, two-week reload and continuation, two universes, abort/loss/replay, corruption. Exact SHA CI logs determine pass counts; report measured time/RSS/canonical UTF-8 bytes from CAREER_SEASON and CAREER_BROWSER. No local execution claimed.

DL-LIP-001 applied: verify observed branch/login and execution, do not conflate with fencing/server authorization. PROPOSAL: an async domain reducer can compose with a synchronous CAS only if its precomputed transition is bound to the entire verified base; reclassify on collision, include same-revision receipt writes, and reconstruct from effective commands on cold load. Independent review required.
