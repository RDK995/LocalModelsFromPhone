# As Built — M63zzzzzzt

Baseline: 47e713e132dc7d302e87b6e8eaf6e54bf82fb9c2
Change source: git diff 47e713e132dc7d302e87b6e8eaf6e54bf82fb9c2 HEAD (branch m63zzzzzzt-carry-on-route; milestone commits 4982ccf8, 31b7abeb, d27813f3), plus git status --porcelain (uncommitted, non-.harness paths)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects"]
  NEW1["NEW-shared-wire-types (unplanned)"]
  C9["C9 — Mac ops tooling (test tooling, uncommitted)"]
  C4 -->|"POST /v1/jobs/{id}/carry-on calls JobService.carryOn(id, confirm)"| C16
  C4 -->|"test: imports createProject, WAITING_FOR_VALUES, TaskLimits"| C16
  C4 -->|"type imports from @shared/api (pre-existing, context)"| NEW1
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (modified), `server/src/http/jobsCarryOn.test.ts` (added) | Yes |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified), `server/src/jobs/jobStore.ts` (modified) | Yes |
| NEW-shared-wire-types | Provisional: TypeScript declarations of the HTTP wire shapes shared by server and phone | `shared/api.ts` (modified) | No |
| C9 | Mac ops tooling (test tooling role, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in the milestone commits) | No |

Notes on the table:
- C16 has no entry under `## Components` in `architecture.md`; its location (`server/src/jobs/`) and responsibility are set by deviation D-M36-1.
- `NEW-shared-wire-types` is provisional. `architecture.md` names `shared/` as the repo layout for API types and says the job wire shapes are declared there (D-M49-1), but no agreed `C<n>` holds it.
- The diff adds `WaitingFor`, `WAITING_FOR_VALUES` and the `no_answer` decision kind to `shared/api.ts` and `jobStore.ts`; the server-side `Job` type in `jobStore.ts` is the one that changed `waiting_for`'s type.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (`server/src/http/jobRoutes.ts`) | C16 (`server/src/jobs/jobs.ts`) | New route `POST /v1/jobs/{id}/carry-on` calls `service.carryOn(params.id, confirm)` on a `JobService` | `jobRoutes.ts` added block: `path: "/v1/jobs/{id}/carry-on"`, `return decide(() => service.carryOn(params.id, confirm));`; `JobService` imported on line 5 (`from "../jobs/jobs"`), pre-existing import |
| C4 (`server/src/http/jobsCarryOn.test.ts`) | C16 (`server/src/jobs/createProject.ts`, `jobs.ts`, `jobStore.ts`) | Test-only: creates a project, reads the `TaskLimits` type and `WAITING_FOR_VALUES` | `jobsCarryOn.test.ts` imports: `from "../jobs/createProject"`, `import type { TaskLimits } from "../jobs/jobs"`, `import { WAITING_FOR_VALUES, type WaitingFor } from "../jobs/jobStore"` |
| C4 (`server/src/http/jobRoutes.ts`) | NEW-shared-wire-types (`shared/api.ts`) | Type-only import of wire shapes; pre-existing, present in the changed file, not changed by this diff (context only) | `jobRoutes.ts` line 16: `import type { JobChangedFilesResponse, JobFileView, JobLiveWords } from "@shared/api";` |

No edge drawn for:
- `server/scripts/e2e-runner-package.test.ts` to C4: it stands up its own stub HTTP server on a loopback port and imports only `./e2e-runner` (not in the change set). It makes no request to the real C4.
- `jobs.ts` to `shared/api.ts`: no import of `shared/api` in `jobs.ts`, `jobStore.ts` or `jobRoutes.ts` other than the one above.
- Any phone component (C1, C2) to the new route: no file under `mobile/` is in the change set, so no caller of `carry-on` is observed.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. No content, so no responsibility to attribute. Not in any milestone commit. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` | Untracked documents and media under `reports/`. Not system code, not in any milestone commit. |
| `research_notes/Model roles and upgrade options/` (untracked tree) | Untracked research notes. Not system code, not in any milestone commit. |
| `server/fixtures/plan-replies/replies/*.json` (untracked) | Recorded plan-reply fixtures from earlier e2e runs (file dates 2026-11-11 to 2026-11-18). Test data, not any agreed component's responsibility, not in any milestone commit. |
| `server/fixtures/red-tests/tests/*.json` (untracked) | Recorded red-test fixtures from earlier e2e runs (file dates 2026-11-11 to 2026-11-18). Test data, not in any milestone commit. |

Totals: change set is 5 committed paths (A/M) plus 120 untracked paths from `git status --porcelain --untracked-files=all`, excluding `.harness/`. Tracked files with uncommitted modifications outside `.harness/`: none. Attributed: 6 of 125 (5 committed, 1 untracked). Unmapped: 119 untracked paths, grouped above.

## Claim vs Observation

- `C4`: claimed, observed. Both observed files are in the claimed location.
- `C16`: claimed, observed. Both observed files are in `server/src/jobs/`, the location set by D-M36-1.
- Observed but not claimed: `NEW-shared-wire-types` (`shared/api.ts`, committed in the milestone range). Its responsibility is not an agreed component.
- Observed but not claimed: `C9` (test tooling in `server/scripts/`). The file is untracked, so it is not in the milestone commits. It is included because it is in the change set.
- Claimed but not observed: none.
- Uncommitted work exists: 120 untracked non-`.harness` paths, listed under Unmapped Files. Note also that `server/src/jobs/orkerTurn.ts` is a zero-byte untracked file.
