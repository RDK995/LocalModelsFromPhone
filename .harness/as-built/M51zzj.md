# As Built — M51zzj

Baseline: 03d7a0a
Change source: git diff 03d7a0a HEAD (branch m51zzj-review-cap-reask, head 3177a54)

Claimed Components (from milestone Architecture field): C16 (jobs and projects, D-M36-1), C4

Working tree outside `.harness/`: clean. `git status --porcelain` shows only two untracked files under `.harness/evidence/` (excluded).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test-only: createServer() import (jobsReviewReask.test.ts:5, jobsReviewReplay03.test.ts:5, jobsScenarioReview.test.ts:5, jobsStepDefinitionReview.test.ts:5)"| C4
  C16 -->|"type import OllamaChatClient (jobs.ts:9), injected as this.ollama"| C6
  C16 -->|"type import OllamaChatRequest; this.ollama.chat(request) (jobs.ts:10, 2971)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified); `server/src/http/jobsReviewReask.test.ts` (new); `server/src/http/jobsReviewReplay03.test.ts` (new); `server/src/http/jobsScenarioReview.test.ts` (modified); `server/src/http/jobsStepDefinitionReview.test.ts` (modified) | Yes — named in Claimed Components as "C16 (jobs and projects, D-M36-1)". Note: `architecture.md` `## Components` lists C1–C15 only; C16 is defined in decision D-M36-1 (location `server/src/jobs/`). |
| C4 | Server HTTP layer | none under C4's production responsibility. The four `server/src/http/*.test.ts` files above sit in C4's Location directory but test C16 review behaviour (see Unmapped/attribution note). | Yes — claimed. Not observed as production code. |

Attribution note: the four test files are attributed to C16 by responsibility (each asserts the FR78 review request and re-ask behaviour of `JobService`). They sit in C4's Location (`server/src/http/`) and drive C16 through `createServer`. If read by location instead, they belong to C4; the diagram and table above follow responsibility.

Pre-existing components crossed by this milestone's code are shown as context only. No `NEW-` component was observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test files) | C4 | Test harness starts the server API with a fake Ollama and job options (test-only; no production edge introduced) | `server/src/http/jobsReviewReask.test.ts:5` `import { createServer, setValidToken, ... } from "./server"`; same import in `jobsReviewReplay03.test.ts:5`, `jobsScenarioReview.test.ts:5`, `jobsStepDefinitionReview.test.ts:5` |
| C16 | C6 (context) | Type-level dependency on the Generation manager's chat-client interface; the review requests are sent through the injected client | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";`; `jobs.ts:420` `private readonly ollama: OllamaChatClient` |
| C16 | C7 (context) | The review request objects built by the new `reviewCallRequest` (`num_predict` 2048, reminder message, re-ask seed) are `OllamaChatRequest` values sent to `this.ollama.chat` | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";`; `jobs.ts:2971` `for await (const chunk of this.ollama.chat(request))`; `jobs.ts:2545` and `jobs.ts:2617` call `chatLogged(reviewCallRequest(...))` |

Edges within C16 (for example `jobs.ts` exporting `REVIEW_NUM_PREDICT`, `REVIEW_REASK_REMINDER`, `REVIEW_REASK_SEEDS`, `REVIEW_SAMPLING` which the test files import from `../jobs/jobs`) are intra-component and are not drawn. Cited for reference: `jobsReviewReplay03.test.ts:7`, `jobsScenarioReview.test.ts:8`, `jobsStepDefinitionReview.test.ts:7`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- C4 (claimed): the diff contains no production C4 file. Changed files in C4's Location are four test files that test C16's review behaviour; they are attributed to C16 above. C4's production responsibilities (Bun.serve, bearer auth, routing, SSE writing) are not touched by this change set.
- C16 (claimed, id defined by D-M36-1 rather than in `## Components`): observed as claimed (`server/src/jobs/jobs.ts`, plus the four test files). Recorded for the reviewer: the agreed `## Components` section has no C16 entry.
- Components observed but not claimed: none.
- Nothing else observed.
