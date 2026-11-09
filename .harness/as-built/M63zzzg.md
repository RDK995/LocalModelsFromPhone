# As Built — M63zzzg

Baseline: 6287c9012c918525b21a837a62b48d7ef83a2f5b
Change source: git diff 6287c9012c918525b21a837a62b48d7ef83a2f5b HEAD (committed range, 6 files), plus git status --porcelain for uncommitted and untracked files outside .harness/ (7 files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  NEWE2E["NEW-e2e-harness (unplanned, untracked test)"]
  C16 -->|"test only: jobsPlanScenarioFiles.test.ts imports createServer, setValidToken from ./server"| C4
```

Notes on the diagram:
- Every production file in the committed range is inside C16. Its imports between `jobs.ts`, `taskPlanScenarioFiles.ts` and `settledCommandScenarios.ts` stay inside C16 and are not drawn as component edges.
- The only cross-component edge is test-only (C16 test file into C4).
- `NEW-e2e-harness` is not connected by any edge in the diagram. Its file imports the pre-existing `server/scripts/e2e-runner.ts`, which is outside this change set.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/settledCommandScenarios.ts` (M), `server/src/jobs/settledCommandScenarios.test.ts` (M), `server/src/jobs/taskPlanScenarioFiles.ts` (A), `server/src/jobs/taskPlanScenarioFiles.test.ts` (A), `server/src/http/jobsPlanScenarioFiles.test.ts` (A, test of C16 through C4's `createServer`) | Yes (Architecture field: C16). Note: C16 is defined in decision D-M36-1 (architecture.md line 668), not in the `## Components` list, which holds C1–C15. |
| NEW-e2e-harness | End-to-end runner tests (unplanned) | `server/scripts/e2e-runner-package.test.ts` (untracked, not in the commit range) | No |
| C4 (context only) | Server HTTP layer | Not changed by this milestone. Crossed into by `server/src/http/jobsPlanScenarioFiles.test.ts`. | Not claimed for this milestone |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsPlanScenarioFiles.test.ts`) | C4 (`server/src/http/server.ts`) | Test-only import of `createServer`, `setValidToken`, `OllamaStateClient` | `server/src/http/jobsPlanScenarioFiles.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Intra-component imports, not drawn as component edges (all within C16):
- `server/src/jobs/jobs.ts` → `server/src/jobs/taskPlanScenarioFiles.ts`: line 50 import of `filesAddedDetail`, `placeScenariosWhereTheirFilesAre`, `scenarioMovedDetail`. Call sites at lines 75 and 2848/3191 (`placeScenariosByFiles`, used in both plan-accept paths).
- `server/src/jobs/taskPlanScenarioFiles.ts` → `server/src/jobs/settledCommandScenarios.ts`: line 10 import of `scenarioFilePaths`.
- `server/src/jobs/taskPlanScenarioFiles.ts` → `server/src/jobs/taskPlan.ts` and `server/src/jobs/scenarios.ts`: type-only imports, lines 8–9.
- `server/src/jobs/jobs.ts` → `server/src/jobs/settledCommandScenarios.ts`: pre-existing import (line 43), not added by this milestone.
- `server/src/http/jobsPlanScenarioFiles.test.ts` → `server/src/jobs/createProject.ts`: import line 6 (C16 to C16).
- `server/scripts/e2e-runner-package.test.ts` → `server/scripts/e2e-runner.ts`: import of `packageAnswerFor`, `runFeature`, types. `e2e-runner.ts` is pre-existing and not in this change set.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked Markdown report. Not system code, and it does not constitute any agreed or new component. Mtime Oct 24. |
| `reports/Model roles and upgrade options.md` | Untracked Markdown report. Not system code. Mtime Oct 24. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Not system code. Mtime Oct 24. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Not system code. Mtime Oct 24. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Not system code. Mtime Oct 24. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Not system code. Mtime Oct 24. |

## Claim vs Observation

- `Claimed Components` lists C16. The diff contains files that constitute C16 (`server/src/jobs/`), so the claim is matched.
- C16 is not in the `## Components` section of `.harness/architecture.md` (that section holds C1–C15). It is defined in decision D-M36-1 (line 668) and later decisions. The milestone's claim therefore refers to an id that appears in the decisions section, not the components section.
- `NEW-e2e-harness` (`server/scripts/e2e-runner-package.test.ts`) is observed but not claimed. It is untracked, so it is outside the commit range `6287c901..HEAD`. Its mtime is Nov 7 17:20.
- C4 is crossed into by a test file only. C4 is not claimed by this milestone and no C4 files changed.
- Six untracked files (two reports, four research notes) appear in `git status` and are not system code. They are listed under Unmapped Files.
