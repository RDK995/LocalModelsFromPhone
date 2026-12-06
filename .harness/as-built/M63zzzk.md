# As Built — M63zzzk

Baseline: 7f662a46028dcfd35cba7bd75c886fcc40f6442a
Change source: git diff 7f662a46028dcfd35cba7bd75c886fcc40f6442a HEAD (committed range, HEAD b180b7e6), plus git status --porcelain for uncommitted work. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (red-stage gate)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9["C9 — Mac ops tooling (test tooling in server/scripts, not claimed)"]
  C16 -->|"test files call createServer / setValidToken (test-only)"| C4
```

Note: C9 has no boundary crossing in this milestone's change set. Its one changed file is uncommitted and imports only `./e2e-runner`, which is outside the change set.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/redTestShape.ts` (A), `server/src/jobs/redTestShape.test.ts` (A), `server/src/jobs/redCrash.ts` (M), `server/src/jobs/redCrash.test.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/taskRedGreen.test.ts` (M), `server/src/jobs/jobs.ts` (M, one added line `taskFiles: task.files`), `server/src/http/jobsRedTestShape.test.ts` (A, C16 behaviour test located in C4's folder), `server/src/http/jobsRedGreen.test.ts` (M, C16 behaviour test located in C4's folder) | Yes |
| C9 | Mac ops tooling (test tooling role per D-M63zs-1 / D-M63zi-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed) | No |
| C4 | Server HTTP layer (context only; no production file changed) | none in change set | No (not claimed in this milestone) |

Notes on attribution:
- `redTestShape.ts` holds the FR181 (1)-(2) red-test shape checks (task-file use, fixed-value-only checks). It is attributed to C16 as a red-stage helper of the job lifecycle, not to a new component.
- `redCrash.ts` gains FR181 (3) (wrong-package bun:test import move) and FR181 (4) (broken runner name recognition). Attributed to C16.
- The two `server/src/http/*RedGreen*` / `*RedTestShape*` test files exercise the job red gate through `createServer`. Their responsibility is C16's; their location is C4's folder.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (tests in `server/src/http/`) | C4 (`server/src/http/server.ts`) | Test code constructs the HTTP server and sets a bearer token | `server/src/http/jobsRedTestShape.test.ts:5` and `server/src/http/jobsRedGreen.test.ts:5`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Internal to C16 (not a component boundary, listed for completeness): `server/src/jobs/jobs.ts` imports `checkRedStage` and `usesRedGreen` from `./taskRedGreen` (line 37) and `importsAddedDetail` from `./redCrash` (line 36); it passes `taskFiles: task.files` into `checkRedStage` (jobs.ts, hunk at line 3835). `taskRedGreen.ts` imports `./redTestShape` (line 14) and `./redCrash` (line 13). `redTestShape.ts` imports `./taskGuards` and `./taskPlan`.

No edge drawn for `server/scripts/e2e-runner-package.test.ts`: its only import from the repository is `./e2e-runner` (line 5), and its header says it plays against a stub on a loopback port with nothing real contacted. No C4 or C16 import appears in it.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | A markdown report outside any component's location or responsibility. Not code the system builds or runs. |
| `reports/Model roles and upgrade options.md` (untracked) | Same as above: a markdown report outside any component. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Research note; not part of any component. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Research note; not part of any component. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Research note; not part of any component. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Research note; not part of any component. |

Counts: 16 files in the change set (9 committed, 1 untracked test file under `server/scripts/`, 6 untracked documents). 10 attributed, 6 unmapped.

## Claim vs Observation

- Claimed `C16`: the committed diff contains C16 files (server/src/jobs/ and its tests). Observed and claimed.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`) was not in the claimed components. The file is uncommitted and sits outside the baseline..HEAD range, so it is not in the committed milestone.
- Claimed components with no file in the diff: none.
- Observed `C4` appears only as an import target of C16 test files; no production C4 file changed.
