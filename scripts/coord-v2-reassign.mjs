#!/usr/bin/env node
import { cliArg, runLedgerMutation } from './lib/coord-v2-mutation.mjs';

runLedgerMutation('reassign', {
  slotId: cliArg('--slot'),
  fromInstanceId: cliArg('--from'),
  instanceId: cliArg('--to'),
  checkpointSha: cliArg('--checkpoint'),
}, 'node scripts/coord-v2-reassign.mjs --slot <slot> --from <owner> --to <replacement> --checkpoint <sha> [--remote origin]');
