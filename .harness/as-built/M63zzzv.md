# As Built — M63zzzv

Baseline: 62e3d530311ace3c0c66dd3208452af0b19e4db7
Change source: git diff 62e3d530311ace3c0c66dd3208452af0b19e4db7 HEAD (branch m63zzzv-checked-file-carried, HEAD 650b6bdab2825935b954fab16109e35e5be06bf7), plus `git status --porcelain` for uncommitted entries. `.harness/` excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, not touched)"]
  C16 -->|"job-API test drives createServer and /v1/jobs routes"| C4
```

Notes on the diagram: C16 is the only component whose files this milestone changed. Every production change (planAccept.ts, settledCommandScenarios.ts) and every new test file other than the job-API test stays inside C16. The only boundary crossing is the job-API test calling into C4's `createServer`. No production code of C4 changed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/planAccept.ts` (M), `server/src/jobs/settledCommandScenarios.ts` (M), `server/src/jobs/taskPlanCheckedFiles.test.ts` (A), `server/src/jobs/planAcceptCheckedFilesReplay.test.ts` (A), `server/src/http/jobsPlanCheckedFiles.test.ts` (A; sits in C4's folder but drives the job plan reply through the job routes, so attributed to C16 by subject) | Yes (Architecture field: C16) |
| C4 | Server HTTP layer (context only) | none changed | No (not in the Architecture field; appears only as the target of the job-API test's calls) |

Attribution basis for C16: D-M36-1 in `.harness/architecture.md` (line 668) gives C16 the location `server/src/jobs/` and the responsibility for the job lifecycle. The `## Components` section of `architecture.md` does not contain a C16 entry (it ends at C15); see Claim vs Observation.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsPlanCheckedFiles.test.ts`) | C4 | Test calls `createServer` and HTTP routes `POST /v1/jobs`, `GET /v1/jobs/{id}`, `POST /v1/jobs/{id}/approve`, `POST /v1/jobs/{id}/stop` | `jobsPlanCheckedFiles.test.ts` line 5 (`import { createServer, ... } from "./server"`), line 48 (`createServer({`), lines 66, 86, 89, 91 (`api.get`/`api.post` on those routes) |

Intra-component dependencies (not boundary crossings, not counted above, listed for traceability):
- `server/src/jobs/planAccept.ts` line 12 imports `checkedFilePaths` from `./settledCommandScenarios`, and `settledCommandScenarios.ts` line 1 imports types from `./scenarios`.
- `server/src/jobs/planAcceptCheckedFilesReplay.test.ts` imports `./planAccept`, `./planReplay`, `./allowList`, `./createProject` (all C16 paths).
- `server/src/jobs/taskPlanCheckedFiles.test.ts` imports `./planAccept` and `./settledCommandScenarios` (C16 paths).
- `server/src/jobs/planAcceptCheckedFilesReplay.test.ts` reads the existing fixture `server/fixtures/plan-replies/replies/2026-11-10T07-02-53-766Z-j39xin__e090e5e9__plan-1.json`; that fixture is not in this milestone's change set (already tracked at baseline).

Edge count (boundary crossings): 1.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`). File mtime 2026-10-24, before the Baseline commit (2026-11-10T07:27:50Z), so not created by this milestone's commits. A report document, not system code. |
| `reports/Model roles and upgrade options.md` | Untracked. Same mtime (2026-10-24), predates Baseline. A report document, not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked directory. Same mtime (2026-10-24), predates Baseline. Research notes, not system code. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. File mtime 2026-11-07 17:20, before Baseline. Its header cites M63zx / FR144 / AC142, another milestone. It tests the end-to-end runner's package-request answering, which no agreed component (C1–C15) or C16's written responsibility covers. Not attributed. |

Change set size: 5 committed files plus 4 untracked entries = 9. Attributed: 5 of 9. Unmapped: 4.

## Claim vs Observation

- Claimed C16 (Architecture field): observed. The diff contains C16 files (see Components Observed).
- Observed C4: not claimed. It appears only as the target of the job-API test's calls; no C4 file changed.
- C16 is not listed in the `## Components` section of `.harness/architecture.md`, which defines C1–C15 only. Its definition is in D-M36-1 (line 668), with location `server/src/jobs/`.
- Four untracked entries in the working tree are not part of the milestone's commits (see Unmapped Files).
