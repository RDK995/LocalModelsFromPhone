# As Built — M63zzy

Baseline: 9bb9f823053d964466d03ed8f8af79b90fa04aac
Change source: git diff 9bb9f823053d964466d03ed8f8af79b90fa04aac HEAD (plus `git status --porcelain`, which showed untracked files outside `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C9["C9 — Mac ops tooling (context: observed, not claimed)"]
```

No edge is drawn. The milestone's code imports only from other `server/src/jobs/` files (intra-C16), and the one test file outside C16 exercises a stub server it starts itself, not C4.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/taskChecks.ts` (modified, committed); `server/src/jobs/taskChecksBlankUnit.test.ts` (added, committed) | Yes (Architecture field: C16) |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, per D-M63zi-1 role) | `server/scripts/e2e-runner-package.test.ts` (untracked at HEAD) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None observed | `taskChecks.ts` imports (lines 12-18) resolve to `failingScenarios`, `allowList`, `projects`, `redGate`, `taskPlan`, `trimOutput`, `workerActions` in `server/src/jobs/` (all C16). `taskChecksBlankUnit.test.ts` imports `./createProject`, `./taskPlan`, `./taskChecks` (all C16). `e2e-runner-package.test.ts` imports `./e2e-runner` (C9, internal) and its `fetch` handler (line 76) is a stub on a loopback port, so it issues no request to C4. |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document (dated Oct 24). Not server or tooling code; no agreed component's responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document (dated Oct 24). Not server or tooling code; no agreed component's responsibility. |
| `research_notes/Model roles and upgrade options/` (directory, 6 entries) | Untracked research notes (dated Oct 24). Not server or tooling code; no agreed component's responsibility. |

## Claim vs Observation

- C9 was observed in the change set but is not in the Claimed Components for M63zzy. The file is `server/scripts/e2e-runner-package.test.ts`, untracked at HEAD, not part of the M63zzy commits. Its header cites M63zx / FR144 / AC142, not M63zzy.
- Document note (not graded): `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in `### D-M36-1` (Deviations), with location `server/src/jobs/`. The C16 attribution above relies on that location.
