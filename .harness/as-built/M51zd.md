# As Built — M51zd

Baseline: 622bcb82791bc21228f6f81399cf7e6eebb5f5f2
Change source: git diff 622bcb82791bc21228f6f81399cf7e6eebb5f5f2 HEAD

Change set (outside `.harness/`): 3 files, all `M` (modified), all committed. `git status --porcelain` shows only `?? .harness/evidence/M51zd-review.log`, which is under `.harness/` and excluded.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C7["C7 — Ollama client (context)"]
  C4["C4 — Server HTTP layer (context)"]
  C16 -->|"proposal request (system message) sent via this.ollama.chat"| C7
  TEST["server/src/http/jobsProposalRules.test.ts (attributed to C16)"]
  TEST -->|"imports createServer, setValidToken"| C4
```

Note: the test node is shown as part of C16 in the component table; it is drawn separately only to show its edge into C4.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts`, `server/src/jobs/scenarios.ts`, `server/src/http/jobsProposalRules.test.ts` | Yes (Architecture field: C16) |

Notes on attribution:
- `server/src/jobs/jobs.ts` and `server/src/jobs/scenarios.ts` are at C16's Location (`server/src/jobs/`, per D-M36-1).
- `server/src/http/jobsProposalRules.test.ts` sits under C4's Location (`server/src/http/`), but its content tests the job proposal request (C16 behaviour: `NEW_STEP_*`, `LIBRARY_WHEN_IGNORES_DETAIL` from `../jobs/scenarios`, proposal request body via `POST /v1/jobs`). Attributed to C16 by responsibility. It is a test file; no C4 production code changed.
- C16 has no entry in the `## Components` list of `architecture.md` (that list runs C1–C15). C16 is defined only in deviation D-M36-1. Recorded as observed; not a new component.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C7 (context, pre-existing) | Proposal request (system message text changed in this milestone) sent to the model | `server/src/jobs/jobs.ts` L2351–2355 (diff changes the system content string); `this.ollama.chat(request)` at L2527 and L2541; `OllamaChatRequest` import at L10 from `../ollama/client` |
| C16 test (C4 location) | C4 (context, pre-existing) | Test imports the server factory and token setter to drive routes | `server/src/http/jobsProposalRules.test.ts` L5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn:
- Intra-C16 imports added in this diff (`jobs.ts` L35 imports `NEW_STEP_OWN_VALUES`, `LIBRARY_WHEN_IGNORES_DETAIL` from `./scenarios`; test L7 imports from `../jobs/scenarios`). These are inside C16 and are not boundary crossings.
- `jobs.ts` L9 `OllamaChatClient` type from `../generations/manager` (C6) is pre-existing and not touched by this diff; not drawn as a M51zd edge.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

No mismatch.

Observed as stated: the milestone's Architecture field claims C16 only, and the diff contains C16 code (`server/src/jobs/`) and its test. No other component is touched, and no NEW-* component is needed.
