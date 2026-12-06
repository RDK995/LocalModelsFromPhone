# As Built — M63zzzzzy

Baseline: 4280aeb70f9d0d9865f45faf108f5c00e6142288
Change source: git diff 4280aeb70f9d0d9865f45faf108f5c00e6142288 HEAD (branch m63zzzzzy-already-done-server-files), plus git status --porcelain for uncommitted paths. `.harness/` excluded throughout.

Change set: 85 paths. 4 committed (2 added, 2 modified). 81 uncommitted (untracked).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test harness calls createServer and posts job routes"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, per D-M36-1 in architecture.md; no entry under `## Components`) | `server/src/jobs/jobs.ts` (M); `server/src/http/jobsRedAlreadyDoneServerFiles.test.ts` (A); `server/src/http/jobsRedInstallCarryOver.test.ts` (A); `server/src/http/jobsRedPartlyDone.test.ts` (M) | Yes (Architecture field names C16) |

Attribution notes:
- `jobs.ts` changes are inside `JobService` and `RunContext`: a new `allowedInstallFiles` map (FR241 (2)), `resetBeforeAttempt` handling, the carried install files added to `manifestFiles`, and `serverFiles` passed to `guardAndCommit` on the already-done path. All of this is C16 code by location and by responsibility.
- The three `server/src/http/*.test.ts` files sit in C4's folder but exercise C16 job behaviour through `createServer`. They are attributed to C16 by responsibility, not by path.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 (`server/src/http/server.ts`) | Test code calls `createServer` and `setValidToken` to run job routes in-process | `server/src/http/jobsRedAlreadyDoneServerFiles.test.ts:5`, `server/src/http/jobsRedInstallCarryOver.test.ts:5`, `server/src/http/jobsRedPartlyDone.test.ts:5`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

No edge was added or removed in `server/src/jobs/jobs.ts` by this change set. The diff adds no import lines to that file. The existing imports of C6 and C7 types (`../generations/manager`, `../ollama/client`) are pre-existing and were not touched, so they are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. An empty file with no content to attribute. Its name does not match any agreed component. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test for the Mac-side e2e driver's package answers (`./e2e-runner`). No agreed component covers the e2e runner; it is harness tooling, not a component in `## Components`. Not attributed. |
| `server/fixtures/plan-replies/replies/*.json` (46 files) | Untracked JSON fixtures named by run id, plan and split. No agreed component owns fixtures. Contents not inspected. |
| `server/fixtures/red-tests/tests/*.json` (26 files) | Untracked JSON fixtures named by run id, task and attempt. No agreed component owns fixtures. Contents not inspected. |
| `reports/M51 series audit.md` | Untracked report document; not part of the system's components. |
| `reports/Model roles and upgrade options.md` | Untracked report document; not part of the system's components. |
| `reports/linkedin-graphic-src/` | Untracked directory of report assets; not part of the system's components. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Untracked report media; not part of the system's components. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes directory; not part of the system's components. |

## Claim vs Observation

- Architecture field claims C16. The diff contains C16 code (`server/src/jobs/jobs.ts` and three test files). Claim matches observation.
- C16 has no `### C16` entry under `## Components` in `architecture.md`. Its only agreed definition is D-M36-1 (architecture.md line 668), with location `server/src/jobs/`. The record uses that location for attribution.
- 81 of the 85 change-set paths are uncommitted (untracked). Those include the empty `server/src/jobs/orkerTurn.ts` and the e2e test file. They sit outside the milestone's commits and are listed under Unmapped.
- No component was observed in the diff that was not claimed.
