#!/usr/bin/env node
import { cliArg as arg, verifyWriter } from './lib/coord-v2-mutation.mjs';
import { loadRemoteV2Model, loadV2Model, validateLoadedModel } from './lib/coord-v2-model.mjs';

const remote = arg('--remote');
const strictGit = process.argv.includes('--strict-git');
const contractsCandidate = arg('--contracts-candidate');
if (process.argv.includes('--contracts-candidate') && (!remote || !contractsCandidate || contractsCandidate.startsWith('--'))) {
  console.error('ERROR: contracts candidate validation requires --remote and --contracts-candidate <sha>');
  process.exit(1);
}
const model = remote
  ? loadRemoteV2Model(process.cwd(), remote, { contractsCandidate })
  : loadV2Model(process.cwd());
const result = validateLoadedModel(model, { strictGit });

for (const warning of result.warnings) console.warn('WARN:', warning);
if (result.errors.length) {
  for (const error of result.errors) console.error('ERROR:', error);
  process.exit(1);
}

const writer = [arg('--slot'), arg('--instance'), arg('--claim')];
if (['--slot', '--instance', '--claim'].some((flag) => process.argv.includes(flag))) {
  if (contractsCandidate) {
    console.error('ERROR: writer verification requires published contracts');
    process.exit(1);
  }
  if (!remote || writer.some((value) => !value || value.startsWith('--'))) {
    console.error('ERROR: writer verification requires --remote, --slot, --instance and --claim');
    process.exit(1);
  }
  try {
    verifyWriter(model, ...writer);
  } catch (error) {
    console.error('ERROR:', error.message);
    process.exit(1);
  }
}

const scope = remote ? 'global' : 'local';
console.log('Agent Orchestration V2 ' + scope + ' invariants PASS (' + result.qaMode + ')');
