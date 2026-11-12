# As Built — M63zzzzv

Baseline: 4fc0d1057da9a9ec4182e924430a69eec98e7f4b
Change source: git diff 4fc0d1057da9a9ec4182e924430a69eec98e7f4b HEAD (HEAD bdefcf57), plus git status --porcelain for uncommitted non-.harness paths

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only: imports createServer and calls job routes over fetch"| C4
```

Internal edges inside C16 (for example planAccept.ts importing splitScenarioPlace.ts) are not drawn, because both ends are the same component.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | Committed, in the diff: `server/src/jobs/redCrash.ts` (M), `server/src/jobs/redEditCheck.ts` (M), `server/src/jobs/planAccept.ts` (M), `server/src/jobs/splitScenarioPlace.ts` (A), `server/src/jobs/redCrash.test.ts` (M), `server/src/jobs/redCrashNoImport.test.ts` (A), `server/src/jobs/redEditCheck.test.ts` (M), `server/src/jobs/planAcceptSplitScenarios.test.ts` (A), `server/src/http/jobsRedEditCheck.test.ts` (M, job-API test), `server/src/http/jobsSplitNoScenarios.test.ts` (A, job-API test). The two `server/src/http/` test files sit under C4's path but test C16's red stage and split behaviour, so they are attributed to C16 by responsibility. C16 is defined in `## Deviations` (D-M36-1, extended by D-M53-1 and D-M54-1) with Location `server/src/jobs/`, not in `## Components`. | Yes (Architecture field: C16) |
| C4 | Server HTTP layer | No file of C4 changed. Two C16 test files import from it (see Edges). Context only. | No (context only) |

No `NEW-*` component was observed. Every committed production change is in `server/src/jobs/`, the responsibility already held by C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | Test-only. Creates the HTTP server and issues job-route requests with `fetch` | `server/src/http/jobsRedEditCheck.test.ts:5` `import { createServer, ... } from "./server"`; `:55` `createServer({...})`; `:60-61` `fetch(url(path), ...)`. `server/src/http/jobsSplitNoScenarios.test.ts:5` `import { createServer, ... } from "./server"`. |

No production (non-test) file changed in this milestone imports, calls or requests anything outside `server/src/jobs/`. The imports checked in `planAccept.ts`, `splitScenarioPlace.ts`, `redCrash.ts` and `redEditCheck.ts` are all `./...` jobs-local modules or Node built-ins (`fs`, `path`). The `from "bun:test"` text in `redCrash.ts:263` and `:333` is generated test-file content written by the red check, not an import edge.

Edges inside C16, cited and not drawn: `planAccept.ts:15` imports `./splitScenarioPlace`; `splitScenarioPlace.ts:8-11` imports `./taskPlan`, `./scenarios`, `./projectPath`, `./settledCommandScenarios`; `redEditCheck.ts:7-9` imports `./projectPath`, `./redContent`, `./redTestShape`; `planAcceptSplitScenarios.test.ts:6` imports `./planAccept`.

## Unmapped Files

Change set = 10 committed files in the diff range, plus 43 uncommitted untracked files outside `.harness/` (from `git status --porcelain -uall`). No tracked file has uncommitted modifications outside `.harness/`. Of the 53 files, 10 are attributed (all to C16) and 43 are unmapped.

| File | Why it could not be attributed |
| --- | --- |
| `server/fixtures/plan-replies/replies/2026-11-11T*.json` (16 files, untracked) | Recorded plan and split replay fixtures from earlier fix-loop runs. Not created or referenced by any file in this milestone's diff. The milestone's new tests use only the 2026-11-12 `ihrhde` fixtures, which are tracked (added in the baseline commit 4fc0d105). Ownership unclear, per the milestone's Follow-ups. |
| `server/fixtures/red-tests/tests/2026-11-11T*.json` (11 files, untracked) | Same as above, for red-test replay fixtures. |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file with no responsibility and no references in `server/`. Cannot attribute. |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Tests the e2e runner in `server/scripts/` (its header cites M63zx / FR144). E2E tooling is not an agreed component, and the file is not in this milestone's commits. Ownership unclear, per the milestone's Follow-ups. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png`, `reports/linkedin-graphic-src/` (5 files) (untracked) | Documents and media outside any code component. Not part of this milestone's commits. |
| `research_notes/Model roles and upgrade options/` (4 files, untracked) | Research notes outside any code component. Not part of this milestone's commits. |

## Claim vs Observation

- Mismatch: the milestone claims C16, and the diff does contain C16 code. However, `architecture.md` `## Components` has no `### C16` entry (its headings run C1 to C15). C16's definition and its `server/src/jobs/` Location appear only under `## Deviations` (D-M36-1, D-M53-1, D-M54-1).
- Observed but not claimed: none among components changed by the diff. C4 appears only as a test-only import and is shown as context.
