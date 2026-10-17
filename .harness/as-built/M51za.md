# As Built — M51za

Baseline: e3b82c8bd400bce516db497f0bc75ad77292958a
Change source: git diff e3b82c8bd400bce516db497f0bc75ad77292958a HEAD (branch m51za-brace-check, HEAD 614af59; commits 780b059, ba811ec, 614af59)

Uncommitted check: `git status --porcelain` shows only three untracked files under `.harness/evidence/` (M51za-review-a/b/c.log). These are inside `.harness/` and excluded. No uncommitted source work.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context, test-only)"]
  C6["C6 — Generation manager (context, type-only)"]
  C7["C7 — Ollama client (context, type-only)"]
  C16 -->|"test: createServer, setValidToken from ./server"| C4
  C16 -->|"type import OllamaChatClient"| C6
  C16 -->|"type import OllamaChatRequest / OllamaChatResponse"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/jobs/jobs.ts, server/src/jobs/scenarios.ts, server/src/jobs/scenarios.test.ts, server/src/jobs/stepDefinitions.ts, server/src/jobs/stepDefinitions.test.ts, server/src/http/jobsProposalRules.test.ts, server/src/http/jobsRedGate.test.ts, server/src/http/jobsRedGatePython.test.ts, server/src/http/jobsStepFileChecks.test.ts | Yes (Architecture field: "C16 (jobs and projects, D-M36-1)") |

Notes on C16 attribution:
- Eight of the nine files are under C16's Location `server/src/jobs/`, except the four `server/src/http/jobs*.test.ts` files. Those sit under C4's Location (`server/src/http/`) by path, but their content exercises the job lifecycle (jobs, red gate, step file checks, proposal rules) through `createServer` and imports `../jobs/createProject`. Attributed to C16 by responsibility, not by path.
- No file in the change set constitutes C4, C6 or C7 responsibilities. Those components appear only as context edges (see below).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 (context) | Type-only import of `OllamaChatClient` (pre-existing; not added in M51za) | `server/src/jobs/jobs.ts:9` `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 (context) | Type-only imports of `OllamaChatRequest`, `OllamaChatResponse` (pre-existing; not added in M51za) | `server/src/jobs/jobs.ts:10` `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";`; `server/src/jobs/stepDefinitions.ts:10` `import type { OllamaChatRequest } from "../ollama/client";` |
| C16 (tests) | C4 (context, test-only) | Test harness starts the real server and uses its token helper | `server/src/http/jobsRedGate.test.ts:6` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` (same line in `jobsProposalRules.test.ts`, `jobsRedGatePython.test.ts`, `jobsStepFileChecks.test.ts`) |

Edges not drawn: intra-C16 imports (jobs.ts importing stepDefinitions, scenarios, etc.) are inside the component. The runtime model client used by `jobs.ts` is reached through `this.models` (injected); the change set does not show which implementation is injected, so no runtime C6/C7 call is drawn beyond the type imports.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All nine changed files attributed to C16. |

## Claim vs Observation

No mismatch.

Claimed C16 is present in the diff. Observed component C16 was claimed. Edges to C4, C6 and C7 are context only, and none of them is claimed by this milestone.
