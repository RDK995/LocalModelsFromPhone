# As Built — M63zzzzzl

Baseline: b0c336b4f7fdf73e8773f838a3908c9366cc0d5b
Change source: git diff b0c336b4f7fdf73e8773f838a3908c9366cc0d5b HEAD (excluding `.harness/`), plus `git status --porcelain` for uncommitted work (branch `m63zzzzzl-queue-wait-reason`)

Architecture field as given: C16, C9. C16 is not in the `## Components` list of `.harness/architecture.md` (that list stops at C15); it is defined by decision D-M36-1 (and extended by D-M53-1 and D-M54-1). C9 is in the list.

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (not claimed)"]
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (e2e driver file only)"]
  NEWRUN["NEW-e2e-runner (unplanned)"]
  NEWWIRE["NEW-shared-wire-types (unplanned)"]
  C4 -->|"served() calls waitingToStartBecause(job id) for queued jobs"| C16
  C4 -->|"type import of wire shapes; new field waiting_to_start_because"| NEWWIRE
  C9 -->|"imports newRunId; builds runner arguments incl. --queue-check"| NEWRUN
  NEWRUN -->|"HTTP GET /v1/jobs (queue check, stall reason, poll)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobQueue.ts` (M), `server/src/jobs/jobs.ts` (M) | Yes |
| C9 | Mac ops tooling | `server/scripts/e2e-driver.ts` (M) only. No file under `ops/` changed. Attribution rests on the decision record at `.harness/architecture.md` (about line 749), which places the e2e driver in the C9 role; the `## Components` text for C9 describes Mac-side install and token commands. | Yes |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (M), `server/src/http/jobsQueueWaitReason.test.ts` (A), `server/src/http/jobsStartCheckTimeout.test.ts` (A), `server/src/http/jobsRestart.test.ts` (M) | No |
| NEW-e2e-runner | Runs one e2e feature against the test server: creates the project, drives jobs through the API via GET/POST, detects stalls, and runs the queue check. Not named in any agreed component. | `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-runner-queue-check.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (untracked, uncommitted) | No |
| NEW-shared-wire-types | Declares the request and reply shapes shared by server and app (per D-M49-1, wire shapes live in `shared/api.ts`). No agreed component holds it. | `shared/api.ts` (M) | No |

Note on C4 tests: the two new test files exercise the C4 routes through `createServer`; they are counted under C4 because they test its routes, not because C4 has new production code in them.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | A queued job's reply asks C16 for the plain reason it is waiting. | `server/src/http/jobRoutes.ts:121` `waiting_to_start_because: job.state === "queued" ? service.waitingToStartBecause(job.id) : null`; `server/src/jobs/jobs.ts:1692-1693` `waitingToStartBecause` delegates to `this.scheduler.waitingBecause(id)`; `server/src/jobs/jobQueue.ts:96` defines `waitingBecause`. |
| C4 | C16 (test-only) | The two new route test files import C16 modules to build a project and pin the Ollama version. | `server/src/http/jobsStartCheckTimeout.test.ts:6-7` and `server/src/http/jobsQueueWaitReason.test.ts:6-7` (`../jobs/createProject`, `../jobs/jobModel`). |
| C4 | NEW-shared-wire-types | The route module takes wire types from the shared file. | `server/src/http/jobRoutes.ts:16` `import type { ... } from "@shared/api"`; the milestone adds `waiting_to_start_because?: string | null` to `shared/api.ts`. |
| NEW-e2e-runner | C4 | The runner reads the job list from the server over HTTP, both for the queue check and for the poll loop. The stall reason reads the `waiting_to_start_because` field of the current job. | `server/scripts/e2e-runner.ts:336` `await get("/v1/jobs")`; `server/scripts/e2e-runner.ts:405` `await call("GET", "/v1/jobs")`; `currentJob.waiting_to_start_because` in the runner diff. |
| C9 (e2e driver) | NEW-e2e-runner | The driver imports the runner module and builds the runner's command line, with `--queue-check` on fresh runs and not on resumed runs. | `server/scripts/e2e-driver.ts:65` `import { newRunId } from "./e2e-runner";`; `server/scripts/e2e-driver.ts:124` `export function runnerArgs(...)` (adds `"--queue-check"` on the fresh-run branch); call site `server/scripts/e2e-driver.ts:433` `const args = runnerArgs({...})`. The step that spawns these args was not traced in this record. |

Within C16 (`jobs.ts` to `jobQueue.ts`), the calls are internal to one component and are not drawn. The `START_CHECK_LIMIT_MS` time limit (`server/src/jobs/jobs.ts:584`, used at `:1787`) is also internal to C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked) | Zero bytes. No responsibility can be read from it. Its name does not match any agreed component or existing file. |
| `reports/M51 series audit.md` (untracked) | Report document, not system code. No component. |
| `reports/Model roles and upgrade options.md` (untracked) | Report document, not system code. No component. |
| `reports/linkedin-graphic-src/` (untracked directory) | Media and source for a report. No component. Contents not enumerated. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (untracked, 3 files) | Media output. No component. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes. No component. Contents not enumerated. |
| `server/fixtures/plan-replies/replies/*.json` (untracked, 18 files, dated 2026-11-11 and 2026-11-12) | Recorded test fixtures from earlier e2e runs. Not committed in this milestone; the fixture owner is not identified. |
| `server/fixtures/red-tests/tests/*.json` (untracked, 6 files, dated 2026-11-11 and 2026-11-12) | Recorded test fixtures from earlier e2e runs. Same as above. |

Counts: the milestone commits touch 10 files. Porcelain shows 33 further untracked entries (directories counted as one entry each), of which 1 (`server/scripts/e2e-runner-package.test.ts`) is attributed to NEW-e2e-runner. Total entries in the change set: 43. Attributed: 11. Unmapped: 32.

## Claim vs Observation

- Claimed C9 (Mac ops tooling): no file under `ops/` changed in this milestone. The only C9-attributed file is `server/scripts/e2e-driver.ts`, and its attribution to C9 comes from the decision record, not from the C9 `## Components` text.
- Claimed C16 (Jobs and projects): observed (`server/src/jobs/jobQueue.ts`, `server/src/jobs/jobs.ts`). Its definition is in decision D-M36-1, not in the `## Components` list.
- Observed C4 (Server HTTP layer): not claimed. Changed in `server/src/http/jobRoutes.ts` and covered by two new route test files.
- Observed NEW-e2e-runner: not claimed. `server/scripts/e2e-runner.ts` and its tests. The architecture names the e2e driver and its sibling files, not the runner.
- Observed NEW-shared-wire-types: not claimed. `shared/api.ts` changed (new reply field).
- Untracked, uncommitted files are in the change set (see Unmapped Files). `server/scripts/e2e-runner-package.test.ts` is attributed to NEW-e2e-runner; its link to this milestone is by location only.
