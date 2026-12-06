# As Built — M51zl

Baseline: 93fa98adec8d4601f6018acf2393a68b692ef7af
Change source: git diff 93fa98adec8d4601f6018acf2393a68b692ef7af HEAD (branch m51zl-allowed-replacement-kept; `git status --porcelain` clean)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test harness drives createServer routes (test-only)"| C4
  C16 -->|"type-only import OllamaChatClient"| C6
  C16 -->|"type-only import OllamaChatRequest / OllamaChatResponse"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1) | 13 of 13 changed files: `server/src/jobs/jobs.ts`, `redGate.ts`, `redGate.test.ts`, `redGatePython.ts`, `redGatePython.test.ts`, `redGateTypescript.ts`, `stepDefinitions.ts`, `stepDefinitions.test.ts`, `stepFileChecks.ts`, `stepFileChecks.test.ts` (10 under `server/src/jobs/`); `server/src/http/jobsLibraryStepApprove.test.ts`, `jobsLibraryStepReplacement.test.ts`, `jobsLibraryStepRequest.test.ts` (3 under `server/src/http/`, job-route tests that exercise C16 through C4's `createServer`) | Yes (`Claimed Components`: "C16 (jobs and projects, D-M36-1)") |

Notes on the C16 files: the change set touches only the job lifecycle and library-step replacement logic (FR84 frozen-file exception, FR79/FR78(B) replacement check, existing-scenario gate). No file under `server/src/jobs/createProject.ts`, `projects` or `server/src/http/projectRoutes.ts` appears in the change set.

No `NEW-*` component was observed. `server/src/jobs/libraryStepReplacement.ts` is imported by `jobs.ts` but is not in this milestone's change set (it exists at the baseline, unchanged).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 | Test-only: job-route tests start the server and call its routes | `server/src/http/jobsLibraryStepApprove.test.ts:6` and `jobsLibraryStepReplacement.test.ts:6`, `jobsLibraryStepRequest.test.ts:5`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 | C6 | Type-only import of the chat client type (pre-existing, context) | `server/src/jobs/jobs.ts:9`: `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Type-only import of Ollama request/response types (pre-existing, context) | `server/src/jobs/jobs.ts:10`: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";`; `server/src/jobs/stepDefinitions.ts:10`: `import type { OllamaChatRequest } from "../ollama/client";` |

Internal C16 imports (for example `jobs.ts` importing `redGate`, `redGatePython`, `redGateTypescript`, `stepDefinitions`, `stepFileChecks`, `libraryStepReplacement`) stay inside C16 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

No mismatch.
