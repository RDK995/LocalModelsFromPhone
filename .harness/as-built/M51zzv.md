# As Built — M51zzv

Baseline: 27e8b99442ef2945adeb86fc03db67c23f45fe6c
Change source: git diff 27e8b99442ef2945adeb86fc03db67c23f45fe6c HEAD (branch m51zzv-shared-parser-refused-requests, HEAD 8a4876c), plus `git status --porcelain` for uncommitted and untracked files outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1; no ### C16 entry in Components)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"buildJobRoutes(jobs, …) serves /v1/jobs (context, server.ts:752)"| C16
  C16 -->|"tests: createServer + POST/GET /v1/jobs (jobsSameScenarioTs.test.ts:5,107)"| C4
  C16 -->|"type OllamaChatClient (jobs.ts:9, context)"| C6
  C16 -->|"types OllamaChatRequest/Response (jobs.ts:10, context)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (job lifecycle, FR-series job checks) | `server/src/jobs/failingScenarios.ts`, `server/src/jobs/failingScenarios.test.ts`, `server/src/jobs/jobStore.ts`, `server/src/jobs/jobs.ts`, `server/src/jobs/libraryStepReplacement.ts`, `server/src/jobs/taskChecks.ts`, `server/src/http/jobsLibraryStepPattern.test.ts`, `server/src/http/jobsLibraryStepRefusedByCode.test.ts`, `server/src/http/jobsLibraryStepRequest.test.ts`, `server/src/http/jobsSameScenarioTs.test.ts` | Yes — architecture Field: "C16 (jobs and projects, D-M36-1)". C16 is defined in `## Deviations` (D-M36-1, architecture.md:668), not in `## Components`. |
| NEW-none | — | — | No new component observed. |

Notes on C16 scope (observed, not graded):
- Every changed server file under `server/src/jobs/` is job-lifecycle code (scenario failure parsing, job store, job runner, library-step replacement, task checks). None of the changed files is in the projects registry or project creation path (`projects.ts`, `createProject.ts`, `projectRoutes.ts`). `createProject` is imported only by test files (`jobsLibraryStepRefusedByCode.test.ts`, `jobsSameScenarioTs.test.ts`).
- The four `server/src/http/` files are tests of `/v1/jobs` behaviour. They are attributed to C16 because their subject is the job lifecycle; no file under `server/src/http/` (C4 production code) is in the change set.

## Edges Observed

Edges inside C16 (for example `taskChecks.ts` importing `failingScenarios.ts`, and `jobs.ts` importing `failingScenarios.ts` at line 30) are internal and not drawn.

| From | To | What crosses | Evidence | Status |
| --- | --- | --- | --- | --- |
| C16 (tests) | C4 | Test code creates the server and calls the job route | `server/src/http/jobsSameScenarioTs.test.ts:5` (`import { createServer, setValidToken } from "./server"`); route string `"/v1/jobs"` at `:107`. Same import in `jobsLibraryStepRefusedByCode.test.ts:5` and route at `:101`; route strings also in `jobsLibraryStepPattern.test.ts:118` and `jobsLibraryStepRequest.test.ts:91,229`. | Added in this milestone (test-only) |
| C4 | C16 | Server mounts the job routes given a jobs store | `server/src/http/server.ts:752` `buildJobRoutes(jobs, projects, ollama, …)`; `server.ts:69` comment "FR65 jobs store for /v1/jobs". | Pre-existing; `server.ts` not in change set (context) |
| C16 | C6 | Type-only import of the chat client interface | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager"`; also `server/src/jobs/jsonValidity.ts:7`. | Pre-existing import line; file modified (context) |
| C16 | C7 | Type-only import of Ollama request/response shapes | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`; `server/src/jobs/stepDefinitions.ts:10`. | Pre-existing import line; file modified (context) |

Not drawn (no edge citable from this milestone's code):
- `shared/api.ts` → C2: the new `JobView.library_step_refusals` field (`shared/api.ts`, +2 lines). `mobile/src/api/client.ts` names `JobView`, but no reference to `library_step_refusals` exists under `mobile/` or `shared/` (grep returned no hits outside `server/src/http/jobsLibraryStepRefusedByCode.test.ts`). No mobile edge is drawn for the new field.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `shared/api.ts` | Shared wire-type module (`JobView` gains `library_step_refusals`, FR84). No agreed component's Location names `shared/`; the file is consumed by C2 (`mobile/src/api/client.ts` names `JobView`) and produced by C4/C16, so the attribution is not decided from the file alone. |
| `reports/M51 series audit.md` (untracked, outside `.harness/`) | Untracked prose report in `reports/`; not system code, not a component responsibility. Included in the change set because it appears in `git status --porcelain`. |
| `reports/Model roles and upgrade options.md` (untracked, outside `.harness/`) | Untracked prose report in `reports/`; not system code, not a component responsibility. |
| `research_notes/Model roles and upgrade options/` (4 untracked files, outside `.harness/`) | Untracked research notes; not system code, not a component responsibility. Individual file names not inspected further. |

Uncommitted tracked change: `.harness/evidence/M51zzv-T2-red-baseline.log` (modified, `.harness/` — excluded per instructions). `.harness/evidence/M51zzv-review.log` is untracked (`.harness/` — excluded).

## Claim vs Observation

- C16 is claimed as "jobs and projects". The diff contains job-lifecycle code only (`server/src/jobs/` job files and `/v1/jobs` tests). No file in the diff touches the projects registry or project creation (`projects.ts`, `createProject.ts`, `projectRoutes.ts`), so the "projects" part of the claim is not represented in this milestone's change set.
- The `C16` id is claimed in this milestone's Architecture field, but `## Components` in `.harness/architecture.md` has no `### C16` entry; C16 is defined only by Deviation D-M36-1. The observation is recorded for the reviewer; no grading is made here.
- Observed component `C16` matches the claim. No other component was observed in the change set, and no `NEW-` component was observed.
