# As Built — M63zzzzzzda

Baseline: 09e8916edbd87be8b679ae8369f6d98095e04fe6
Change source: git diff 09e8916edbd87be8b679ae8369f6d98095e04fe6 HEAD (branch m63zzzzzze-replay-known-good; committed range only, per caller instruction)

Commits in range: 13556c49 (T1), f8df81fd (implementation complete, no file changes beyond 13556c49).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
```

No edge is drawn. Both changed files sit inside `server/src/jobs/` and import only `fs` (Node built-in, not a component). Their in-component importers (`jobs.ts`, `knownRepairs.ts`) are unchanged in this range.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined by D-M36-1 amendment, not in the `## Components` list) | `server/src/jobs/offLimits.ts`, `server/src/jobs/offLimits.test.ts` | No. Claimed components were C9 only. |

## Edges Observed

None. The change set contains no import, call, spawn or request from one component to another.

Evidence for the one in-component import (not an edge):
- `server/src/jobs/offLimits.ts`: `import { realpathSync } from "fs";` (added in this range).
- `server/src/jobs/offLimits.test.ts`: `import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "fs";`, `tmpdir` from `os`, `join` from `path` (added in this range).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, not in the committed range. Excluded per caller instruction (uncommitted M63zzzzzze work). Not attributed. |
| `server/scripts/e2e-replay.ts`, `server/scripts/e2e-replay.test.ts`, `server/scripts/e2e-scripted-model.ts`, `server/scripts/e2e-scripted-model.test.ts` | Modified in the working tree, not committed. Excluded per caller instruction (M63zzzzzze). Not attributed to this milestone. |

Untracked `.harness/` artefacts and the other untracked/modified working-tree paths reported by `git status --porcelain` (reports/, research_notes/, server/fixtures/, e2e evidence) are outside this milestone's committed range and were not attributed.

## Claim vs Observation

- Claimed `C9` (Mac ops tooling, `ops/`) is not in the diff. No file under `ops/` or any C9 responsibility changed in the committed range.
- Observed `C16` (Jobs and projects, `server/src/jobs/`) is not in the claimed components. C16 is agreed in the D-M36-1 amendment of `.harness/architecture.md`, not in the `## Components` list, so its id was taken from the amendment and matched by location and responsibility (off-limits gate for job tasks).
