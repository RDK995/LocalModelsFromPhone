# As Built — M51zzp

Baseline: c8cf08226248c8ae6352cf6a4917f688cb0d239f
Change source: git diff c8cf08226248c8ae6352cf6a4917f688cb0d239f HEAD (branch m51zzp-proposal-reject-way-through, HEAD 60e67b1)

Commits in range: dbf69a7 (T1), 3082a67 (T2), 11c62ea (T3), 9ae7a4d (T4), 60e67b1 (implementation complete).
`git status --porcelain` shows only untracked `.harness/evidence/M51zzi/try*/.watch-seen.json` files, which are excluded as `.harness/`. No uncommitted non-harness work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"type import OllamaChatRequest, OllamaChatResponse (jobs.ts:10)"| C7
  C16 -->|"test-only: createServer from ./server (jobsProposalRoundHistory.test.ts, jobsProposalReplayM51zzp.test.ts)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, per D-M36-1) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/scenarios.ts` (M), `server/src/jobs/scenarios.test.ts` (M), `server/src/http/jobsProposalRoundHistory.test.ts` (A), `server/src/http/jobsProposalReplayM51zzp.test.ts` (A) | Yes — Architecture field "C16 (jobs and projects, D-M36-1)". Note: `## Components` in architecture.md lists only C1–C15; C16 is defined in D-M36-1 (Change line gives location `server/src/jobs/`). |
| C4 | Server HTTP layer (context only) | not changed in this milestone | Yes (pre-existing) |
| C6 | Generation manager (context only) | not changed in this milestone | Yes (pre-existing) |
| C7 | Ollama client (context only) | not changed in this milestone | Yes (pre-existing) |

No `NEW-*` component observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type-only import of `OllamaChatClient` (the chat client the job loop is handed) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` (line pre-existing; file changed in milestone) |
| C16 | C7 | Type-only import of `OllamaChatRequest`, `OllamaChatResponse` | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` (pre-existing) |
| C16 (tests) | C4 | Test harness calls `createServer` / `setValidToken` and drives job routes through the HTTP layer with a scripted fake Ollama | `server/src/http/jobsProposalRoundHistory.test.ts` and `server/src/http/jobsProposalReplayM51zzp.test.ts`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Edges not drawn: none of the changed files add a new runtime call to C6 or C7 in this diff; the only cross-boundary lines are the imports above. No route string for `/v1/jobs` appears in the changed files.

Internal-only imports (not drawn): `jobs.ts` imports `./scenarios`, `./taskGuards`, `./stepDefinitions` and other `server/src/jobs/` modules; `scenarios.test.ts` and the two http tests import `../jobs/createProject`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All 5 changed files map to C16. |

## Claim vs Observation

- Claimed C16 is present in the diff: yes, observed (5 files).
- Structural note, not a component mismatch: `architecture.md` `## Components` has no `### C16` entry with a `Location` line. The only location text for C16 is in `D-M36-1` (`server/src/jobs/`). The observed files sit under that location.
- No `NEW-*` component observed. No claimed component absent from the diff.
