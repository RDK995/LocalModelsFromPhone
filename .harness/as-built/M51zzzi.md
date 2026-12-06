# As Built — M51zzzi

Baseline: b3d49a9f6d7122a2a09bf873808cebb5c19ed375
Change source: git diff b3d49a9f6d7122a2a09bf873808cebb5c19ed375 HEAD (branch m51zzzi-delete-jobs-server), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (D-M36-1)"]
  NEWSHARED["NEW-shared-api-types (unplanned)"]
  C4 -->|"service.delete / service.deleteDead / list filter; JobError, ReplyInProgressError"| C16
  C4 -->|"import type JobLiveWords from @shared/api (pre-existing line)"| NEWSHARED
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (modified: adds `POST /v1/jobs/{id}/delete`, `POST /v1/jobs/delete-dead`, `410 job_deleted` on `GET /v1/jobs/{id}`, `?project=` filter and deleted-hiding on `GET /v1/jobs`) | Yes (claimed as `C4`) |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified: `JobService.delete`, `JobService.deleteDead`), `server/src/jobs/jobStore.ts` (modified: `Job.deleted_at?: string`), `server/src/http/jobsDelete.test.ts` (added: 12 tests in three describes exercising the delete routes and the C16 lifecycle) | Yes (claimed as `C16`) |
| NEW-shared-api-types | Wire types shared by server and phone | `shared/api.ts` (modified: `JobView.deleted_at?`, `JobsListResponse` comment, new `DeleteDeadJobsResponse {deleted, ids}`) | No |

Attribution basis:
- `jobRoutes.ts` sits under C4's Location (`server/src/http/`) and holds the HTTP route surface and request parsing for the new routes. Per D-M36-1, C4 exposes routes from separate route files and C16 owns the job lifecycle behind them, so the route file is C4 and the lifecycle logic is C16.
- `jobsDelete.test.ts` lives under C4's directory but its three describes ("delete a job", "delete all dead jobs", "delete refuses a job that has started work") test C16 lifecycle through `createServer`. Attributed to C16.
- `shared/api.ts` is described in the architecture's Repo layout as the shared API types directory, not as a numbered component. No agreed `C<n>` holds it, so it is provisional `NEW-shared-api-types`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | New route handlers call `JobService.delete(id, confirm_reply)` and `JobService.deleteDead(project, confirm_reply)`; GET `/v1/jobs` calls `service.list()` and filters on `deleted_at` and `project`; error mapping uses `JobError` and `ReplyInProgressError` | `server/src/http/jobRoutes.ts:5` (`import { JobError, JobService, ReplyInProgressError, ... } from "../jobs/jobs"`); call sites `service.delete(params.id, body.confirm_reply)` and `service.deleteDead(...)` in the added `/v1/jobs/{id}/delete` and `/v1/jobs/delete-dead` handlers; `service.list().filter((job) => !job.deleted_at && ...)` in GET `/v1/jobs` |
| C4 | NEW-shared-api-types | Type import of `JobLiveWords` from `@shared/api`. This import line is pre-existing and not changed in this milestone. The new `DeleteDeadJobsResponse` type is not imported by any changed code. | `server/src/http/jobRoutes.ts:12` (`import type { JobLiveWords } from "@shared/api";`) |

Not drawn:
- No edge to C1 or C2 (phone). No file under `mobile/` is in the change set, so no phone-side call to the new routes is observed.
- C4 wiring into `buildJobRoutes` (`server/src/http/server.ts:26` and `:752`) is pre-existing and not changed by this diff.
- C16 internal calls (`this.cancel`, `this.throwAway`, `this.save` inside `jobs.ts`) are within one component and are not drawn.
- `jobs.ts` imports from C6 (`../generations/manager`) and C7 (`../ollama/client`) are pre-existing and not changed by this diff; they are not drawn as milestone edges.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked, outside `.harness/`, not in the committed range. A markdown report; it is not code that constitutes any component's responsibility. Its origin and relation to M51zzzi are not established by the repository. |
| `reports/Model roles and upgrade options.md` | Untracked, outside `.harness/`, not in the committed range. A markdown report; not component code. Relation to M51zzzi not established by the repository. |
| `research_notes/Model roles and upgrade options/` | Untracked directory, outside `.harness/`, not in the committed range. Research notes; contents not inspected. Relation to M51zzzi not established by the repository. |

Note: `git status --porcelain` also lists `.harness/evidence/M51zzzi-review.log`. It is under `.harness/` and excluded from the change set by rule.

## Claim vs Observation

- `NEW-shared-api-types` (`shared/api.ts`) was observed in the milestone diff and is not in the Claimed Components list (`C4, C16`).
- Claimed `C4` is observed (`server/src/http/jobRoutes.ts`, attribution basis above).
- Claimed `C16` is observed (`server/src/jobs/jobs.ts`, `server/src/jobs/jobStore.ts`, `server/src/http/jobsDelete.test.ts`).
- No claimed component is absent from the diff.
