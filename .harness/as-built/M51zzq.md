# As Built — M51zzq

Baseline: 529160287d8c3fd6f469744d4c6508f21ea7c9cb
Change source: git diff 529160287d8c3fd6f469744d4c6508f21ea7c9cb HEAD (branch m51zzq-locked-check-send-back, HEAD 4503877)

Uncommitted work outside `.harness/` at record time: none (`git status --porcelain` showed only `.harness/` paths).

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C1["C1 — Phone screens (unclaimed)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"type import OllamaChatClient; step-definition rewrite calls the model via chatLogged"| C7
  C16 -->|"test-only: tests import createServer from ./server"| C4
```

C1 is drawn with no edge: no changed C1 file imports, calls or requests a C16 file. The new job-screen code reads a `locked_check_send_backs` field on the job object it is already given (`mobile/src/ui/jobsScreen.ts`, `LockedCheckJobView`), and the milestone's diff contains no change to the client (C2) or to the routes (C4) that deliver that object.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1; not listed under `## Components` in architecture.md, which stops at C15) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/jobStore.ts` (M), `server/src/jobs/worktree.ts` (M), `server/src/http/jobsLadder.test.ts` (M), `server/src/http/jobsLockedCheckReplay02.test.ts` (A), `server/src/http/jobsLockedCheckReplay05.test.ts` (A), `server/src/http/jobsLockedCheckResume.test.ts` (A), `server/src/http/jobsLockedCheckSendBack.test.ts` (A) | Yes |
| C1 | Phone screens | `mobile/src/app/job/[id].tsx` (M), `mobile/src/ui/jobsScreen.ts` (M), `mobile/src/ui/jobsScreen.test.ts` (M), `mobile/src/app-routing/jobsScreens.structure.test.ts` (M) | No |
| C4 | Server HTTP layer (context only, not changed) | — | Not claimed |
| C7 | Ollama client (context only, not changed) | — | Not claimed |

Attribution notes:
- The `server/src/http/*.test.ts` files are attributed to C16 by what they test (the locked-check send-back and resume path of the job lifecycle), not by their directory. They import the C4 test server.
- The C1 files sit at `mobile/src/app/job/[id].tsx`, not at the `mobile/app/` path the C1 Location line gives. Attributed by path under `mobile/src/` and by the job-screen responsibility (D-M49-1 places the phone job screens in C1/C2).
- C4 and C7 are listed because this milestone's code crosses into them; neither has a changed file in the diff.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 | Step-definition rewrite request (new call path under `writeAndProveChecks(job.id, rewrite)`) goes to the model through `chatLogged`; the type import is pre-existing, the call path is new in this milestone | `server/src/jobs/jobs.ts:9` (`import type { OllamaChatClient } from "../generations/manager"`) and `:10` (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`); new call site in `sendBackLockedChecks` → `writeAndProveChecks(job.id, rewrite)`; `rewriteSection` appended to the request in the step-definitions loop |
| C16 (tests) | C4 | Test-only: the new C16 test files construct the C4 server in-process | `server/src/http/jobsLockedCheckSendBack.test.ts:6` (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`); same import in `jobsLockedCheckReplay02.test.ts:5`, `jobsLockedCheckReplay05.test.ts:5`, `jobsLockedCheckResume.test.ts:6`, `jobsLadder.test.ts:5` |

Not drawn:
- C1 → C16 or C1 → C2 for the locked-check note: no changed C1 file imports or calls a C16 or C2 module in the milestone diff. `mobile/src/ui/jobsScreen.ts` imports only types (`import type { APIClient }` at line 18 is pre-existing). The data arrives on the job object already fetched by the screen.
- C4 → C16 for the new `locked_check_send_backs` field: `server/src/http/jobRoutes.ts` (`GET /v1/jobs/{id}`, line 155) is unchanged in this milestone; the diff does not show how the field is serialised into the response.
- Internal C16 edges (`jobs.ts` ↔ `worktree.ts`, `jobs.ts` ↔ `jobStore.ts`) are within one component and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| — | None. All 12 changed files were attributed. |

## Claim vs Observation

- Claimed `C16` (jobs and projects, D-M36-1): observed. Changed files under `server/src/jobs/` implement the locked-check send-back, rewrite and resume behaviour that D-M36-1 assigns to C16 (`locked_check_send_backs` in `jobStore.ts`, `sendBackLockedChecks` and `resumeRewrite` in `jobs.ts`, `resetJobBranchTo`/`commitsSince`/`changedPathsBetween`/`fileAtCommit` in `worktree.ts`).
- Observed `C1` (phone screens) with changed files that are not in the milestone's Claimed Components: `mobile/src/app/job/[id].tsx`, `mobile/src/ui/jobsScreen.ts`, `mobile/src/ui/jobsScreen.test.ts`, `mobile/src/app-routing/jobsScreens.structure.test.ts`. The job-screen note `lockedCheckSentBackNote` is part of this milestone's diff.
- Claimed components not found in the diff: none.
