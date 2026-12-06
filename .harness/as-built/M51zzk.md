# As Built — M51zzk

Baseline: 902662e
Change source: git diff 902662e HEAD

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (D-M36-1)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4 -->|"jobs setup limit passed to JobService (taskLimits); createServer wiring"| C16
  C4 -->|"test imports createProject, jobModel, TaskLimits type"| C16
  C4 -->|"test constructs ModelManager"| C5
  C4 -->|"test constructs GenerationManager"| C6
  C4 -->|"test constructs OllamaClient / fake Ollama"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C4 | Server HTTP layer | `server/src/index.ts` (server process entry; setup-limit env parsing and wiring into `createServer`), `server/src/http/jobsSetupLimit.test.ts` (new, 470 lines) | Yes (Architecture field: C4) |
| C16 | Jobs and projects (defined in D-M36-1; no `### C16` entry under `## Components`) | `server/src/jobs/jobs.ts` (setup clock, setup limit checks, throw-away rule for setup-limited jobs), `server/src/jobs/jobModel.ts` (`MAX_SETUP_MS`), `server/src/jobs/jobStore.ts` (`Job.setup_ms` field) | Yes (Architecture field: C16) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (`server/src/index.ts`) | C16 (`server/src/jobs/jobs.ts`) | `taskLimits: { setupLimitMs }` in the job service options passed through `createServer` | `index.ts` hunk `@@ -115,6 +125,7 @@`, added line `taskLimits: setupLimitMs === undefined ? {} : { setupLimitMs },` |
| C4 (`server/src/http/jobsSetupLimit.test.ts`) | C16 (`server/src/jobs/createProject`) | function import | test line 6: `import { createProject } from "../jobs/createProject";` |
| C4 (`server/src/http/jobsSetupLimit.test.ts`) | C16 (`server/src/jobs/jobs`, `server/src/jobs/jobModel`) | type `TaskLimits` and module `jobModel` import | test lines 10–11 |
| C4 (`server/src/http/jobsSetupLimit.test.ts`) | C5 (context) | `ModelManager` import | test line 8 |
| C4 (`server/src/http/jobsSetupLimit.test.ts`) | C6 (context) | `GenerationManager` import | test line 7 |
| C4 (`server/src/http/jobsSetupLimit.test.ts`) | C7 (context) | `OllamaClient` import and `startFakeOllama` from `scripts/fake-ollama` | test lines 9, 13 |

Not drawn: `index.ts` imports of `./jobs/*` (lines 43–46) are present before this milestone and are not changed by its diff; no edge is drawn for them as milestone edges. The new test's import of `parseSetupMinutes` from `../index` (test line 12) is C4 to C4 and is not an edge.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- Claimed id `C16` has no `### C16` heading under `## Components`; its definition, including `Location: server/src/jobs/`, exists only in decision D-M36-1. The observed `server/src/jobs/` files were attributed to C16 on that basis.
- `server/src/index.ts` lies outside C4's stated Location (`server/src/http/`). It was attributed to C4 because it is the server process entry that starts the C4 `Bun.serve` listener and passes configuration into `createServer`.
- Changed-file count: 5 of 5 attributed (1 added, 4 modified). Uncommitted non-`.harness/` changes: none (`git status --porcelain` shows only `.harness/` paths).
