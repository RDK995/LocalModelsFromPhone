# As Built — M51zzn

Baseline: 411a71891d98d065b7128fb002c77322c3fbe216
Change source: git diff 411a718 HEAD (branch m51zzn-split-new-test-tracked; `.harness/` excluded). `git status --porcelain` showed only untracked `.harness/evidence/M51zzi/try{1,3,4}/.watch-seen.json`, which are harness records and excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  GIT["git CLI (external process, not a component)"]
  C16 -->|"Bun.spawn git ls-tree -r --name-only HEAD in the job worktree"| GIT
  C16 -->|"import type OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"import type OllamaChatRequest/Response (jobs.ts:10); chatLogged plan call"| C7
  C4 -->|"tests POST/GET /v1/jobs via createServer (jobsSplit*.test.ts)"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (defined by D-M36-1; no `### C16` entry under `## Components`) | `server/src/jobs/jobs.ts`, `server/src/jobs/taskPlan.ts`, `server/src/jobs/taskPlan.test.ts`, `server/src/http/jobsSplitNewTest.test.ts`, `server/src/http/jobsSplitReplay04.test.ts` (the last two are C16 tests that sit in C4's directory) | Yes — `C16 (jobs and projects, D-M36-1)` |

No `NEW-*` component was observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | git (external) | Spawned `git ls-tree -r --name-only HEAD` in the job worktree; its output becomes the `trackedFiles` set | `server/src/jobs/jobs.ts` `splitTask` (added block, `Bun.spawn(["git", "ls-tree", ...], { cwd: worktree })`) |
| C16 | C6 (Generation manager) | Type-only import of `OllamaChatClient` | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` (pre-existing line, not changed in this milestone) |
| C16 | C7 (Ollama client) | Type-only import of request/response types; the split reply is requested through `this.chatLogged(request, "plan", ...)` | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";`; `splitTask` `chatLogged` call (changed hunk context) |
| C4 (test drivers) → C16 | HTTP routes `/v1/jobs`, `/v1/jobs/:id`, `/v1/jobs/:id/approve`, `/v1/jobs/:id/answers` | Test files build a server with `createServer` and call routes; they also call `createProject` from C16 | `server/src/http/jobsSplitNewTest.test.ts:5-6, 57-58, 116, 120`; `server/src/http/jobsSplitReplay04.test.ts:5-6, 38-39, 76-81` |

Internal C16 imports (`taskPlan.ts` → `./taskGuards`, `jobs.ts` → `./taskPlan`, `./createProject`, etc.) stay inside C16 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- `C16` is claimed and the diff contains its responsibility (job split planning and FR71 retry handling). The architecture defines C16 only in decision D-M36-1; the `## Components` section lists C1–C15 and has no `C16` entry. This record does not decide whether that matters.
- The observed edge C16 → git (external `git ls-tree` process) has no counterpart in the C16 description in D-M36-1, which names C7 and C11 as dependencies only.
- The new test files `jobsSplitNewTest.test.ts` and `jobsSplitReplay04.test.ts` are located in `server/src/http/` (C4's location), not `server/src/jobs/`. They are attributed to C16 because they exercise C16's split behaviour through C4's routes.
- `NEW_TEST_SAME_TASK_RULE` is defined in `taskPlan.ts` at baseline (line 59, unchanged); this milestone adds its use in `jobs.ts`, not its definition.
