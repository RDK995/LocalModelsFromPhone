# As Built — M51zb

Baseline: bae14a890028efdf190214fc346816e9e2d74b11
Change source: git diff bae14a8 HEAD (HEAD 6df8cc5, branch m51zb-new-step-example)

Notes on the change set:
- `git diff --name-status bae14a8 HEAD -- . ':!.harness'` lists 3 modified files, 67 insertions and 5 deletions. No added or deleted files.
- `git status --porcelain` shows one untracked file, `.harness/evidence/M51zb-review.log`. It is under `.harness/` and is excluded from the change set by rule.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C6["C6 — Generation manager (context, unchanged)"]
  C7["C7 — Ollama client (context, unchanged)"]
  C4["C4 — Server HTTP layer (context, test only)"]
  C16 -->|"OllamaChatClient type dependency (pre-existing)"| C6
  C16 -->|"OllamaChatRequest / OllamaChatResponse types (pre-existing)"| C7
  C16 -->|"test drives createServer (test only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts`, `server/src/jobs/scenarios.ts`, `server/src/http/jobsProposalRules.test.ts` (test of C16 behaviour; sits under C4's directory) | Yes (Architecture field; defined in architecture.md D-M36-1 at line 668, not in the `## Components` section) |
| C6 | Generation manager | none changed (context only) | No |
| C7 | Ollama client | none changed (context only) | No |
| C4 | Server HTTP layer | none changed (context only, test import) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 | Type dependency on `OllamaChatClient`, pre-existing and not changed by this milestone | `server/src/jobs/jobs.ts:9` (`import type { OllamaChatClient } from "../generations/manager"`); constructor parameter `private readonly ollama: OllamaChatClient` at `jobs.ts:305` |
| C16 | C7 | Type dependency on `OllamaChatRequest`, `OllamaChatResponse`, pre-existing and not changed by this milestone | `server/src/jobs/jobs.ts:10` (`import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`) |
| C16 (test) | C4 | Test file calls `createServer` and `setValidToken` from the HTTP layer; test-only, not production code | `server/src/http/jobsProposalRules.test.ts:5` (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`) |

Intra-component imports, not drawn as edges:
- `server/src/jobs/jobs.ts:35` imports `NEW_STEP_EXAMPLE`, `NEW_STEP_PLACE`, `proposalSchema` and others from `./scenarios` (both C16).
- `server/src/http/jobsProposalRules.test.ts:6-7` imports `createProject` from `../jobs/createProject` and `NEW_STEP_EXAMPLE`, `NO_NEW_STEP_REASON`, `NEW_STEP_BRACE_REASON` from `../jobs/scenarios` (both C16).

Behaviour changed by this milestone, with no new boundary crossed:
- The proposal request's system prompt (built in `server/src/jobs/jobs.ts` around lines 2340-2356, `model: this.jobModelName`) now includes the literal new-step example and a placement sentence, both taken from `scenarios.ts`.
- The proposal schema's `examples.header` and `examples.rows` now carry `minItems: 1` (`server/src/jobs/scenarios.ts`, around line 130).
- `NO_NEW_STEP_REASON` (`scenarios.ts`, around lines 213-220) now appends the example and placement text.
- The send path of the proposal request was not re-traced in this record; the C16→C6/C7 edges above are cited from the import and constructor lines only.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | — |

## Claim vs Observation

- `architecture.md` `## Components` lists C1 to C15 only. C16 appears only in decision D-M36-1 (line 668). The milestone's claimed C16 has files in the diff, but no `## Components` entry with a Location line exists for it. Attribution used D-M36-1's Location (`server/src/jobs/`).
- The one claimed component, C16, is observed in the diff. No other component is claimed, and no other component is observed as changed.
