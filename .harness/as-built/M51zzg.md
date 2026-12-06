# As Built — M51zzg

Baseline: fc44577f024cd9088fddd59b94eec33b7d891758
Change source: git diff fc44577 HEAD (plus git status --porcelain, empty)

## Diagram

No diagram. The change set outside `.harness/` is empty, so there are no components or edges to draw.

## Components Observed

None. Every changed path is under `.harness/`, which is excluded from the system under record.

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |

## Edges Observed

None.

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |

## Unmapped Files

None. The 27 changed paths are all under `.harness/` (evidence logs, watch scripts, state.json, milestones.md, tasks/M51zzg-T1.md and T2.md) and are excluded by rule.

| File | Why it could not be attributed |
| --- | --- |

## Claim vs Observation

- Claimed C4 (Server HTTP layer): not present in the change set. No file under `server/src/http/` changed.
- Claimed C5 (Model manager): not present in the change set. No file under `server/src/models/` changed.
- Claimed C7 (Ollama client): not present in the change set. No file under `server/src/ollama/` changed.
- Claimed C9 (Mac ops tooling): not present in the change set. No file under `ops/` changed.
- Claimed C11 (Ollama, existing): external runtime, no repository file in the change set.
- Claimed C16: no such component id exists in the agreed `## Components` section of `.harness/architecture.md` (the list ends at C15). Nothing in the change set constitutes it.
- Observed components not claimed: none, because no component was observed.
