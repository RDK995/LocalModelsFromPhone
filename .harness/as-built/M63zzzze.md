# As Built — M63zzzze

Baseline: 2c55d813b01f30f54bd888ec3b399e6a41be5467
Change source: git diff 2c55d813b01f30f54bd888ec3b399e6a41be5467 HEAD (branch m63zzzze-red-isolation-send-back, HEAD 9586ed0c), plus git status --porcelain for uncommitted entries outside .harness/

Architecture field claimed: C16 (defined by decision record D-M36-1 in .harness/architecture.md, location `server/src/jobs/`; extended by D-M53-1 and later records. It is not a `### C16` entry in `## Components`, which lists C1 to C15 only.)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only: createServer, then POST /v1/jobs and POST /v1/jobs/{id}/approve"| C4
```

Not drawn: the isolation run executes the project's own unit command as a child process in the job worktree (`run` from `server/src/jobs/taskChecks.ts`, called by `server/src/jobs/redIsolation.ts`). The project's test command is not an agreed component, so it is recorded here and not as a node. Intra-C16 imports (`jobs.ts` to `redIsolation.ts`, `redIsolation.ts` to `taskChecks.ts`) are inside one component and are not boundary crossings.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M, +91/-3); `server/src/jobs/redIsolation.ts` (A, failing-name parser, leak candidates, isolation filter, isolation runner, check record); `server/src/jobs/redIsolation.test.ts` (A); `server/src/jobs/redIsolationFixture.test.ts` (A); `server/fixtures/red-tests/sources/2026-11-11T00-26-16-109Z-ipthuz__962ab0f9__call70__src-App.json` (A, fixture for C16's red-test isolation check); `server/src/http/jobsRedIsolationClash.test.ts` (A, job-API tests of C16 through C4's routes); `server/src/http/jobsRedSendBack.test.ts` (A, job-API tests of C16 through C4's routes) | Yes (Architecture field: C16) |
| C4 | Server HTTP layer | None changed. Crossed by the two job-API test files above (context). | No (not in the Architecture field; not changed in this milestone) |

No `NEW-<name>` component was observed. Every committed file's responsibility is one that C16 already holds (the job lifecycle and its red/green checks). Note that the two job-API test files sit under `server/src/http/` (C4's location) but test C16's behaviour, so they are attributed to C16 by content.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (job-API test files) | C4 (server HTTP layer) | Test-only. The tests start the C4 server and send HTTP requests to C4's job routes. | `server/src/http/jobsRedIsolationClash.test.ts` line 5 (`import { createServer, setValidToken, ... } from "./server"`), line 55 (`createServer({...})`), line 57 (`url()` builds `http://127.0.0.1:<port>`), lines 115 and 121 (`post("/v1/jobs", ...)`, `post("/v1/jobs/${job.id}/approve")`). `server/src/http/jobsRedSendBack.test.ts` line 5 (same import), line 55 (`createServer`), line 63 (`url()`), lines 109 and 115 (same routes). |

Intra-component imports, not counted as edges: `server/src/jobs/jobs.ts` line 46 imports `isBunTestRunner, isolationCheckRecord, leakCandidates, MAX_ISOLATION_NAMES, runIsolated` from `./redIsolation`. `server/src/jobs/redIsolation.ts` line 7 imports `escapeRegex, run, words, type CheckRecord` from `./taskChecks`.

No new import, fetch, spawn or route string was added to `server/src/jobs/jobs.ts` in this milestone's diff (the only added import line is the `./redIsolation` import above). No edge to C5, C6, C7, C8 to C15 was observed.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. It has no content, so no responsibility can be read from it. Nothing imports it (grep for `orkerTurn` found only `jobs.ts`'s import of `./workerTurn`, which is a different file). Not in the commit range. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not in the commit range. Its header ties it to M63zx / FR144 / AC142 (the e2e runner's answers to package requests). That is a test of the e2e harness, not a responsibility of any agreed component. |
| `reports/M51 series audit.md` | Untracked document, not in the commit range. Not product code; no agreed component holds it. |
| `reports/Model roles and upgrade options.md` | Untracked document, not in the commit range. Same reason. |
| `reports/linkedin-graphic-src/` (directory) | Untracked media source folder, not in the commit range. Same reason. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file, not in the commit range. Same reason. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file, not in the commit range. Same reason. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file, not in the commit range. Same reason. |
| `research_notes/Model roles and upgrade options/` (directory) | Untracked research notes folder, not in the commit range. Same reason. |

Counts: the change set is 16 entries outside `.harness/` (7 committed in the range, 9 untracked in the working tree; the two folders are counted once each). 7 of 16 are attributed to C16. `git status --porcelain` shows no modified tracked file outside `.harness/`, so `server/src/jobs/jobs.ts` is committed in full.

## Claim vs Observation

No mismatch.

Observations that the reviewer may weigh (not verdicts):
- The Architecture field claims C16. The committed diff contains C16 (see Components Observed). No component was observed that was not claimed.
- C16 is agreed in the architecture by decision record D-M36-1 (with later records), not by a `### C16` entry in `## Components`.
- Nine untracked entries outside `.harness/` were present at record time, outside the commit range (see Unmapped Files). None is C16 work. `server/src/jobs/orkerTurn.ts` is an empty file.
