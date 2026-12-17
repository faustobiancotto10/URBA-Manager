#!/usr/bin/env node
import { cliArg, runLedgerMutation } from './lib/coord-v2-mutation.mjs';

runLedgerMutation('release', {
  slotId: cliArg('--slot'),
  instanceId: cliArg('--instance'),
  claimSha: cliArg('--claim'),
}, 'node scripts/coord-v2-release.mjs --slot <slot> --instance <owner> --claim <sha> [--remote origin]');
