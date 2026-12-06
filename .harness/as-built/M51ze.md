# As Built — M51ze

Baseline: 06c7315cf0190c08272ede11ddd378e25e554771
Change source: git diff 06c7315cf0190c08272ede11ddd378e25e554771 HEAD

Branch: m51ze-plan-test-file-exists (HEAD 76e1d6b). `git status --porcelain` shows only `?? .harness/evidence/M51ze-review.log` (harness, excluded). No uncommitted non-harness work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"plan request via injected chat client: replyChunks → ollama.chat (jobs.ts:2527, 2541); type import OllamaChatRequest (jobs.ts:10)"| C7
  C16 -->|"test imports createServer and drives POST /v1/jobs over HTTP (test only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1) | `server/src/jobs/jobs.ts`, `server/src/jobs/taskPlan.ts`, `server/src/jobs/taskPlan.test.ts`, `server/src/http/jobsPlanTestFile.test.ts` (test for C16 behaviour, lives under the C4 directory) | Yes (Architecture field: C16) |
| C6 | Generation manager | none changed (context: type import only) | No (context, not changed) |
| C7 | Ollama client | none changed (context: call path only) | No (context, not changed) |
| C4 | Server HTTP layer | none changed (context: test imports `createServer`) | No (context, not changed) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type-only import of `OllamaChatClient` (no runtime call from this file) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 | Plan and re-plan requests are sent through the injected Ollama chat client; the milestone changed the prompt text of those two requests (`UNIT_TEST_FILE_RULE` appended to the planning and re-planning system prompts) | `server/src/jobs/jobs.ts:2527` and `:2541` (`this.ollama.chat(...)`); `:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";`; prompt change at `jobs.ts:1335` and `:1513` |
| C16 (test) | C4 | Test file imports `createServer` and `setValidToken` and sends `POST /v1/jobs`, `POST /v1/jobs/{id}/approve`, `GET /v1/jobs/{id}` over `127.0.0.1` | `server/src/http/jobsPlanTestFile.test.ts:5` `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; lines 40–41, 86, 90 |

Edges inside C16 (`jobs.ts` importing `taskPlan.ts`, `taskPlan.ts` importing `fs`/`path`, `taskPlan.test.ts` importing `./taskPlan`) are not drawn: they are internal to the component.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | Every non-harness changed file was attributed to C16. |

## Notes (not claims)

- Changed non-harness files: 4 of 4 attributed. Stat: 228 insertions, 5 deletions across `server/`.
- `C16` has no `### C16` entry under `## Components` in `.harness/architecture.md` (that section ends at C15 on line 197). Its definition is in `### D-M36-1` (line 668) with Location `server/src/jobs/`. The agreed id and location were read from D-M36-1.
- `server/src/jobs/taskPlan.ts` adds `UNIT_TEST_FILE_RULE`, `unitTestFilesInCommand`, and a new check in `validatePlan` that uses `existsSync` on the worktree path (filesystem read, no component edge).

## Claim vs Observation

No mismatch.

Claimed `C16` is present in the diff (all four attributed files live in `server/src/jobs/` or test that component's behaviour). No observed component was left unclaimed; C4, C6 and C7 appear only as pre-existing context that this milestone's code touches, and none of their files changed.
