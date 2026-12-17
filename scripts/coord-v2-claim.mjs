#!/usr/bin/env node
import { cliArg, runLedgerMutation } from './lib/coord-v2-mutation.mjs';

runLedgerMutation('claim', {
  slotId: cliArg('--slot'),
  instanceId: cliArg('--instance'),
}, 'node scripts/coord-v2-claim.mjs --slot <slot> --instance <instance> [--remote origin]');
