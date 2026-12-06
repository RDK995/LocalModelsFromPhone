# As Built — M51zzzl

Baseline: 158bd9bb5ec0d5b263a98eea2e2efd3c8f8d47b7
Change source: git diff 158bd9bb5ec0d5b263a98eea2e2efd3c8f8d47b7 HEAD (branch m51zzzl-files-changed-phone; 5 commits, 7 files; `.harness/` excluded). `git status --porcelain` also shows three untracked paths outside `.harness/` (see Unmapped Files).

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C3["C3 — Phone storage (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C1 -->|"imports APIClient, ServerError, createAPIClient (loadJobFiles / loadJobFile)"| C2
  C1 -->|"imports getToken (bearer token read)"| C3
  C2 -->|"GET /v1/jobs/{id}/files"| C4
  C2 -->|"GET /v1/jobs/{id}/file?path="| C4
```

C3 and C4 are pre-existing components this milestone's code crosses into; they are context, not observed as changed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (M), `mobile/src/app/job-files/[id].tsx` (A), `mobile/src/ui/jobChangedFiles.ts` (A), `mobile/src/ui/jobChangedFiles.test.ts` (A), `mobile/src/app-routing/jobFiles.structure.test.ts` (A) | Yes |
| C2 | App server client | `mobile/src/api/client.ts` (M), `mobile/src/api/clientJobFiles.test.ts` (A) | Yes |
| C3 | Phone storage (context) | not changed; `mobile/src/api/secureStoreToken.ts` read by the new screen | Not claimed by M51zzzl; context only |
| C4 | Server HTTP layer (context) | not changed; route `/v1/jobs/{id}/files` and `/v1/jobs/{id}/file` already defined at baseline in `server/src/http/jobRoutes.ts` (lines 194, 208) | Not claimed by M51zzzl; context only |

No new (`NEW-*`) component: every changed file's responsibility (phone screens for the Files changed button and list/whole-file view, phone API calls for the two routes) is held by C1 or C2 as written in the architecture's responsibilities.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Typed API client calls `getJobFiles`, `getJobFile`; `ServerError` class for refusal words; `createAPIClient` factory | `mobile/src/ui/jobChangedFiles.ts` line 8 `import { ServerError, type APIClient } from "@/api/client";`; `mobile/src/app/job-files/[id].tsx` line 13 `import { createAPIClient } from "@/api/expoFetchClient";` and `loadJobFiles(clientRef.current, …)` / `loadJobFile(…)` calls |
| C1 | C3 | Bearer token read from phone secure store before each call | `mobile/src/app/job-files/[id].tsx` line 12 `import { getToken } from "@/api/secureStoreToken";`, `await getToken()` in the load effect and in `openFile` |
| C2 | C4 | HTTP GET of the changed-file list | `mobile/src/api/client.ts` `getJobFiles`: `` `/v1/jobs/${encodeURIComponent(id)}/files` ``; server route at baseline `server/src/http/jobRoutes.ts:194` `path: "/v1/jobs/{id}/files"` |
| C2 | C4 | HTTP GET of one whole changed file, path url-encoded in query | `mobile/src/api/client.ts` `getJobFile`: `` `/v1/jobs/${encodeURIComponent(id)}/file?path=${encodeURIComponent(path)}` ``; server route at baseline `server/src/http/jobRoutes.ts:208` `path: "/v1/jobs/{id}/file"` |

Not drawn as a boundary edge: `mobile/src/app/job/[id].tsx` → `/job-files/${job.id}` via `router.push` (expo-router navigation inside C1). The shared wire types `JobChangedFilesResponse` / `JobFileView` come from `shared/api.ts`, which is a contract module at baseline and not an agreed component; it is imported, not drawn.

Edge count (boundary crossings): 4.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked on the working tree; a report file outside the system's source, not part of the committed milestone change set. Shown by `git status --porcelain`; not attributed to any component. |
| `reports/Model roles and upgrade options.md` | Untracked on the working tree; a report file outside the system's source. Not attributed to any component. |
| `research_notes/Model roles and upgrade options/` | Untracked directory on the working tree; research notes outside the system's source. Not attributed to any component. |

## Claim vs Observation

- Claimed C1 and C2: both observed in the diff. Observed C1 and C2: both claimed.
- C1 `Location` in `architecture.md` reads `mobile/app/` (expo-router routes). The routes this milestone changes are under `mobile/src/app/` (the same path as the baseline `job/[id].tsx`). The layout the architecture names does not match the path the code uses.
- C1 and C2 `Realises` lists in `architecture.md` do not name FR97, which this milestone's commits and tests cite (`M51zzzl-AC1`, `M51zzzl-AC2`, FR97).
