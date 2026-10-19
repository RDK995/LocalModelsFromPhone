# As Built — M51zq

Baseline: 3de2c798ea138309f20228e2a6e8aa636437fc98
Change source: git diff 3de2c798ea138309f20228e2a6e8aa636437fc98 HEAD (branch m51zq-proposal-retry-fixes; excludes `.harness/`)

Uncommitted at record time (`git status --porcelain`, outside `.harness/`): none. The only other entry is the untracked `.harness/evidence/M51zq-review.log`, which is harness record and excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test drives /v1/jobs routes over HTTP and imports createServer"| C4
  C16 -->|"proposal and review chat calls via this.ollama.chat"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1, location `server/src/jobs/`) | `server/src/jobs/jobs.ts` (M), `server/src/jobs/scenarios.ts` (M), `server/src/jobs/scenarios.test.ts` (M), `server/src/http/jobsProposalRetryFixes.test.ts` (A, test of C16 behaviour; sits in the C4 directory) | Yes (Architecture field: "C16 (jobs and projects, D-M36-1)") |
| C4 | Server HTTP layer (context only, not changed) | `server/src/http/server.ts`, `server/src/http/jobRoutes.ts` (not in diff) | Not claimed by this milestone |
| C7 | Ollama client (context only, not changed) | `server/src/ollama/` (not in diff) | Not claimed by this milestone |

Note: C16 is defined in the decision D-M36-1 in `.harness/architecture.md` (line 668), not in the `## Components` list, which ends at C15. Its location there is `server/src/jobs/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsProposalRetryFixes.test.ts`) | C4 | Test imports the HTTP server and calls the job routes over HTTP | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` (line 5); `get`/`post` helpers fetch `http://127.0.0.1:<port>/v1/jobs...`; routes defined in `server/src/http/jobRoutes.ts` (line 104 `/v1/jobs`, line 135 `GET /v1/jobs`, line 155 `/v1/jobs/{id}`) |
| C16 (`server/src/jobs/jobs.ts`) | C7 | Proposal and review requests sent to the Ollama chat client, changed in the proposal loop | Changed proposal call `this.chatLogged(this.proposalRequest(...), "proposal", ...)` in the proposal loop (diff hunk around `jobs.ts` line 2250-2290); `chatLogged` at line 2831 calls `this.ollama.chat(request, signal)` at line 2815 (and line 2801); type import `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` (line 10) |

Intra-component imports (for example `jobs.ts` importing `./scenarios`, and the test importing `../jobs/createProject`) are not drawn as edges.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| None | All four changed files were attributed to C16. |

## Claim vs Observation

No mismatch.

Claimed: C16. Observed: C16 (four files, all in the jobs responsibility; one test file sits under `server/src/http/`). No component was observed in the diff that was not claimed, and the claimed component is present in the diff.
