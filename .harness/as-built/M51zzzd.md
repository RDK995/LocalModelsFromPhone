# As Built — M51zzzd

Baseline: 0594f48a48db97767b30f6c065f04c08219b8528
Change source: git diff 0594f48a48db97767b30f6c065f04c08219b8528 HEAD (branch m51zzzd-jobs-token-before-projects)

Uncommitted at record time (`git status --porcelain`, excluding `.harness/`): none from this milestone. Untracked items present and not part of the milestone: `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, pre-existing)"]
  C3["C3 — Phone storage (context, pre-existing; token reader lives at mobile/src/api/secureStoreToken.ts)"]
  C1 -->|"createAPIClient, APIClient type, ServerError, listProjects/setToken"| C2
  C1 -->|"getToken() read of bearer token"| C3
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/jobs.tsx (M); mobile/src/ui/jobsScreen.ts (M); mobile/src/ui/jobsLoadProjects.test.ts (A); mobile/src/app-routing/jobsLoadProjects.structure.test.ts (A) | Yes |

Context only (not changed in this milestone, crossed into by the change): C2, C3.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | `createAPIClient` factory and `listProjects()` / `setToken()` calls on the client, `APIClient` type and `ServerError` class | `mobile/src/app/jobs.tsx` line 29 `import { createAPIClient } from "@/api/expoFetchClient";`; `mobile/src/ui/jobsScreen.ts` lines 18-19 `import type { APIClient } from "@/api/client";` and `import { ServerError } from "@/api/client";`; `loadProjectsWithToken` calls `client.setToken(token)` and `client.listProjects()` (jobsScreen.ts, added) |
| C1 | C3 | Read of the stored bearer token before the project list is requested | `mobile/src/app/jobs.tsx` line 28 `import { getToken } from "@/api/secureStoreToken";` and `loadProjectsWithToken(client, getToken)` call in the focus effect. Note: the imported module sits under `mobile/src/api/`, not C3's stated `mobile/src/store/`; attribution of that module to C3 is from its responsibility (bearer token on the phone), not its path. |

No new edge to any server component (C4 and below) is in the diff; the Mac-side request is made through C2's `listProjects`, which is pre-existing code.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

No mismatch.

Claimed: C1 (only). Observed: C1 (all four changed files sit under `mobile/src/app/` or `mobile/src/ui/`, and their content is the Jobs screen and its project-list loading). No unclaimed component observed in the change set.
