# As Built — M63zzzd

Baseline: d59c69cd764758479d6ddc30c92b32612127926e
Milestone tip: 3b100ec21f4e60c7158653d78ef2b75a10f2d92f (branch `m63zzzd-red-crash-sent-back`)
Change source: git diff d59c69cd764758479d6ddc30c92b32612127926e HEAD (committed range), plus `git status --porcelain` for uncommitted entries outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test-only: createServer, setValidToken drive the job API under test"| C4
```

Internal imports inside C16 (`server/src/jobs/jobs.ts` to `redCrash.ts`, `taskRedGreen.ts` to `redCrash.ts`) are not component boundaries and are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/taskRedGreen.ts` (M, +26/-7); `server/src/jobs/taskRedGreen.test.ts` (M, +69/-2); `server/src/jobs/jobs.ts` (M, +4); `server/src/jobs/redCrash.ts` (A, +158, new helper file beside `taskRedGreen.ts`, inside C16's Location); `server/src/jobs/redCrash.test.ts` (A, +320); `server/src/http/jobsRedCrash.test.ts` (A, +202, a C16 job-API test that sits under C4's `server/src/http/` path) | Yes (milestone `### Architecture` field: C16) |

No `NEW-*` component was observed. `redCrash.ts` is attributed to C16 because it is a helper of the red-stage check, which is part of C16's job lifecycle (D-M36-1; FR118/FR137 red-green checks in `server/src/jobs/`), not a responsibility no agreed component holds.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedCrash.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only: the test starts the HTTP server and calls the job API, including the red check's check_failed outcome | `server/src/http/jobsRedCrash.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Internal (not drawn, for completeness):
- `server/src/jobs/jobs.ts` line 36: `import { importsAddedDetail } from "./redCrash";`
- `server/src/jobs/taskRedGreen.ts`: `import { addMissingBunTestImports, crashBeforeTests, crashReason } from "./redCrash";`
- `server/src/jobs/taskRedGreen.ts`: also imports `./taskChecks`, `./taskGuards`, `./taskPlan`, `./trimOutput`, `./allowList`, `./projects` (all in `server/src/jobs/`, pre-existing); the diff adds `node:fs`-style `fs` and `path` imports and the `./redCrash` line.

Not drawn: `taskRedGreen.ts` runs the project's unit test command in the worktree via `run` (`taskChecks`). That spawns the project's own toolchain, not an agreed component, so no edge is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/scripts/e2e-runner-package.test.ts` (untracked, in `git status --porcelain`, not in the committed range) | Test for the e2e harness runner (`server/scripts/e2e-runner`, cites M63zx / FR144 / AC142). It is harness tooling, not one of the agreed system components, and it is not part of this milestone's commits. Recorded here because `git status` shows it outside `.harness/`. |
| `reports/M51 series audit.md` (untracked) | Markdown report document, not system code; no agreed component's responsibility. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report document, not system code; no agreed component's responsibility. |
| `research_notes/Model roles and upgrade options/` (untracked directory) | Research notes directory, not system code; no agreed component's responsibility. |

Files Attributed: 6 of 10 entries (6 committed files attributed to C16; 4 uncommitted entries left Unmapped).

## Claim vs Observation

No mismatch.

Notes (observations about the documents, not claim-versus-diff mismatches):
- `### Architecture` of M63zzzd claims C16. The diff contains C16's files (`server/src/jobs/`), so the claim is observed.
- `architecture.md` has no `### C16` entry under `## Components` (components there run C1 to C15). C16 is defined by D-M36-1 under `## Deviations`, with Location `server/src/jobs/`. The milestone's `Location` for the new helper (`server/src/jobs/redCrash.ts`) is inside that location.
- `git diff` of `server/src/jobs/taskRedGreen.test.ts` removes two lines: the `bun:test` import line `import { describe, it, expect } from "bun:test";` and `import { usesRedGreen } from "./taskRedGreen";`. No `expect(` line is removed in the committed range (only the import lines changed). Recorded as observed; not graded.
