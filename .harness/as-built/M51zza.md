# As Built — M51zza

Baseline: 45832e282888695df72bb9cfcd0b07ddca59b31b
Change source: git diff 45832e282888695df72bb9cfcd0b07ddca59b31b HEAD (branch m51zza-mislabel-send-back, HEAD 46f3143)

Uncommitted check: `git status --porcelain` shows only `?? .harness/evidence/M51zza-review2.log` and `?? .harness/evidence/M51zza-review2b.log`. Both are under `.harness/` and excluded. No non-harness uncommitted work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (claimed)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9), unchanged in M51zza"| C6
  C16 -->|"type imports OllamaChatRequest/Response (jobs.ts:10), unchanged in M51zza"| C7
  C16 -->|"tests call createServer and /v1/jobs routes (jobsMislabelSendBack.test.ts:5, :45, :110)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1; no row in the `## Components` list, location `server/src/jobs/` per D-M36-1) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/jobStore.ts` (M), `server/src/http/jobsMislabelSendBack.test.ts` (A), `server/src/http/jobsMislabelReplay02.test.ts` (A), `server/src/http/jobsMislabelReplay05.test.ts` (A) | Yes — claimed as `C16 (jobs and projects, D-M36-1)` |
| C4 | Server HTTP layer | none changed; touched only as a test dependency | Not claimed by this milestone (context) |
| C6 | Generation manager | none changed; imported type only (pre-existing) | Not claimed by this milestone (context) |
| C7 | Ollama client | none changed; imported types only (pre-existing) | Not claimed by this milestone (context) |

Note on the test files: they sit in `server/src/http/` (C4's location) by path, but they exercise the job lifecycle (FR67 mislabel send-back) and are attributed to C16 by responsibility. Their only C4 dependency is `createServer` from `./server`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type import `OllamaChatClient` (pre-existing line, not added by M51zza) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Type imports `OllamaChatRequest`, `OllamaChatResponse` (pre-existing line, not added by M51zza) | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 (tests) | C4 | `createServer`, `setValidToken`, `OllamaStateClient` imported; requests to `/v1/jobs`, `/v1/jobs/{id}` | `server/src/http/jobsMislabelSendBack.test.ts:5`, `:45`, `:110`; `server/src/http/jobsMislabelReplay02.test.ts:5`, `:42`, `:72`; `server/src/http/jobsMislabelReplay05.test.ts:5` |

Intra-component imports (jobs.ts importing jobModel, jobStore, worktree, redGate and others under `server/src/jobs/`) are not drawn as edges; they stay inside C16.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All five changed non-harness files were attributed. |

## Claim vs Observation

- Claimed `C16`: observed, in `server/src/jobs/jobs.ts` and `server/src/jobs/jobStore.ts`, plus three test files. No mismatch.
- Observation (not a mismatch): the architecture's `## Components` list does not contain a `C16` row. C16 is defined only in decision `D-M36-1` (`.harness/architecture.md`, around line 668), which gives its location as `server/src/jobs/`. The code is at that location.
- Observation: the diff adds a `C4` dependency from test files only (`createServer`); it adds no production edge to C4, C6 or C7.
