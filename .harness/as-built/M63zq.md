# As Built — M63zq

Baseline: a61ef2ac7330947f79480e1396cf6323c5c88fe9
Change source: git diff a61ef2ac7330947f79480e1396cf6323c5c88fe9 HEAD

## Diagram

No diagram. The change set outside `.harness/` is empty, so there is no component or edge to draw.

## Components Observed

None. No file outside `.harness/` changed between the baseline and HEAD (d4782a9b).

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |

## Edges Observed

None.

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |

## Unmapped Files

None outside `.harness/`. Excluded as harness record: the commit range touched `.harness/archive/M63zo.md`, `.harness/tasks/M63zq-T1..T3.md`, `.harness/evidence/**`, `.harness/milestones.md`, `.harness/state.json`. Uncommitted at time of record: `.harness/milestones.md`, `.harness/state.json` (modified), `.harness/evidence/M63zq-review.log` (untracked). Owner's untracked `reports/` and `research_notes/` entries were ignored as instructed.

| File | Why it could not be attributed |
| --- | --- |

## Claim vs Observation

- Claimed `C9` (Mac ops tooling, `ops/`): not observed. No file under `ops/` changed.
- Claimed `C4` (Server HTTP layer, `server/src/http/`): not observed. No file under `server/` changed.
- Claimed `C16` (Jobs and projects, `server/src/jobs/`): not observed. No file under `server/` changed. Note that `C16` has no entry under `## Components` in `.harness/architecture.md` (that section lists C1–C15); it appears only in decision records (D-M36-1, D-M53-1 and later), so the claimed id is not in the agreed Components list.
- Claimed `C7` (Ollama client, `server/src/ollama/`): not observed. No file under `server/` changed.
- Components observed but not claimed: none.
