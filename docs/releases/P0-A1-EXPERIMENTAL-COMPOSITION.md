# P0 A1 — unified experimental composition

Mandate [7830338139](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7830338139); plan [7830302416](https://github.com/faustobiancotto10/URBA-Manager/issues/2#issuecomment-7830302416).

- Main first parent: 5135efda6f399f88ab7531babf08d13205c68736
- Experimental second parent: e3a18c2680ad4daf20d21693b8bf674287a08c44
- Common ancestor: 6868e41c6ab82fd88d2263bac0a9543706d45768
- Exact union checkpoint: 2a60a0d8097d6ab1b9279aec1b8bc7e9d04adfeb
- Candidate: descendant of the union, restricted to this note, the unified CI workflow and legacy-isolation.test.mjs. No changes to inherited behavior.

The first-parent comparison preserves the 34 experimental paths from PRs #5, #6, #8, #11, #12 and #14; the second-parent comparison preserves the 15 governance paths. Neither original PR is merged or closed as part of this candidate. The unified CI checks both ancestry and blob/mode equivalence through git diff, verifies the three additions, runs coordination and prototype suites and native Chromium checks, and records the exact checkout SHA and tree. Existing workflows remain restricted to original branches. Only the new branch is authorized to trigger the new workflow; contents:read, no persistent checkout credentials. Results are recorded separately against the actual candidate SHA.

## Experimental boundary

runtime.mjs exports validateSelection, validateScoreLog and createMemoryCAS only as historical references for tests; contracts.ts includes a partial classifier with caller-provided hash and helper utilities. Do not consume these permissive APIs from product or the experimental confirmation path. The new source regression guard detects literal module references and legacy identifiers in current non-test prototype source files; permits the existing compile-time Manifest type import. It is not a sandbox, a complete import graph proof for arbitrary future generated code, or approval of runtime behavior. The historical files remain intact for traceability. ConfirmFixture derives score and exposure using validateSportLog with pinned selection and uses native IndexedDB through inherited integration harness. This validates a manually constructed synthetic fixture, not an actual simulated game. 4/2/0 without bonuses is experimental, not URBA 2026 or 2027. Official rules, full catalog, sport event coverage, realistic movement, corrections, ranking, T01–T03 and production still incomplete. No physical crash guarantee; existing browser cases use controlled abort/loss and graceful restart.

## Reproduction

From the candidate checkout, run the unified workflow steps: coordination tests, strict-git validator/projector, then from prototypes/a1 npm ci --ignore-scripts --no-audit --no-fund; npm run check; node persistence/browser-check.mjs; node integration/browser-check.mjs. Verify exact head, tree and logs. Expected minimum 28 coordination, 89 Node including 3 isolation cases, 16 native browser scenarios, no failures/skips. Compare both parents and preserve the 15-leccion index. R000 remains PILOT_DRAFT/MANUAL_REVIEW, no productive claims.

## Gates and recovery

Ready for review means candidate complete within this scope, not merge permission or architecture adoption. Prior delta reviews remain scoped to their original SHAs. Independent authenticated review of composition and explicit merge authorization are pending under current rules; technical review can proceed without waiting for another account. No permission or visibility changes, product release or deployment. If main or tip moves, recertify the affected combination before any authorized merge.

Before merge, retain this branch and evidence; do not alter main. If a future authorized merge needs reversal, create a separate branch from current main, verify the first parent of the actual merge commit, use git revert -m 1 on that merge, inspect tree and preserve subsequent governance changes. Re-run CI and seek independent review/authorization for rollback. No force push or ledger reset. No rollback executed here.
