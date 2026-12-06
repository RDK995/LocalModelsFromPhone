# As Built — M51zo

Baseline: d5f9d304700d24155411edc1e5647a7468f5cc88
Change source: git diff d5f9d304700d24155411edc1e5647a7468f5cc88 HEAD (branch m51zo-phone-library-step, HEAD 5b742eb)

Uncommitted state: `git status --porcelain` shows only `?? .harness/evidence/M51zo-review.log` (harness record, excluded). No uncommitted source change.

Change set (excluding `.harness/`): 9 files modified, 0 added, 0 deleted, +257 / -6.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client"]
  C4["C4 — Server HTTP layer (test files only)"]
  C12["C12 — Web tools (test file only)"]
  C10["C10 — Tailscale Serve (existing, context)"]
  C1 -->|"allowLibraryStep / refuseLibraryStep via API client"| C2
  C2 -->|"HTTPS POST /v1/jobs/{id}/library-step/allow and /refuse"| C10
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/job/[id].tsx (modified); mobile/src/ui/jobsScreen.ts (modified); mobile/src/ui/jobsScreen.test.ts (modified); mobile/src/app-routing/jobsScreens.structure.test.ts (modified, see Unmapped note) | Yes (Architecture field) |
| C2 | App server client | mobile/src/api/client.ts (modified); mobile/src/api/client.test.ts (modified) | Yes (Architecture field) |
| C4 | Server HTTP layer | server/src/http/jobsRecord.test.ts (modified, test only); server/src/http/jobsSignOffApprove.test.ts (modified, test only) | No |
| C12 | Web tools | server/src/http/deepResearchUnreadable.test.ts (modified, test only) | No |

Notes on attribution:
- `mobile/src/app-routing/jobsScreens.structure.test.ts` sits outside the C1 Location paths (`mobile/app/`, `mobile/src/ui/`). It is attributed to C1 because its content asserts on `app/job/[id].tsx` screen structure.
- `server/src/http/deepResearchUnreadable.test.ts` lives under the C4 path but calls `createWebTools` and tests the read-page tool path, which is C12's responsibility. It is attributed to C12 by content.
- `server/src/http/jobsRecord.test.ts` and `server/src/http/jobsSignOffApprove.test.ts` are attributed to C4 by path only. Their change replaces fake-model reply fixtures for job flows. No non-test server source file changed in this range.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job screen calls allow/refuse for the library step through the API client it creates | `mobile/src/app/job/[id].tsx`: `import { createAPIClient } from "@/api/expoFetchClient"` (pre-existing import) and `runConfirmable((c) => allowLibraryStep(clientRef.current, job.id, c))` / `refuseLibraryStep(...)`; `mobile/src/ui/jobsScreen.ts`: `allowLibraryStep(client: Pick<APIClient, "allowLibraryStep">, ...)` calls `client.allowLibraryStep(jobId, confirm)` |
| C2 | C10 (context) | HTTPS POST to the server's library-step routes, through the configured base URL | `mobile/src/api/client.ts`: `this.jobCall("POST", \`/v1/jobs/${id}/library-step/allow\`, ...)` and `.../library-step/refuse`; `mobile/src/api/client.test.ts`: expects `${BASE_URL}/v1/jobs/j1/library-step/allow` and `/refuse` with method POST |

Context only (not crossed by this milestone's files): the routes are defined in the pre-existing, unchanged `server/src/http/jobRoutes.ts` at lines 239 (`/v1/jobs/{id}/library-step/allow`) and 247 (`/v1/jobs/{id}/library-step/refuse`). C10 → C4 is therefore not drawn as an edge of this milestone.

No edge observed between C4 and C12 or from the server test files to any other component. Intra-component calls (for example `[id].tsx` to `jobsScreen.ts`, both C1) are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All 9 changed files were attributed. Attribution of two test files to C4 and one to C12 rests on path and test content, as described under Components Observed. |

## Claim vs Observation

- Claimed C1 and C2: both present in the diff (C1 via screen, UI-logic and structure-test files; C2 via `client.ts` and its test). No mismatch.
- Observed C4 (test files only, no non-test source change) and C12 (one test file only): not in the Architecture field's claimed components. Recorded as observed; no claim says they were built or changed.
- Observed fact, not graded: the architecture's C1 and C2 `Realises` lists do not include FR84, which the library-step code in these files implements. Recorded for the reviewer's comparison only.
