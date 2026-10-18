# As Built — M51zk

Baseline: 9c22a957af4c82042b904c50b45d65401f9c03ec
Change source: git diff 9c22a957af4c82042b904c50b45d65401f9c03ec HEAD (branch m51zk-library-step-replacement-request, HEAD c162fba)

`git status --porcelain` was clean at recording time; no uncommitted work.

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (D-M36-1)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  NEWSHARED["NEW-shared-api-types (unplanned)"]
  C4 -->|"JobService, JobError, ReplyInProgressError, Job, listProjects (imports)"| C16
  C4 -->|"type OllamaChatClient (import, pre-existing)"| C6
  C16 -->|"type OllamaChatClient (import, pre-existing)"| C6
  C16 -->|"OllamaChatRequest / OllamaChatResponse types (import, pre-existing)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (M), `server/src/http/jobsLibraryStepRequest.test.ts` (A) | Yes (Architecture field) |
| C16 | Jobs and projects (D-M36-1) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/jobQueue.ts` (M), `server/src/jobs/jobStore.ts` (M), `server/src/jobs/stepDefinitions.ts` (M), `server/src/jobs/libraryStepReplacement.ts` (A), `server/src/jobs/libraryStepReplacement.test.ts` (A) | Yes (Architecture field) |
| NEW-shared-api-types | Shared API wire types (provisional) | `shared/api.ts` (M) | No |

Notes on attribution:
- C16 is defined in `.harness/architecture.md` under `### D-M36-1`, not as a `### C16` heading in `## Components`. It is treated as agreed because the milestone's Architecture field and D-M36-1 both name it.
- `shared/api.ts` is named in the architecture only as the repo-layout location for "API types, imported by both" (Repo layout decision row). It is not a numbered component, so it is recorded as a provisional new component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Job service, job errors, job types, project listing (imports); new routes `POST /v1/jobs/{id}/library-step/allow` and `POST /v1/jobs/{id}/library-step/refuse` | `server/src/http/jobRoutes.ts:5` `import { JobError, JobService, ReplyInProgressError, ... } from "../jobs/jobs"`; `jobRoutes.ts:9` `import { listProjects, ... } from "../jobs/projects"`; route paths added in `jobRoutes.ts` (diff `+ path: "/v1/jobs/{id}/library-step/allow"`, `+ path: "/v1/jobs/{id}/library-step/refuse"`) |
| C4 | C16 | Test calls into job service and project creation | `server/src/http/jobsLibraryStepRequest.test.ts` imports `createServer` from `./server` and `createProject` from `../jobs/createProject`; calls `POST /v1/jobs`, `/approve`, `/library-step/refuse`, `/library-step/allow` |
| C4 | C6 | Type-only import (pre-existing line, file touched by milestone) | `server/src/http/jobRoutes.ts:10` `import type { OllamaChatClient } from "../generations/manager"` |
| C16 | C6 | Type-only import (pre-existing line, file touched by milestone) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager"` |
| C16 | C7 | Type-only import of request/response shapes (pre-existing lines, files touched by milestone) | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`; `server/src/jobs/stepDefinitions.ts:10` `import type { OllamaChatRequest } from "../ollama/client"` |

Internal C16 edges (not drawn as boundary crossings): `server/src/jobs/jobs.ts:22` imports `isLibraryStepRequest`, `validateLibraryStepRequest` from `./libraryStepReplacement`; `jobs.ts:14` imports the new `LibraryStepRequest` type from `./jobStore`; `jobQueue.ts:7` and `jobStore.ts` import their existing siblings.

No import or request from C16 or C4 into `shared/api.ts` was cited in the diff, so no edge to NEW-shared-api-types is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed `C4`: observed (`server/src/http/jobRoutes.ts`, `server/src/http/jobsLibraryStepRequest.test.ts`).
- Claimed `C16`: observed (seven files under `server/src/jobs/`, see Components Observed).
- Observed `NEW-shared-api-types` (`shared/api.ts`): not claimed by the milestone's Architecture field.
- Observed no other new component.
