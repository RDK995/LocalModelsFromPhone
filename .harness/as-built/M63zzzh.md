# As Built — M63zzzh

Baseline: ff379d83f1935cc4a167bc1de7660b77b2676b05
Change source: git diff ff379d83f1935cc4a167bc1de7660b77b2676b05 HEAD (committed range, `.harness/` excluded), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (test files only)"]
  C4 -.->|"test-only: imports createProject; drives createServer"| C16
```

Internal C16 edges (`jobs.ts` to `taskPlanFillTestFile.ts`, and the fill module to `taskGuards`, `taskPlan`, `taskPlanPlaceholder`) are inside one component and are not drawn. No runtime edge crosses a component boundary in this milestone.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/taskPlanFillTestFile.ts` (A), `server/src/jobs/taskPlanFillTestFile.test.ts` (A), `server/src/jobs/taskPlanPlaceholder.ts` (M; `testNameFor` exported) | Yes |
| C4 | Server HTTP layer (test files only) | `server/src/http/jobsPlanFillTestFile.test.ts` (A), `server/src/http/jobsPlanRedGreen.test.ts` (M) | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (tests) | C16 | Test-only: HTTP tests build the server and import the project creator | `server/src/http/jobsPlanFillTestFile.test.ts:5-6` and `server/src/http/jobsPlanRedGreen.test.ts:5-6` (`createServer` from `./server`, `createProject` from `../jobs/createProject`) |

No production (non-test) edge between components was found in the diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked, dated 2026-10-24, a report document. Not system code; no component. Outside this milestone's commit range. |
| `reports/Model roles and upgrade options.md` | Untracked, dated 2026-10-24, a report document. Not system code; no component. Outside this milestone's commit range. |
| `research_notes/Model roles and upgrade options/` (`claude_tier_routing.md`, `job_model_candidates.md`) | Untracked research notes dated 2026-10-24. Not system code; no component. Outside this milestone's commit range. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, dated 2026-11-07, its header names M63zx / FR144 (the e2e runner, C9 test tooling). It is not part of the committed M63zzzh range and is not M63zzzh content by its own header, so it is not attributed to this milestone. |

## Claim vs Observation

- Claimed component C16: observed (four files in `server/src/jobs/`).
- Observed component C4 (test files `server/src/http/jobsPlanFillTestFile.test.ts` and `server/src/http/jobsPlanRedGreen.test.ts`): not in the claimed components for this milestone.
