# As Built — M51zz

Baseline: c11ccc891ac31522e7681493b1b61a2852782476
Change source: git diff c11ccc891ac31522e7681493b1b61a2852782476 HEAD (branch m51zz-three-plan-attempts). `git status --porcelain` was clean: no uncommitted work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed in M51zz)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"type imports OllamaChatRequest/Response (jobs.ts:10)"| C7
  C16 -->|"test imports createServer; test fetches /v1/jobs routes (jobsPlanReplay01.test.ts:5, :32; jobsPlanThirdAttempt.test.ts:5, :58)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1) | `server/src/jobs/jobs.ts` (modified); `server/src/http/jobsPlan.test.ts` (modified); `server/src/http/jobsStuckReason.test.ts` (modified); `server/src/http/jobsPlanReplay01.test.ts` (added); `server/src/http/jobsPlanThirdAttempt.test.ts` (added) | Yes. Named in the milestone's Architecture field as "C16 (jobs and projects, D-M36-1)". Note: `architecture.md` defines C16 only in decision D-M36-1 (line 668); there is no `### C16` entry under `## Components`, which ends at C15. |

Context only (not changed by this milestone, touched by its code): C6, C7, C4.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/jobs.ts`) | C6 (`server/src/generations/manager`) | Type-only import of `OllamaChatClient` (context, pre-existing line) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 (`server/src/jobs/jobs.ts`) | C7 (`server/src/ollama/client`) | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` (context, pre-existing line) | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 tests (`server/src/http/jobsPlanReplay01.test.ts`, `jobsPlanThirdAttempt.test.ts`) | C4 (`server/src/http/server`) | Test imports `createServer`, `setValidToken`, and issues HTTP requests to `/v1/jobs` and `/v1/jobs/{id}/approve` and `GET /v1/jobs/{id}` on the C4 server | `jobsPlanReplay01.test.ts:5` `import { createServer, ... } from "./server";`, `:32` `fetch(url(path), { method: "POST", ... })`; `jobsPlanThirdAttempt.test.ts:5`, `:58`, `:59` |

Internal C16 imports (jobs.ts importing `./jobModel`, `./worktree`, `./redGate` and other sibling modules in `server/src/jobs/`) are inside the component and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All five changed files attributed to C16. |

## Claim vs Observation

- The milestone's claimed component C16 is present in the diff: `jobs.ts` changes the plan-attempt constant (`MAX_PLAN_ATTEMPTS` 2 to 3, FR68 amendment) and adds the "Every approved scenario, with its label" planning part; the tests assert three plan requests.
- C16 has no `### C16` entry under `## Components` in `architecture.md`; its definition exists only in decision D-M36-1. The claim cites D-M36-1, so this is recorded as an observation of where the definition lives, not as a claimed-vs-built mismatch.
- No component was observed in the diff that was not claimed. No claimed component was absent from the diff.
