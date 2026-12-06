# As Built — M63zzzzzzp

Baseline: 7347753ecc35c7572b2b32a20dc2515221540b80
Change source: git diff 7347753ecc35c7572b2b32a20dc2515221540b80 HEAD (committed, excluding `.harness/`), plus `git status --porcelain` for uncommitted work (excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C4 -->|"test-only: jobsRedUserEvent.test.ts imports createServer and posts to /v1/jobs"| C16
```

Edges inside C16 (between its own files) are not drawn: the diagram is at component level.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | 9 committed files: `server/src/jobs/jobs.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/redRules.ts` (M), `server/src/jobs/redRootRender.ts` (M), `server/src/jobs/redUserEvent.ts` (A), `server/src/jobs/redUserEvent.test.ts` (A), `server/src/http/jobsRedUserEvent.test.ts` (A), `server/src/http/jobsFeatureEarlierJobDone.test.ts` (A), `server/src/http/jobsFeatureSplitDone.test.ts` (A) | Yes (Architecture field: C16) |

Notes on the attribution:
- C16 is defined in the architecture by decision records D-M36-1 (location `server/src/jobs/`), D-M53-1 and D-M54-1. The `## Components` block of `architecture.md` stops at C15, so C16's agreed definition is only in those records.
- The three `server/src/http/*.test.ts` files are attributed to C16 because they exercise job-lifecycle behaviour (the red stage and later-job task and split handling) and import from `server/src/jobs/`. They are not a change to the HTTP layer's production code.
- `redUserEvent.ts` (new) is a red-stage content rule within C16, alongside the existing `redRules.ts`, `redRootRender.ts` and `taskRedGreen.ts`. It is not a separate responsibility under the architecture's definition of C16, so it is not given a `NEW-` id.
- No `NEW-` component was identified.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (test code only) | C16 | Test imports of `createServer` and job modules, and a `POST /v1/jobs` request into the job lifecycle | `server/src/http/jobsRedUserEvent.test.ts` line 5 (`import { createServer, ... } from "./server"`), line 6 (`import { createProject } from "../jobs/createProject"`), line 116 and line 128 (`"/v1/jobs"`) |

Edges considered and not drawn:
- `redRules.ts` → `redUserEvent.ts` (`import { awaitUserEvents } from "./redUserEvent"`) and `redUserEvent.ts` → `redRootRender.ts` (`import { codeMask } from "./redRootRender"`): both inside C16.
- `taskRedGreen.ts` and `jobs.ts` changes reference C16's own modules only. No import, call or request from the milestone's production code to C7, C5, C6, C12 or any other component appears in the diff.
- The job code runs project check commands as child processes. These are C16 behaviour already present before the milestone and are not a component boundary in the architecture.

## Unmapped Files

Rows marked "(group)" stand for several files in one directory. Each file is listed by count and folder. The count of these is included in the totals in the return.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, zero bytes. The name does not match any agreed responsibility, and it has no content to attribute. Its modification time (Nov 10) predates this milestone's commits. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. It tests the end-to-end driver's runner (harness tooling under `server/scripts/`), not a product component in the architecture. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/` (5 files), `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (group, 10 files) | Untracked report and media material. It has no component responsibility. |
| `research_notes/Model roles and upgrade options/` (group, 4 files) | Untracked research notes. No component responsibility. |
| `server/fixtures/plan-replies/replies/*` (group, 58 files) | Untracked recorded plan and split replies used as replay data. They are data, not a component's code. Their file names carry dates from Nov 11 to Nov 17, so I could not tie them to this milestone from the diff alone. The milestone's AC3 names this run's plan-replay fixtures as to be committed; they are not committed. |
| `server/fixtures/red-tests/tests/*` (group, 37 files) | Untracked recorded red-stage test files used as replay data. Same reason as the plan-reply fixtures above: data, dated Nov 11 to Nov 17, not committed. |

## Claim vs Observation

No mismatch between the Architecture field (C16) and the observed components (C16). C16 is claimed and observed.

Observed in the working tree but not in the commits (recorded as found, not graded):
- The milestone's AC3 says this run's plan-replay and red-test fixtures are committed. At the time of recording, 95 fixture files (58 plan replies, 37 red tests) are untracked. The fixture files are listed under Unmapped.
- `server/src/jobs/orkerTurn.ts` (0 bytes) and `server/scripts/e2e-runner-package.test.ts` are untracked and not in the commits.

## Counts

- Committed change set (excluding `.harness/`): 9 files (3 added, 6 modified), all attributed to C16.
- Uncommitted work (excluding `.harness/`, from `git status --porcelain -uall`): 111 untracked files, all in Unmapped groups above.
- Total entries in the change set: 120. Attributed: 9 of 120.
