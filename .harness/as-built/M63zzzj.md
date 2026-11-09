# As Built — M63zzzj

Baseline: f752f37be92e1b0014a395dfc7188981e41c7ad8
Change source: git diff f752f37be92e1b0014a395dfc7188981e41c7ad8 HEAD (commits 61beafbd, 6c982624, 398e8478), plus git status --porcelain for uncommitted work outside .harness/

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C7["C7 — Ollama client (context, unchanged)"]
  C4["C4 — Server HTTP layer (context, test-only crossing)"]
  C16 -->|"plan and split requests, format PLAN_FORM_SCHEMA, sent via this.ollama.chat"| C7
  C16 -->|"tests call createServer (test-only)"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 15 committed files: server/src/jobs/jobs.ts (M), server/src/jobs/planAccept.ts (M), server/src/jobs/taskPlan.ts (M), server/src/jobs/taskPlanDerive.ts (A), server/src/jobs/taskPlanDerive.test.ts (A), server/fixtures/plan-replies/accepted.json (M, +2 ids), server/src/http/jobsAllowList.test.ts (M), server/src/http/jobsLadder.test.ts (M), server/src/http/jobsPlanAllowList.test.ts (M), server/src/http/jobsPlanDerive.test.ts (A), server/src/http/jobsPlanRedGreen.test.ts (M), server/src/http/jobsPlanTestFile.test.ts (M), server/src/http/jobsPlanTestOnlyTask.test.ts (M), server/src/http/jobsRedGreenOldJob.test.ts (M), server/src/http/jobsSplitNewTest.test.ts (M) | Yes (milestone Architecture field: C16) |
| C7 | Ollama client | none changed; context only (edge from C16 is pre-existing) | Not claimed by M63zzzj (context) |
| C4 | Server HTTP layer | none changed; context only (test-only import) | Not claimed by M63zzzj (context) |

Notes on attribution:
- `server/src/jobs/` is C16's Location (architecture.md, D-M36-1 at line 668). C16 has no `### C16` entry under `## Components` (that section ends at C15); its definition is in Deviations D-M36-1.
- The nine `server/src/http/*.test.ts` files sit under C4's Location but test the job API (C16) through C4's `createServer`. They are attributed to C16 as tests of C16 behaviour; their production code is unchanged.
- `taskPlanDerive.ts` is attributed to C16 (planning and plan acceptance are part of the job lifecycle C16 owns). No NEW component was needed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (server/src/jobs/jobs.ts) | C7 (server/src/ollama/) | Plan and split requests, now with `format: PLAN_FORM_SCHEMA`; the call itself is pre-existing (this milestone changed only the `format` field) | jobs.ts:10 `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client"`; plan request objects jobs.ts:2766-2779 and split request objects jobs.ts:3119-3132 (`format: PLAN_FORM_SCHEMA` at 2779 and 3132); `this.ollama.chat(request)` at jobs.ts:4988 |
| C16 tests (server/src/http/jobsPlanDerive.test.ts, server/src/http/jobsPlanAllowList.test.ts) | C4 (server/src/http/server.ts) | Test-only: the tests build the server and send job requests through it | jobsPlanDerive.test.ts:5 `import { createServer, setValidToken, ... } from "./server"`; jobsPlanAllowList.test.ts:5 (same import), :30 `createServer({` |

Crossings inside C16 (not component edges, listed for the reviewer's reading only): jobs.ts:45 imports `acceptPlanReply` from `./planAccept`; planAccept.ts:10 imports `derivePlanReply, derivedFieldsDetail` from `./taskPlanDerive`; taskPlanDerive.ts:6 imports the type `PlanFilesView` back from `./planAccept` (a type-only cycle); jobs.ts:46 imports `PLAN_FORM_SCHEMA` from `./taskPlan`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Uncommitted (git status `??`); a report document, not system code; no agreed component holds documents |
| reports/Model roles and upgrade options.md | Uncommitted (git status `??`); a report document, not system code; no agreed component holds documents |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Uncommitted (git status `??`); research note document; not part of this milestone's commits |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Uncommitted (git status `??`); research note document; not part of this milestone's commits |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Uncommitted (git status `??`); research note document; not part of this milestone's commits |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Uncommitted (git status `??`); research note document; not part of this milestone's commits |
| server/scripts/e2e-runner-package.test.ts | Uncommitted (git status `??`); a test of the e2e harness runner (imports `./e2e-runner`, header cites M63zx / FR144 / AC142). The architecture has no component for the e2e driver/runner tooling, and the file is not in this milestone's commits, so it is not attributed |

## Claim vs Observation

- Claimed (milestone Architecture field): C16. Observed in the committed diff: C16. Match.
- Observed but not claimed: none.
- C16 is claimed and observed, but it is not listed under `## Components` in architecture.md (only in Deviations D-M36-1); recorded as a fact about the document, not a mismatch in the claim.
- Seven uncommitted non-harness files appear in `git status --porcelain` (listed under Unmapped Files). They are outside the milestone's commits.
