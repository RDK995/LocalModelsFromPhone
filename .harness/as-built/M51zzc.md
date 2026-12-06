# As Built — M51zzc

Baseline: 640eb75307893529f4b8b981405a58603d45d57f
Change source: git diff 640eb75 HEAD

## Diagram

No diagram. The change set outside `.harness/` is empty, so there is no component to draw.

## Components Observed

None. No file outside `.harness/` changed between the baseline and HEAD (c93e952).

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |

## Edges Observed

None.

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |

## Unmapped Files

None outside `.harness/`. Harness-only paths in the diff (excluded by rule): 31 files, including `.harness/evidence/M51zzc/*` (live six-job run logs, records, results), `.harness/tasks/M51zzc-T1.md`, `.harness/tasks/M51zzc-T2.md`, `.harness/archive/M51zza.md`, and uncommitted modifications to `.harness/milestones.md` and `.harness/state.json` (shown by `git status --porcelain`, not committed).

| File | Why it could not be attributed |
| --- | --- |

## Claim vs Observation

Claimed components (from the milestone's Architecture field): C4, C5, C7, C9, C11, C16.

- C4 (Server HTTP layer, `server/src/http/`): claimed, not observed. No file under `server/` changed.
- C5 (Model manager, `server/src/models/`): claimed, not observed. No file under `server/` changed.
- C7 (Ollama client, `server/src/ollama/`): claimed, not observed. No file under `server/` changed.
- C9 (Mac ops tooling, `ops/`): claimed, not observed. No file under `ops/` changed.
- C11 (Ollama, external): claimed, not observed. External component; no repository file to attribute.
- C16 (Jobs and projects, `server/src/jobs/`; defined by decision D-M36-1 in `architecture.md` line 668, not in the `## Components` section): claimed, not observed. No file outside `.harness/` changed.

Components observed but not claimed: none.
