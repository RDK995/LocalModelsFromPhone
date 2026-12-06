# As Built — M51zzzn

Baseline: 7bea88bd722d196851813009df575b6df33df9af
Change source: git diff 7bea88bd722d196851813009df575b6df33df9af HEAD (branch m51zzzn-new-job-uses-filter-project, HEAD 85bebf2b), plus git status --porcelain (untracked items listed under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C2["C2 — App server client (context, not in this milestone's diff)"]
  C1 -->|"createAPIClient() and getToken() imported by jobs.tsx; client imported by jobsLoadProjects.test.ts"| C2
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | mobile/src/app/jobs.tsx (M); mobile/src/ui/jobsProjectFilter.ts (M); mobile/src/ui/jobsProjectFilter.test.ts (M); mobile/src/ui/projectJobsRoute.ts (M); mobile/src/ui/projectJobsRoute.test.ts (M); mobile/src/ui/jobsLoadProjects.test.ts (M); mobile/src/ui/newJobUsesFilter.test.ts (A); mobile/src/app-routing/jobsNewJobFilter.structure.test.ts (A); mobile/src/app-routing/jobsProjectFilter.structure.test.ts (M); mobile/src/app-routing/projectToJobs.structure.test.ts (M) | Yes (C1 claimed). Jobs phone screens sit under C1's stated Location (`mobile/app/`, `mobile/src/ui/`) and are referenced by D-M49-1, which assigns phone job screens to C1/C2. |
| C2 | App server client (context) | none changed in this milestone; referenced only as an import target from C1 files (see Edges) | Yes (C2 claimed), but no file in the diff constitutes C2 |

Files attributed: 10 of 13 (10 in the committed diff, 3 untracked items from git status; see Unmapped Files).

No NEW-* component was identified. All changed files are phone-side jobs and project-filter UI or their tests, which fall under C1.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 | C2 | Job screen creates the app API client and reads the stored token before calling the server | `mobile/src/app/jobs.tsx:32` `import { createAPIClient } from "@/api/expoFetchClient";` (line 62 `useRef(createAPIClient())`); `mobile/src/app/jobs.tsx:31` `import { getToken } from "@/api/secureStoreToken";` (line 98 passes `getToken` to `loadProjectsWithToken`). Test edge: `mobile/src/ui/jobsLoadProjects.test.ts:9` `import { UnauthorizedError } from "@/api/client";`. The `getToken` helper lives under `mobile/src/api/`, so it is counted as C2 by location, not as C3. |

Note: neither import line was added or removed by this milestone (checked against `git diff -U0` for import and route lines). The edge is present in changed files but predates this milestone.

No edge to C3..C15 was observed in this milestone's files. The changed files contain no route strings (`/v1/...`) and no direct server calls.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md (untracked) | Untracked at repo root, not in the committed diff of this milestone. Not inspected for attribution. No agreed component's Location covers `reports/`. |
| reports/Model roles and upgrade options.md (untracked) | Same as above: untracked at repo root, not in the committed diff. Not inspected for attribution. |
| research_notes/Model roles and upgrade options/ (untracked directory) | Same as above: untracked directory at repo root, not in the committed diff. Not inspected for attribution. |

## Claim vs Observation

- C2 is claimed in the milestone's Architecture field but no file in the change set (`git diff 7bea88bd HEAD`, excluding `.harness/`) is under `mobile/src/api/` or otherwise constitutes C2. C2 appears here only as the target of C1's imports, which predate this milestone.
