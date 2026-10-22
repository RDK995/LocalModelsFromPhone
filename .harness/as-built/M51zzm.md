# As Built — M51zzm

Baseline: 6cc6b11
Change source: git diff 6cc6b11 HEAD (branch m51zzm-red-gate-settles-label)

Working tree outside `.harness/` at record time: clean (`git status --porcelain` shows only `.harness/evidence/M51zzi/try1/.watch-seen.json` and `.harness/evidence/M51zzm-review.log`, both excluded).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test harness: createServer() and /v1/jobs routes"| C4
  C16 -->|"type import OllamaChatClient (type only)"| C6
  C16 -->|"this.ollama.chat(...) streamed chat; request/response types"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M); `server/src/http/jobsSettledLabels.test.ts` (A); `server/src/http/jobsSettledLabelsReplay02.test.ts` (A); `server/src/http/jobsMislabelSendBack.test.ts` (M) | Yes |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (jobs.ts) | C7 | Runtime Ollama chat calls via the injected client | `server/src/jobs/jobs.ts:3138` (`this.ollama.chat(request)`), `:3152` (`this.ollama.chat(request, signal)`); types imported from `../ollama/client` at line 10. Pre-existing, not changed in this milestone. |
| C16 (jobs.ts) | C6 | Type-only import of the chat client type | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager"`. Pre-existing, not changed in this milestone. |
| C16 (job tests) | C4 | Test harness builds the server and drives job routes | `server/src/http/jobsSettledLabels.test.ts:5` and `jobsSettledLabelsReplay02.test.ts:5` `import { createServer, ... } from "./server"`; route strings `/v1/jobs`, `/v1/jobs/${id}`, `/v1/jobs/${id}/approve`, `/v1/jobs/${id}/reject`, `/v1/jobs/${id}/answers` (e.g. `jobsSettledLabelsReplay02.test.ts:76`, `jobsSettledLabels.test.ts:110`). Test-only; no production edge from C4 is changed. |

Within-component import of `./scenarios` (`jobs.ts:39`, which supplies `NO_NEW_SCENARIO_REASON`) and `../jobs/createProject` (`jobs.ts:17`, test files line 6) are inside C16 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

No mismatch.

Claimed `C16 (jobs and projects, D-M36-1)`: the diff contains C16 files (`server/src/jobs/jobs.ts`, its job-lifecycle tests). Observed C16: claimed. No other components were observed inside the change set.
