# As Built — M63zzz

Baseline: 8065aa19c55a2b723f22525301dd0490615770a4
Change source: git diff 8065aa19c55a2b723f22525301dd0490615770a4 HEAD (branch m63zzz-shared-scenario-later-task; commits 44cfe705, a5bc2708, 24f595e6) plus uncommitted files from `git status --porcelain` (listed below)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  E2E["server/scripts/e2e-runner.ts (context, unchanged)"]
  NEWE2E["NEW-e2e-runner-tests (unplanned, uncommitted)"]
  C16 -->|"test drives POST /v1/jobs through createServer"| C4
  NEWE2E -->|"test imports packageAnswerFor, runFeature"| E2E
```

Notes on the diagram: the only production code changed is inside C16. The edge to C4 exists only in a test file (`server/src/http/jobsPlanSharedScenario.test.ts`). The `NEW-e2e-runner-tests` node is test code for a harness script (`server/scripts/e2e-runner.ts`, tracked in HEAD, not changed by this milestone) that is outside the agreed architecture and is not part of the committed M63zzz diff.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified); `server/src/jobs/taskPlan.ts` (modified); `server/src/jobs/taskPlanSharedScenario.test.ts` (added); `server/src/http/jobsPlanSharedScenario.test.ts` (added, test of C16 behaviour through C4 routes) | Yes (Claimed Components lists C16) |
| NEW-e2e-runner-tests | e2e harness package-request tests (FR144) | `server/scripts/e2e-runner-package.test.ts` (untracked; header names M63zx) | No (not in agreed architecture) |
| C4 (context only) | Server HTTP layer | not changed; crossed by one test import | Not claimed for this milestone |

Note on C16 in the document: `architecture.md` `## Components` lists C1–C15 only. C16 is defined in decision record `D-M36-1` (line 668) with location `server/src/jobs/`, and is referenced again in `D-M53-1` and `D-M54-1`. The attribution above uses that definition.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test calls `createServer`, `setValidToken`, and the `OllamaStateClient` type from C4, then drives `POST /v1/jobs` (route strings at lines 108, 112 and 64/99 of the test) | `server/src/http/jobsPlanSharedScenario.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 (test) | C16 | Test imports `createProject` from the jobs folder | `server/src/http/jobsPlanSharedScenario.test.ts` line 6: `import { createProject } from "../jobs/createProject";` |
| C16 (test) | C16 | Test imports `gateSharedScenariosLate` and `planChecks` | `server/src/jobs/taskPlanSharedScenario.test.ts` lines 1–3 |
| C16 (internal) | C16 | `jobs.ts` imports `gateSharedScenariosLate` from `./taskPlan` and calls it at the accepted-plan and accepted-split points, pushing `plan_normalised` events | `server/src/jobs/jobs.ts` (added import in the `./taskPlan` import block; calls in `JobService` plan and split paths) |
| NEW-e2e-runner-tests | e2e runner module (`server/scripts/e2e-runner.ts`, tracked in HEAD, not changed here) | Test imports `packageAnswerFor`, `runFeature` and types | `server/scripts/e2e-runner-package.test.ts` line 6: `import { packageAnswerFor, runFeature, type FeatureDefinition, type RunResult } from "./e2e-runner";` |

No edge is drawn from C16 to C6 or C7. `jobs.ts` imports from `../generations/manager` and `../ollama/client` already existed at baseline (lines 9–10, unchanged by this diff), and the milestone's added lines do not add a new call into either.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Markdown audit report about the M51 series, not source code or a system responsibility. Untracked. |
| `reports/Model roles and upgrade options.md` | Markdown report on model roles and upgrades, not a system responsibility. Untracked. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Research note, not a system responsibility. Untracked. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Research note, not a system responsibility. Untracked. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Research note, not a system responsibility. Untracked. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Research note, not a system responsibility. Untracked. |

## Claim vs Observation

- Claimed `C16`: observed. Production changes are in `server/src/jobs/` (`jobs.ts`, `taskPlan.ts`), which is C16's stated location.
- `C16` is not in `architecture.md` `## Components` (only C1–C15 are listed there). Its definition is in decision record `D-M36-1`. This is a document-structure observation only.
- Observed but not claimed: `NEW-e2e-runner-tests` (`server/scripts/e2e-runner-package.test.ts`). It is an untracked file, not part of the three commits on the branch, and its header names M63zx rather than M63zzz.
- Untracked files outside `.harness/` (the six Unmapped entries above) sit in the working tree. They are not part of any committed milestone change.
- Summary counts: 11 files in the change set (4 committed, 7 uncommitted); 5 attributed, 6 Unmapped. Claimed components not found in the diff: none.
