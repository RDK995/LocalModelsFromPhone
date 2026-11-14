# As Built — M63zzzzzo

Baseline: 84178c16f54131199ab46878ae94576d93dee236
Change source: git diff 84178c16f54131199ab46878ae94576d93dee236 HEAD (committed range, 4 files) plus git status --porcelain (uncommitted, non-harness entries listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  NEWDRV["NEW-e2e-driver (unplanned)"]
  NEWRUN["NEW-e2e-runner (unplanned)"]
  CTX_TS["NEW-test-server (context, pre-existing, not in this diff)"]
  CTX_C4["C4 — Server HTTP layer (context, test server on 127.0.0.1:7799)"]
  CTX_C16["C16 — Jobs and projects (context, job files read from disk)"]
  NEWDRV -->|"imports newRunId, queueHoldersIn"| NEWRUN
  NEWRUN -->|"imports moveAside, start, stop; moves aside queue holders"| CTX_TS
  NEWRUN -->|"reads job JSON files: project, state, waiting_for"| CTX_C16
  NEWRUN -->|"fetch to test server base URL"| CTX_C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| NEW-e2e-driver | E2E loop driver (unplanned): runs test-server rounds, decides resume vs fresh, retries a not-cleared run once | `server/scripts/e2e-driver.ts` (M); `server/scripts/e2e-driver-resume-fallback-retry.test.ts` (A) | No |
| NEW-e2e-runner | E2E feature runner (unplanned): runs one feature against the test server, resume-from-checkpoint fallback, queue-holder scan | `server/scripts/e2e-runner.ts` (M); `server/scripts/e2e-runner-resume-holders.test.ts` (A); `server/scripts/e2e-runner-package.test.ts` (untracked, not in commit range) | No |
| C16 (context only) | Jobs and projects, `server/src/jobs/` | None changed in this milestone. Read only: job JSON files in the test server's jobs folder (see Edges) | Yes (claimed in the Architecture field; not observed as built in this diff) |
| NEW-test-server (context only) | Test-server helper (`moveAside`, `start`, `stop`) | None changed in this milestone | Not in architecture |
| C4 (context only) | Server HTTP layer | None changed in this milestone. Reached at the test server URL | Architecture-agreed component; not changed here |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| NEW-e2e-driver | NEW-e2e-runner | Function imports: `newRunId`, `queueHoldersIn` | `server/scripts/e2e-driver.ts` line 66: `import { newRunId, queueHoldersIn } from "./e2e-runner";`. Driver `queueHolders()` now returns `queueHoldersIn(cfg.testJobsDir, feature)` (the old `holdsQueue` import was removed). |
| NEW-e2e-runner | NEW-test-server (context) | Function imports and calls: `moveAside`, `start`, `stop` | `server/scripts/e2e-runner.ts` line 31: `import { DEFAULT_TEST_PORT, defaultTestHome, moveAside, REAL_SERVER_PORT, start, stop, testServerPaths } from "./test-server";`. Resume fallback calls `moveAside({ home, realHome, project: h.project })` for each queue holder before `await start(server)` (`server/scripts/e2e-runner.ts`, resume fallback block, added in this milestone). |
| NEW-e2e-runner | C16 (context) | Reads job files from disk (no HTTP): fields `project`, `id`, `state`, `waiting_for` | `server/scripts/e2e-runner.ts` `queueHoldersIn(jobsDir, ownProject)`, lines 246-262: `readdirSync(jobsDir)`, `JSON.parse(readFileSync(join(jobsDir, n)))`, `holdsQueue(j)`. Called with `paths.jobs` from the resume fallback. |
| NEW-e2e-runner | C4 (context, test server) | HTTP `fetch` to the test server base URL with bearer token | `server/scripts/e2e-runner.ts` line 304: ``const res = await fetch(`${base}${path}`, {`` (not changed in this milestone; drawn because it is the runner's request path to C4). |

Edges not drawn: none suspected. The driver's other imports (`e2e-checkpoint`, `e2e-round-log`, `test-server`, etc.) were not changed in this milestone and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty untracked file in the jobs folder with no content and a name that matches no agreed component's responsibility. Not in the commit range. |
| `server/fixtures/plan-replies/replies/*.json` (17 untracked files, dated 2026-11-11 and 2026-11-12) | Generated replay fixtures for earlier runs. Not in the commit range and not referenced by this milestone's diff. Cannot tie them to M63zzzzzo from the repository. |
| `server/fixtures/red-tests/tests/*.json` (6 untracked files, dated 2026-11-11 and 2026-11-12) | Same as above: generated red-test fixtures from earlier runs, not in the commit range. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` (untracked) | Reports outside `server/`. Not in the commit range; no link to this milestone's code. |
| `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (untracked) | Marketing or report media outside `server/`. Not in the commit range; no link to this milestone's code. |
| `research_notes/Model roles and upgrade options/` (untracked) | Research notes outside `server/`. Not in the commit range; no link to this milestone's code. |

Counts: 36 entries in the change set (4 committed, 32 untracked; directories counted as one entry each). 5 attributed (the 4 committed files and `server/scripts/e2e-runner-package.test.ts`). 31 under Unmapped Files.

## Claim vs Observation

- Claimed `C16` (Architecture field) is not observed in this milestone's change set. None of the four committed files, nor the untracked test file, lies under `server/src/jobs/` or implements C16's listed responsibilities (projects registry, starter kits, job lifecycle). The milestone's code is e2e test-harness tooling under `server/scripts/`. C16 is read here only as a file source.
- Observed `NEW-e2e-driver` and `NEW-e2e-runner` were not claimed. Both are dev-harness scripts, not product components.
- Note for the reviewer: C16 is defined in the architecture's decision log (D-M36-1) but is not listed in the `## Components` section, which holds C1 to C15. This record uses the id as the Architecture field gives it.
