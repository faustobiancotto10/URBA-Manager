# P0 — contratos semánticos propuestos v0.1
No API aprobada. El futuro módulo contracts debe convertir esta guía a tipos discriminados y validadores runtime; cada módulo importa el mismo contrato. Sin dependencias circulares.
| Contrato | Campos mínimos | Productor → consumidor |
|---|---|---|
| SourceRef | sourceId, locator, accessedAt, revision, verificationStatus | catalog → todos |
| Club/Team | clubId, name, aliases, teamId, clubId, teamKind, modality | catalog → competitions, players, UI |
| CompetitionEdition | editionId, competitionId, season, universeId, rulesetId, entrantTeamIds | competitions → application |
| Fixture | fixtureId, editionId, round, homeTeamId, awayTeamId, originalDate, currentDate, scheduleOrigin, status, sourceRef? | competitions → application |
| Ruleset | rulesetId, version, origin, durationMs, rosterPolicy, scoringPolicy, finalPolicy, standingsPolicy | competitions → players, match |
| LifeContext | playerId, asOf, windowId, availability, reasonCodes, revision | world → players |
| PlayerMatchSnapshot | playerId, position, attributes 1–20, familiarity 0–1, fatigue 0–1, fitness 0–1, constraints, asOf | players → match |
| TeamSelection | fixtureId, teamId, starters, bench, selectionRevision | players → application/match |
| MatchInput | universeId, fixtureId, engineVersion, rngVersion, seed, ruleset, inputHash, snapshots, selections, tactics, context | application → match |
| MatchEvent | eventId, fixtureId, sequence, period, clockMs, type, teamId?, actorIds, causalIds, payloadVersion, payload | match → projections |
| MatchResult | fixtureId, status, inputHash, engineVersion, resultRevision, events, score projection, exposure summaries | match → application |
| MatchExposure | fixtureId, playerId, resultRevision, minutes, loadIncrementByDomain, estimated flags, injuryEventIds | match → players |
| ConfirmedResult | fixtureId, resultRevision, score, tries, eventLogRef, rulesetId | competitions → world/players/UI via application |
| Command/Receipt | commandId, universeId, expectedRevision, type, payload / accepted, newRevision, reasonCodes | UI → application → UI |
| SaveEnvelope | schemaVersion, catalogVersion, universeId, simDate, seed, rngVersion, state, revision, eventCursor, receipts | application → storage |
IDs are opaque strings; ISO date for simulation calendar in Buenos Aires; clockMs integer elapsed per period, no wall clock. Stable ordering by explicit sequence and IDs; reject incompatible versions. No NaN/Infinity, absent unknowns explicitly null where applicable. No actual personal data in synthetic fixtures. A result is applied only through application after confirmation; result revision collision rejects; corrections deferred to replay implementation. For P0 exposure increments, never sum match final fatigue again. UI reads filtered projections, never hidden potential or raw internal state. Synthetic rules must declare unsupported cases; no official fidelity claims.
