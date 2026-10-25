# As Built — M51zzzk

Baseline: a2b25e4a0808b8bb2f948480cdea0ed56ab67a77
Change source: git diff a2b25e4a0808b8bb2f948480cdea0ed56ab67a77 HEAD (branch m51zzzk-changed-files-server; `git status --porcelain` outside `.harness/` shows only owner files `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `research_notes/Model roles and upgrade options/`, which are not part of the milestone and are excluded)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4 -->|"JobService.changedFiles(id) and listProjects / readProjectsConfig imports; GET /v1/jobs/{id}/files, GET /v1/jobs/{id}/file"| C16
  C4 -->|"test-only imports: createProject, JobStore, captureSignOff"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/http/jobRoutes.ts` (M); `server/src/http/jobsChangedFiles.test.ts` (A); `server/src/http/jobsChangedFilesApproved.test.ts` (A); `shared/api.ts` (M, see note) | Yes (Architecture field: "C4, C16") |
| C16 | Jobs and projects | `server/src/jobs/changedFiles.ts` (A); `server/src/jobs/jobs.ts` (M) | Yes (Architecture field: "C16"). Note: `## Components` in `architecture.md` has no `### C16` heading; C16 is defined only in `D-M36-1`, whose Location is `server/src/jobs/`. |

Note on `shared/api.ts`: attributed to C4 because it declares the wire types of the `/v1/jobs/{id}/files` and `/v1/jobs/{id}/file` routes. `D-M36-1` says "the job wire shapes the phone reads are declared in `shared/api.ts`", so C16 is an equally plausible owner. Attribution is C4 by route contract, not confirmed by the architecture text.

No `NEW-*` component was observed. The FR97 changed-file reading (`changedFiles.ts`) sits inside the responsibility "job lifecycle" that `D-M36-1` gives C16 (later milestones).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Route handlers call `JobService.changedFiles(id)` and `JobService` / `listProjects` / `readProjectsConfig`; routes `GET /v1/jobs/{id}/files` and `GET /v1/jobs/{id}/file?path=` | `server/src/http/jobRoutes.ts` line 5 `import { JobError, JobService, ... } from "../jobs/jobs"`; line 9 `import { listProjects, readProjectsConfig } from "../jobs/projects"`; route `path: "/v1/jobs/{id}/files"` calling `service.changedFiles(params.id)`; route `path: "/v1/jobs/{id}/file"` |
| C4 (tests) | C16 | Test-only imports of C16 modules to set up jobs and sign-off | `server/src/http/jobsChangedFiles.test.ts` lines 6-8 (`../jobs/createProject`, `../jobs/jobStore`, `../jobs/signOff`); `server/src/http/jobsChangedFilesApproved.test.ts` lines 6-8 (same three imports) |

Internal to C16 (not a boundary crossing, listed for completeness): `server/src/jobs/jobs.ts` line 40 `import { listChangedFiles, resolveCommit, wholeFile, ... } from "./changedFiles"`.

External, not a component (not drawn): `server/src/jobs/changedFiles.ts` line 38 `Bun.spawn(["git", ...args], ...)` runs `git` in the job worktree or project folder.

Pre-existing edges that this milestone's code also uses are not re-counted as new: `jobRoutes.ts` already imported `../jobs/jobs` before this milestone (the diff adds to the same import line's use, not the import itself, except as shown in the evidence).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All six changed files outside `.harness/` were attributed. |

## Claim vs Observation

- `architecture.md` `## Components` has no `### C16` entry; C16 exists only as `D-M36-1`. The observed C16 files are at the Location that `D-M36-1` gives (`server/src/jobs/`).
- `shared/api.ts` is attributed to C4 by this record. The architecture text (`D-M36-1`) also ties job wire shapes to `shared/api.ts` without naming a component id for them.
- No mismatch: both claimed components (C4, C16) are observed; no observed component was unclaimed.
