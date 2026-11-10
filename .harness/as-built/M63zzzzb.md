# As Built — M63zzzzb

Baseline: 62f134af5495188ec767d1ea3adf0a90621950b3
Milestone tip: 55285840 (branch `m63zzzzb-certain-only-out-of-task`)
Change source: git diff 62f134af5495188ec767d1ea3adf0a90621950b3 HEAD (committed files), plus git status --porcelain (uncommitted files in the same tree, excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (unplanned touch, not claimed)"]
  C9["C9 — Mac ops tooling, test-tooling role (not claimed)"]
  C16["C16 — Jobs and projects"]
  C9 -->|"GET /v1/jobs and /v1/jobs/{id} over HTTP; job event records read"| C4
  C4 -->|"laterJobRequests closure passed in JobModelOptions"| C16
  C16 -.->|"type-only import of RedTestFixture (pre-existing, context)"| C9
  C4 -.->|"test-only imports of createProject and JobService"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/redContent.ts` (M), `server/src/jobs/redReplay.ts` (M), `server/src/jobs/redTestShape.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/redOutOfTaskCertain.test.ts` (A), `server/src/jobs/redReplayCertain.test.ts` (A), `server/fixtures/red-tests/labels.json` (M, replay corpus labels read by C16's `redReplay.ts`) | Yes (`Architecture: C16`) |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (M), `server/src/http/jobsRedOutOfTaskWarning.test.ts` (A) | No |
| C9 | Mac ops tooling (test-tooling role, per D-M63zi-1) | `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-runner-warnings.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (untracked) | No |

Internal to C16 (not drawn as edges): `jobs.ts` imports `laterJobFileOwners` from `redTestShape.ts`; `jobs.ts` calls `checkRedStage` in `taskRedGreen.ts`; `taskRedGreen.ts` calls `redContentCheck` in `redContent.ts`; `redContent.ts` imports `outOfTaskVerdict`, `outOfTaskDecision`, `outOfTaskPaths` from `redTestShape.ts`; `redReplay.ts` imports `redContentCheck` from `redContent.ts`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | A closure reading `featureStore.get(id)?.plan` and returning later plan job requests, handed to the job service as `laterJobRequests` | `server/src/http/jobRoutes.ts` lines 106-109 (`laterJobRequests: (id, index) => ...`); `server/src/jobs/jobs.ts` lines 592-595 (field on `JobModelOptions`); `server/src/jobs/jobs.ts` ~3986-3987 (`this.models.laterJobRequests(job.feature.id, job.feature.index)`) |
| C9 (test tooling) | C4 | HTTP GET of `/v1/jobs` and `/v1/jobs/{id}` against the server; the runner reads each job record's `events` array to list `red_out_of_task_warning` entries | `server/scripts/e2e-runner.ts` line 204 (`fetch(\`${base}${path}\`)`), line 229 (`jobRecords.set(...)`), line 260 (`get("/v1/jobs")`), line 398 (`call("GET", \`/v1/jobs/${id}\`)`); new warnings block in the same file (`record.events` filter on `red_out_of_task_warning`). The HTTP edge itself predates this milestone; the new code reads through it. |
| C16 | C9 (context) | Type-only import of `RedTestFixture` from the test-tooling collector | `server/src/jobs/redReplay.ts` line 8 (`import type { RedTestFixture } from "../../scripts/red-test-collect"`); pre-existing, not in this diff; `redReplay.ts` itself is changed (+1 line) |
| C4 test | C16 | Test-only imports of `createProject` and `JobService` alongside `createServer` | `server/src/http/jobsRedOutOfTaskWarning.test.ts` lines 5-7 |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. No content, so no responsibility can be read from it. The filename does not match any agreed or observed component. |
| `reports/M51 series audit.md` | Untracked document under `reports/`. No system responsibility; not code. |
| `reports/Model roles and upgrade options.md` | Untracked document under `reports/`. No system responsibility; not code. |
| `reports/linkedin-graphic-src/` | Untracked directory under `reports/` (graphic source). No system responsibility; contents not inspected. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file. No system responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file. No system responsibility. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file. No system responsibility. |
| `research_notes/Model roles and upgrade options/` | Untracked directory of research notes. Not code; no system responsibility. |

## Claim vs Observation

- Claimed `C16`: the diff contains files that constitute C16 (red-test out-of-task verdict, later-job file ownership, red replay, job event recording). Observed.
- Observed but not claimed: `C4` (Server HTTP layer). `server/src/http/jobRoutes.ts` is modified and a new HTTP-layer test file is added.
- Observed but not claimed: `C9` (Mac ops tooling, test-tooling role). `server/scripts/e2e-runner.ts` is modified; two new test files under `server/scripts/` are added, one of them untracked.
- No `NEW-` component was identified. Every attributed file was matched to C4, C9 or C16.
