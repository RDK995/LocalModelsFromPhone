# As Built — M51zzzg

Baseline: 4f90ba3ab348adbc7a62b3f786b29fbf2cb68570
Change source: git diff 4f90ba3ab348adbc7a62b3f786b29fbf2cb68570 HEAD (branch m51zzzg-job-progress-popup, HEAD a7e83b1a)

Note on `git status --porcelain`: three untracked entries at the repository root, outside `.harness/`: `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`. They are recorded under Unmapped Files and are not part of the commit-based change set.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C4["C4 — Server HTTP layer (context; test file only in this milestone)"]
  C16["C16 — Jobs and projects (context, server side, baseline)"]
  NEW1["NEW-shared-api-types (unplanned; shared wire types)"]
  C1 -->|"createLiveWordsPoller calls client.getJobLive; state line and pop-up in job/[id].tsx"| C2
  C1 -->|"import type JobLiveWords, JobState"| NEW1
  C2 -->|"GET /v1/jobs/{id}/live (new call)"| C4
  C2 -->|"GET /v1/jobs/{id} (existing call, commentary reads record)"| C4
  C4 -->|"test imports createProject"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (M); `mobile/src/ui/jobProgress.ts` (A); `mobile/src/ui/jobProgress.test.ts` (A); `mobile/src/ui/jobProgressPopup.ts` (A); `mobile/src/ui/jobProgressPopup.test.ts` (A); `mobile/src/ui/jobLiveWindow.ts` (A); `mobile/src/ui/jobLiveWindow.test.ts` (A); `mobile/src/app-routing/jobProgressPopup.structure.test.ts` (A, reads the job route file as a structure test) | Yes |
| C2 | App server client | `mobile/src/api/client.ts` (M, adds `getJobLive`) | Yes |
| C4 | Server HTTP layer | `server/src/http/jobsProgressFields.test.ts` (A, test only; no non-test server file changed) | No |
| NEW-shared-api-types | Shared wire types (`shared/`) | `shared/api.ts` (M, adds `JobLiveWords` and related wire type) | No |

Pre-existing components shown as context only: C16 (`server/src/jobs/`, location named in D-M36-1 in Deviations, not in the Components section); the live route itself, `server/src/http/jobRoutes.ts` line 165 (`/v1/jobs/{id}/live`), is in the baseline and not in this milestone's change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Phone job screen obtains live words through the API client | `mobile/src/app/job/[id].tsx` imports `createAPIClient` from `@/api/expoFetchClient`; the live-words poller `load` calls `client.getJobLive(String(id))` |
| C2 | C4 | HTTP `GET /v1/jobs/{id}/live` (new call) | `mobile/src/api/client.ts` line 518: `this.jobCall("GET", \`/v1/jobs/${encodeURIComponent(id)}/live\`, "get live words")`; server route at baseline `server/src/http/jobRoutes.ts` line 165 |
| C2 | C4 | HTTP `GET /v1/jobs/{id}` (existing call; the progress commentary reads the record this returns; not changed here) | `mobile/src/api/client.ts` line 513; `server/src/http/jobsProgressFields.test.ts` line 55 fetches `/v1/jobs/${created.id}` |
| C1 | NEW-shared-api-types | Compile-time wire types | `mobile/src/ui/jobLiveWindow.ts` line 7 and `mobile/src/ui/jobLiveWindow.test.ts` line 6 import `type { JobLiveWords, JobView }` from `@shared/api`; `mobile/src/ui/jobProgress.ts` line 7 imports `type { JobState, JobView }` from `@shared/api` |
| C4 (test) | C16 | Server test imports the project-creation module to set up a job's project | `server/src/http/jobsProgressFields.test.ts` line 6: `import { createProject } from "../jobs/createProject"` |

Intra-C1 imports (for example `jobProgressPopup.ts` importing `progressButtonShown` from `./jobProgress`) are not drawn as edges.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked, root) | Untracked report document, not system code; not part of the commit-based change set and not a responsibility of any component |
| `reports/Model roles and upgrade options.md` (untracked, root) | Untracked report document, not system code; not part of the commit-based change set and not a responsibility of any component |
| `research_notes/Model roles and upgrade options/` (untracked, root) | Untracked research notes directory, not system code; not part of the commit-based change set and not a responsibility of any component |

## Claim vs Observation

- Claimed C1 and C2: both observed in the diff (see Components Observed).
- Observed C4 (`server/src/http/jobsProgressFields.test.ts`, test file only): not in Claimed Components.
- Observed NEW-shared-api-types (`shared/api.ts`): not in Claimed Components and not a numbered component in the Components section of `architecture.md`; `shared/` is described in Technology Choices (line 310) as the place for API types.
