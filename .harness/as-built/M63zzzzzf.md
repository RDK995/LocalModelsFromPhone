# As Built — M63zzzzzf

Baseline: dfb634b3dcc2618e84d4d98124caf69fcb9ef74c
Change source: git diff dfb634b3dcc2618e84d4d98124caf69fcb9ef74c HEAD (branch m63zzzzzf-plan-checks-job-wide, HEAD 345f36ff), plus `git status --porcelain` (uncommitted and untracked entries outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (test files only in this milestone)"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C9["C9 — Mac ops tooling (e2e test, uncommitted)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"test imports: createProject (../jobs/createProject), validatePlan (../jobs/taskPlan)"| C16
  C16 -.->|"type import OllamaChatClient (context, pre-existing)"| C6
  C16 -.->|"type import OllamaChatRequest / OllamaChatResponse (context, pre-existing)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`; agreed by D-M36-1, listed in the architecture's Deviations section, not in its Components section) | 14 committed: `server/src/jobs/jobs.ts`, `planAccept.ts`, `splitScenarioPlace.ts`, `taskPlan.ts`, `taskPlanDerive.ts`, `taskPlanScenarioFiles.ts`; tests `planAccept.test.ts`, `planAcceptCheckedFilesReplay.test.ts`, `planAcceptNewScenarioFiles.test.ts`, `planAcceptSplitGoalFiles.test.ts`, `planAcceptSplitScenarios.test.ts`, `taskPlanCheckedFiles.test.ts`, `taskPlanDerive.test.ts`, `taskPlanScenarioFiles.test.ts` | Yes (claimed: C16) |
| C4 | Server HTTP layer | 5 committed test files only, all under `server/src/http/`: `jobsPlanCheckedFiles.test.ts` (M), `jobsPlanJobWideChecks.test.ts` (A), `jobsPlanScenarioFiles.test.ts` (M), `jobsPlanSharedScenario.test.ts` (M), `jobsSplitNoScenarios.test.ts` (M). No production file under `server/src/http/` is in the change set. | Yes (claimed: C4) |
| C9 | Mac ops tooling (e2e test tooling in `server/scripts/`, per D-M63zs-1 and D-M63zi-1 role) | 1 uncommitted untracked file: `server/scripts/e2e-runner-package.test.ts` | No |

Context only (pre-existing, not changed by this milestone's files except where noted): C6 (`server/src/generations/manager`), C7 (`server/src/ollama/client`).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test-only imports of C16 functions in HTTP route tests | `server/src/http/jobsPlanCheckedFiles.test.ts:6` `import { createProject } from "../jobs/createProject"`; same line in `jobsPlanJobWideChecks.test.ts:6`, `jobsPlanScenarioFiles.test.ts:6`, `jobsPlanSharedScenario.test.ts:6`, `jobsSplitNoScenarios.test.ts:6`; `jobsPlanJobWideChecks.test.ts:7` `import { validatePlan } from "../jobs/taskPlan"` |
| C16 | C6 (context) | Type-only import of the generation manager's chat client type; jobs.ts was changed by this milestone (+2 lines at 3544-3545) but line 9 is not part of that diff | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager"` |
| C16 | C7 (context) | Type-only import of Ollama chat request/response types; not part of this milestone's diff | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"` |

No edge was drawn from the architecture's document. The C16 to C7 connection is recorded here only because jobs.ts is in the change set; no runtime call from this milestone's code into C7 was found in the diff (the diff of jobs.ts is two added lines, a comment and a `jobFiles:` property inside `JobService`).

Notes on the milestone's code (not edges): all other intra-`server/src/jobs/` imports (`./planAccept`, `./taskPlan`, `./taskPlanDerive`, `./taskPlanScenarioFiles`, `./splitScenarioPlace`, `./projectPath`, `./settledCommandScenarios`, `./planReplay`, `./allowList`, `./createProject`) are inside C16 and are not drawn. `server/scripts/e2e-runner-package.test.ts` imports `./e2e-runner` (intra-C9, not drawn).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name does not match any responsibility in the architecture or in this milestone's diff, and there is no content to attribute. |
| `server/fixtures/plan-replies/replies/` (17 files, untracked: `2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__plan-1.json`, `2026-11-11T08-48-27-072Z-zuagv3__9542ee89__plan-1.json`, `2026-11-11T22-05-13-161Z-v8tuaq__*` (7 files), `2026-11-11T23-41-14-309Z-7ucvha__*` (5 files), `2026-11-12T20-02-04-832Z-wjb23c__*` (3 files)) | Untracked recorded plan and split reply fixtures with run-style ids. `server/src/jobs/planReplay.ts:28` reads a directory of fixtures, but I did not trace which directory the tests pass in, so I cannot say these files belong to C16's tests of this milestone rather than to an earlier run. |
| `server/fixtures/red-tests/tests/` (6 files, untracked: `2026-11-11T07-47-25-097Z-c5c5u1__a25adaaa__t0-a1.json`, `…-a2.json`, `…-a3.json`, `2026-11-11T08-48-27-072Z-zuagv3__9542ee89__t0-a1.json`, `2026-11-12T20-02-04-832Z-wjb23c__b0f9f5a3__t0-a1.json`, `…__t0-a4.json`) | Untracked recorded red-test fixtures from earlier run ids. Same reason as above: no trace from this milestone's code to these files was found. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` | Untracked documents outside any component's code path. |
| `reports/linkedin-graphic-src/` (directory), `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` | Untracked marketing media and source, outside any component's code path. |
| `research_notes/Model roles and upgrade options/` (directory) | Untracked research notes, outside any component's code path. |

## Claim vs Observation

- C9 observed (`server/scripts/e2e-runner-package.test.ts`, uncommitted, untracked) and not in Claimed Components.
- C4 claimed; the diff contains only five test files under `server/src/http/` and no production C4 file. The milestone's C4-side behaviour, if any, is therefore not in the change set as code.
- C16 is claimed and observed. Its agreed record is the architecture's Deviations entry D-M36-1, not its Components section (which lists C1 to C15 only).
- Uncommitted work exists outside `.harness/`: `server/src/jobs/orkerTurn.ts` (0 bytes) and the untracked files in the Unmapped table. The commit rule was not followed for these entries, or they predate this milestone; the record does not decide which.
