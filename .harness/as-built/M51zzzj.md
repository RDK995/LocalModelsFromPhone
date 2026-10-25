# As Built — M51zzzj

Baseline: 13c60c071fd46206f0b3362c764a18f5c5722ccd
Change source: git diff 13c60c071fd46206f0b3362c764a18f5c5722ccd HEAD (branch m51zzzj-delete-jobs-phone, HEAD 211cce0c), excluding `.harness/`. `git status --porcelain` (excluding `.harness/`) also shows three untracked root-level paths, recorded under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C4["C4 — Server HTTP layer (context, unchanged)"]
  C1 -->|"APIClient.deleteJob / deleteDeadJobs (via confirmDeleteJob, confirmDeleteDead)"| C2
  C2 -->|"POST /v1/jobs/{id}/delete, POST /v1/jobs/delete-dead"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | 8 — `mobile/src/app/jobs.tsx` (M), `mobile/src/app/job/[id].tsx` (M), `mobile/src/ui/jobDelete.ts` (A), `mobile/src/ui/jobDelete.test.ts` (A), `mobile/src/ui/confirmAlert.ts` (A), `mobile/src/app-routing/jobDelete.structure.test.ts` (A), `mobile/src/app-routing/jobsDeleteDead.structure.test.ts` (A), `mobile/src/app-routing/jobsScreens.structure.test.ts` (M) | Yes (`C1` in Architecture field) |
| C2 | App server client | 2 — `mobile/src/api/client.ts` (M), `mobile/src/api/clientJobDelete.test.ts` (A) | Yes (`C2` in Architecture field) |
| C4 | Server HTTP layer | 0 changed. Context only: `server/src/http/jobRoutes.ts` (routes at lines 232 and 256) is the target of C2's requests and is not in this change set | No (not in Architecture field) |

Note on C1: the job screens and `ui/` modules changed here are under `mobile/src/app/` and `mobile/src/ui/`. The architecture's C1 Location names `mobile/app/` and `mobile/src/ui/`; the `mobile/src/app/` path is not named in the architecture. Attribution is by responsibility (job screens and their UI logic).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Screen logic calls the typed API client for job delete (single and dead-batch) | `mobile/src/ui/jobDelete.ts:9` `import { ServerError, type APIClient } from "@/api/client";`; `jobDelete.ts:74` `client.deleteJob(jobId, true)` / `client.deleteJob(jobId)`; `jobDelete.ts:94` `client.deleteDeadJobs(filter, true)` / `client.deleteDeadJobs(filter)`; `mobile/src/app/job/[id].tsx:297` `confirmDeleteJob(askWithAlert("Delete"), clientRef.current, job.id)`; `mobile/src/app/jobs.tsx:142` `confirmDeleteDead(askWithAlert("Delete"), clientRef.current, filter)` |
| C2 | C4 (context) | HTTP POST requests for job delete and delete-dead | `mobile/src/api/client.ts` `deleteJob`: `this.jobCall("POST", \`/v1/jobs/${encodeURIComponent(id)}/delete\`, ...)`; `deleteDeadJobs`: `this.jobCall("POST", "/v1/jobs/delete-dead", ...)`. Matching route paths exist in `server/src/http/jobRoutes.ts:256` (`/v1/jobs/{id}/delete`) and `:232` (`/v1/jobs/delete-dead`). Server side not changed in this milestone. |

Not drawn: `mobile/src/app/job/[id].tsx` and `jobs.tsx` also import `@/api/expoFetchClient` and `@/ui/*` modules that were not changed in this milestone; those imports were pre-existing and are not part of this milestone's edges. `clientJobDelete.test.ts` imports `./client` (C2 internal).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (`git status --porcelain`), outside `mobile/` and `server/`; a report document. Not part of any component's code; not in the committed diff. |
| `reports/Model roles and upgrade options.md` | Untracked (`git status --porcelain`), outside `mobile/` and `server/`; a report document. Not part of any component's code; not in the committed diff. |
| `research_notes/Model roles and upgrade options/` | Untracked directory (`git status --porcelain`), research notes; not part of any component's code; not in the committed diff. |

## Claim vs Observation

- Claimed C1 and C2: both observed in the diff (see Components Observed).
- Observed C1 under the path `mobile/src/app/` (job screens) and `mobile/src/ui/` (`jobDelete.ts`, `confirmAlert.ts`); architecture C1 Location lists `mobile/app/` and `mobile/src/ui/`. Path difference only.
- Architecture C1 "Realises" line lists FR1, FR2, FR3, FR5, FR6, FR7, FR8, FR9, FR10, FR13, FR16, FR18, FR20, FR22; it does not list FR96. The milestone's code references FR96 in comments (`jobDelete.ts`, `client.ts` doc comments and test headers).
- Architecture C2 "Realises" line lists FR9, FR11, FR13, FR16, FR22, FR23; it does not list FR96. Same FR96 comment references in `client.ts`.
- No component observed in the diff was absent from the Architecture field.
