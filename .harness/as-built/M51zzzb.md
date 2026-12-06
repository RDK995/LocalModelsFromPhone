# As Built — M51zzzb

Baseline: f0e8405812a12e1a985f3d00c1539bfc5573f1ae
Change source: git diff f0e8405812a12e1a985f3d00c1539bfc5573f1ae HEAD (branch m51zzzb-project-tap-opens-jobs), plus git status --porcelain for uncommitted work. `.harness/` excluded.

## Diagram

```mermaid
flowchart TD
  C1["C1 — Phone screens"]
  C1 -->|"projects.tsx router.push to /jobs with project param, read by jobs.tsx (in-app route, intra-C1)"| C1
```

No cross-component edge was observed. The only boundary-like link is intra-C1 and is shown as the self-loop above.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C1 | Phone screens | `mobile/src/app/projects.tsx` (M), `mobile/src/app/jobs.tsx` (M), `mobile/src/ui/projectJobsRoute.ts` (A), `mobile/src/app-routing/projectToJobs.structure.test.ts` (A), `mobile/src/ui/projectJobsRoute.test.ts` (A) | Yes |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C1 (projects.tsx) | C1 (jobs.tsx) | Expo router push to `/jobs` with `{ project: name }` | `mobile/src/app/projects.tsx`: `onPress={() => router.push(jobsRouteForProject(item.name))}`; `mobile/src/ui/projectJobsRoute.ts`: `jobsRouteForProject` returns `{ pathname: "/jobs", params: { project } }` |
| C1 (jobs.tsx) | C1 (projectJobsRoute.ts) | Import of pure helpers | `mobile/src/app/jobs.tsx`: `import { filterFromJobsParam, newJobProjectFromRoute } from "@/ui/projectJobsRoute";` |
| C1 (projects.tsx) | C1 (projectJobsRoute.ts) | Import of `jobsRouteForProject` | `mobile/src/app/projects.tsx`: `import { jobsRouteForProject } from "@/ui/projectJobsRoute";` |
| C1 (projectJobsRoute.ts) | C1 (jobsProjectFilter.ts, pre-existing, not in this diff) | Import of `ALL_PROJECTS`, `newJobProjectAfterFilter`, `ProjectFilter` | `mobile/src/ui/projectJobsRoute.ts`: `import { ALL_PROJECTS, newJobProjectAfterFilter, type ProjectFilter } from "@/ui/jobsProjectFilter";` |
| C1 (projectJobsRoute.ts) | `@shared/api` (not a listed component; type-only) | `Project` type | `mobile/src/ui/projectJobsRoute.ts`: `import type { Project } from "@shared/api";` |

Cross-component edges (to C2, C3, C4 and beyond): none in this change set. The change set makes no HTTP call, storage call or server route reference. `jobs.tsx` continues to use pre-existing C2 calls (via `createAPIClient()`), which are not changed by this diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked (git status `??`). A documentation report outside `.harness/`; not system code, no agreed component holds it. |
| `reports/Model roles and upgrade options.md` | Untracked (git status `??`). A documentation report; not system code, no agreed component holds it. |
| `research_notes/Model roles and upgrade options/` | Untracked (git status `??`). A directory of research notes; not system code, no agreed component holds it. |

Committed change set: 5 files, all attributed to C1. Git status also showed the three untracked paths above. The `.harness/evidence/M51zzzb-review.log` untracked file is harness record and is excluded.

## Claim vs Observation

- Claimed `C1`. Observed `C1` in the diff (all five committed files). No component was observed that was not claimed. No claimed component was missing from the diff.
- Location note: the Location line for C1 names `mobile/app/` and `mobile/src/ui/`. Two of the five committed files sit under `mobile/src/app/` (`projects.tsx`, `jobs.tsx`) and one under `mobile/src/app-routing/` (`projectToJobs.structure.test.ts`). `projectJobsRoute.ts` and its test are under `mobile/src/ui/`, which matches the Location line.
- No new component (`NEW-*`) was observed.
