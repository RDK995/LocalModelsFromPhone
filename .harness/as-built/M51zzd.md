# As Built — M51zzd

Baseline: 8372388
Change source: git diff 8372388 HEAD

Scope: non-harness files in the change set (4 files). `git status --porcelain` was empty at inspection time, so there is no uncommitted work. `.harness/` is excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test imports createServer, setValidToken from ./server (test-only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`) | `server/src/jobs/stepParameters.ts` (new), `server/src/jobs/stepParameters.test.ts` (new), `server/src/jobs/jobs.ts` (modified), `server/src/http/jobsStepParameterReplay01.test.ts` (new, job-lifecycle test driving C4's `createServer`) | Yes (Architecture field: C16) |
| C4 | Server HTTP layer (context only, not changed) | none in the change set | Not claimed by this milestone; pre-existing component touched only by a test import |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`jobsStepParameterReplay01.test.ts`) | C4 (`server/src/http/server`) | Test-only: builds the server and calls `/v1/jobs`, `/v1/jobs/{id}`, `/v1/jobs/{id}/answers`, `/v1/jobs/{id}/approve` over HTTP | Line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; line 30: `createServer({...})`; routes at lines 41, 60, 62, 66 |

Internal C16 imports, not counted as boundary crossings:
- `server/src/jobs/jobs.ts` → `./stepParameters` (`readFeatureTexts`, `stepParameterProblems`, `stepParameterReason`), at the import added on the line after `./stepDefinitions`.
- `server/src/jobs/stepParameters.ts` → `./scenarios` (`patternRegex`, `patternUnmodelled`), line 8.
- `server/src/jobs/stepParameters.test.ts` → `./stepParameters`, line 2.
- `server/src/http/jobsStepParameterReplay01.test.ts` → `../jobs/createProject`, line 6.

No new edge to C7 (Ollama client), C11 or any other component is present in this diff. The `ollama` option passed to `createServer` in the test (line 30) is a test fake; no import of C7 appears in the change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| none | — |

## Claim vs Observation

- The architecture's `## Components` section lists only C1 to C15. C16 is defined in `D-M36-1` (architecture.md, around line 668), not as a `### C16` heading. The milestone's claimed component C16 is observed in the diff, but the id has no matching entry in the Components section.
- The diff's C16 changes are a step-parameter check in the red-gate path of the job lifecycle (`jobs.ts`, with `stepParameters.ts`). D-M36-1 lists job lifecycle work under C16 for "later milestones"; this is the first observed C16 change in the diff's scope and matches that description.
- No other mismatch. The claimed C16 is observed; no unclaimed component is observed.
