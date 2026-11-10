# As Built — M63zzzzc

Baseline: dc79b7aa5868e057d64f8766adfcd31a00e8b5c3
Change source: git diff dc79b7aa5868e057d64f8766adfcd31a00e8b5c3 HEAD (committed, 7 files), plus git status --porcelain (uncommitted, 9 entries; see Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, pre-existing, not changed)"]
  C16 -->|"test only: createServer() import, then POST /v1/jobs and POST /v1/jobs/{id}/approve"| C4
```

Intra-component links (not drawn as edges, all inside C16): `jobs.ts` imports `checkRedStage, isKeepsWorkingOnlyTask, usesRedGreen` from `taskRedGreen.ts`; `planAccept.ts` imports `foldKeepsWorkingOnlyTasks` from `keepsWorkingFold.ts`; `planAcceptKeepsWorkingOnly.test.ts` imports `foldKeepsWorkingOnlyTasks` from `keepsWorkingFold.ts`; `taskRedGreenKeepsWorking.test.ts` imports `usesRedGreen, isKeepsWorkingOnlyTask` from `taskRedGreen.ts`; `jobsCheckOnlyTask.test.ts` imports `createProject` from `../jobs/createProject`.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified), `server/src/jobs/keepsWorkingFold.ts` (new), `server/src/jobs/planAccept.ts` (modified), `server/src/jobs/taskRedGreen.ts` (modified), `server/src/jobs/planAcceptKeepsWorkingOnly.test.ts` (new), `server/src/jobs/taskRedGreenKeepsWorking.test.ts` (new), `server/src/http/jobsCheckOnlyTask.test.ts` (new, test file located in C4's folder but exercising C16 job lifecycle through C4 routes) | Yes (listed in the milestone's Architecture field). Note: C16 has no entry in the `## Components` section of `architecture.md` (that section ends at C15); it is defined in decision D-M36-1 (`architecture.md` line 668) and amended by later decisions. |

No `NEW-` component was identified. `keepsWorkingFold.ts` is a pure plan-normalisation step (FR199 (1)) inside the job planning path, so it is attributed to C16 rather than to a new component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test `jobsCheckOnlyTask.test.ts`) | C4 (`createServer`) | Test-only. The test builds a live server and sends HTTP requests to job routes (`POST /v1/jobs`, `POST /v1/jobs/{id}/approve`, `GET /v1/jobs/{id}`). | Import at `server/src/http/jobsCheckOnlyTask.test.ts` line 5 (`import { createServer, setValidToken, ... } from "./server"`); request calls at lines 59–65, 127, 131. No production file in C4 changed. |

No production (non-test) cross-component edge was introduced in this milestone. The new `checkOnlyTaskPasses` method in `jobs.ts` calls `runTaskChecks`, which was already in the jobs folder, so it stays inside C16. No edge to C7 (Ollama client) or C11 (Ollama) appears in this change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and empty (0 bytes). Filename does not match any agreed responsibility, and no file in `server/src` or `server/scripts` references it. Not committed in the milestone range. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. Header cites M63zx / FR144 / AC142, not M63zzzzc. It tests the end-to-end runner tooling (`./e2e-runner`), which is harness tooling and not one of the agreed components C1–C16. Not committed in the milestone range. |
| `reports/M51 series audit.md` | Untracked report file, outside `server/`, `mobile/`, `search/` and `ops/`. No link to this milestone's code could be established from the file itself. |
| `reports/Model roles and upgrade options.md` | Untracked report file, same reason as above. |
| `reports/linkedin-graphic-src/` | Untracked directory of graphics source, not system code. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked image, not system code. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked video, not system code. |
| `reports/linkedin-self-fixing-loop.png` | Untracked image, not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes directory, not system code. |

## Claim vs Observation

- C16 is claimed and is present: all 7 committed files sit in C16's location (`server/src/jobs/`) or are tests of its behaviour. Presence matches.
- C16 is claimed but has no entry in the `## Components` section of `.harness/architecture.md` (that section lists C1–C15 only). Its definition is in decision D-M36-1 (line 668). The architecture document therefore does not hold a component-table row for the id the milestone claims.
- C16's architecture entry says it depends on C7 and C11 "(later milestones)". No edge to C7 or C11 appears in this milestone's change set. The architecture does not claim one for this milestone, so this is recorded for completeness, not as a mismatch.
- Uncommitted work exists outside the commit range: 2 untracked server files (one empty, one e2e-runner test) and 7 untracked entries under `reports/` and `research_notes/`. These are listed under Unmapped Files and are not attributed to C16.
- The 7 committed files include one test (`server/src/http/jobsCheckOnlyTask.test.ts`) that sits in C4's folder. It is attributed to C16 because it asserts C16 job behaviour; C4's own production files show no change in this milestone.
