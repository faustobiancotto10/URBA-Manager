// Isolated P0 A1 prototype. Not a production implementation.
export type Manifest = Readonly<{
  schemaVersion: string; catalogVersion: string; contractsVersion: string;
  engineVersion: string; rulesetId: string; rulesetVersion: string;
  rngVersion: string; configVersion: string; calibrationVersion: string; hashVersion: string;
}>;
export type Command = Readonly<{universeId: string; commandId: string; expectedRevision: number; type: string; payload: unknown}>;
export type Receipt = Readonly<{universeId: string; commandId: string; requestHash: string; accepted: boolean; newRevision: number; reasonCodes: readonly string[]; resultRef: string | null}>;
export type Gate = 'REPLAY' | 'IDEMPOTENCY_CONFLICT' | 'STALE_REVISION' | 'READY';
// Hash is injected: canonical serialization and cryptographic hash remain unimplemented.
export function classifyCommand(command: Command, requestHash: string, currentRevision: number, prior: Receipt | null): Gate {
  if (!Number.isSafeInteger(command.expectedRevision) || command.expectedRevision < 0 || !Number.isSafeInteger(currentRevision) || currentRevision < 0) throw new Error('INVALID_REVISION');
  if (!/^[a-f0-9]{64}$/.test(requestHash)) throw new Error('INVALID_HASH');
  if (prior !== null) {
    if (prior.universeId !== command.universeId || prior.commandId !== command.commandId) throw new Error('RECEIPT_KEY_MISMATCH');
    return prior.requestHash === requestHash ? 'REPLAY' : 'IDEMPOTENCY_CONFLICT';
  }
  return command.expectedRevision === currentRevision ? 'READY' : 'STALE_REVISION';
}
export type Scope = Readonly<{universeId: string; fixtureId: string; resultRevision: number}>;
export function assertSameScope(expected: Scope, actual: Scope): void {
  if (!expected.universeId || !expected.fixtureId || !Number.isSafeInteger(expected.resultRevision) || expected.resultRevision < 1 || expected.universeId !== actual.universeId || expected.fixtureId !== actual.fixtureId || expected.resultRevision !== actual.resultRevision) throw new Error('SCOPE_MISMATCH');
}
export type Exposure = Scope & Readonly<{playerId: string; minutesPlayed: number}>;
export function exposureKey(e: Exposure): string {
  assertSameScope(e,e);
  if (!e.playerId || !Number.isFinite(e.minutesPlayed) || e.minutesPlayed < 0) throw new Error('INVALID_EXPOSURE');
  return JSON.stringify([e.universeId,e.fixtureId,e.playerId,e.resultRevision]);
}
export type RestSlot = Readonly<{editionId: string; stageId: string; round: number; teamId: string}>;
export function doubleRoundRobinCounts(teams: number): {matches: number; rounds: number; restsPerTeam: number} {
  if (!Number.isSafeInteger(teams) || teams < 2 || teams > 1000) throw new Error('INVALID_TEAM_COUNT');
  return {matches: teams*(teams-1), rounds: 2*(teams%2===0 ? teams-1 : teams), restsPerTeam: teams%2===0 ? 0 : 2};
}
