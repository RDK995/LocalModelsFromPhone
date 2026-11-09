# As Built — M63zzzc

Baseline: 9ef0fe8ac5ef4f2e951bcd5b6950f27328722f0a
Change source: git diff 9ef0fe8ac5ef4f2e951bcd5b6950f27328722f0a HEAD (branch m63zzzc-placeholder-test-tsconfig, commit 5e9b1876 for T2 and 027dae24 for T1), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C9["C9 — Mac ops tooling (uncommitted, not claimed)"]
  C16 -->|"test imports createServer from ./server"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified, +11 lines); `server/src/jobs/taskPlanPlaceholder.ts` (added); `server/src/jobs/taskPlanPlaceholder.test.ts` (added); `server/src/http/jobsPlanPlaceholderTsconfig.test.ts` (added, a C16 behaviour test that runs through C4's `createServer`; its path is under C4's folder) | Yes (the milestone's Architecture field names C16) |
| C9 | Mac ops tooling | `server/scripts/e2e-runner-package.test.ts` (untracked, not committed; its header says M63zx / FR144 / AC142) | No |
| C4 | Server HTTP layer | No file in the change set. Context only: imported by one test file | No (context, not observed as changed) |

Notes on attribution:
- `taskPlanPlaceholder.ts` implements FR173 (kit placeholder test file replacement and tsconfig.json addition for `.tsx` tasks). `jobs.ts` calls `fixPlaceholderAndTsconfig` in two places (accepted job plan, and accepted split), which is where those helpers are used.
- `e2e-runner-package.test.ts` tests `packageAnswerFor` and `runFeature` from `./e2e-runner`. It runs against a stub server on a loopback port that it starts itself. It does not import C4 code. Its request paths (`/v1/projects`, `/v1/features`, `/v1/jobs/...`) are strings in the stub, not a code edge to C4.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 | Test-only import of the HTTP server factory and token helper from a C16 test that sits in C4's folder | `server/src/http/jobsPlanPlaceholderTsconfig.test.ts`: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn as edges:
- `jobs.ts` → `taskPlanPlaceholder.ts`, `taskPlan.ts`, `taskGuards.ts`: all inside C16 (same folder), so not a component boundary.
- `jobsPlanPlaceholderTsconfig.test.ts` → `../jobs/createProject`: inside C16.
- `taskPlanPlaceholder.ts` reads `tsconfig.json` from the job's worktree with `readFileSync`. That is a filesystem read of the project, not a component.
- `e2e-runner-package.test.ts` → `./e2e-runner`: within C9's folder, and `e2e-runner.ts` is not in this change set, so its own calls were not read for this record.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document. It is not code and does not constitute any agreed component's responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document. Same reason. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Same reason. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Same reason. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Same reason. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Same reason. |

## Claim vs Observation

- Claimed C16: present in the diff (`server/src/jobs/jobs.ts`, `server/src/jobs/taskPlanPlaceholder.ts`, and their tests).
- Observed C9 (`server/scripts/e2e-runner-package.test.ts`): not in the milestone's Architecture claim. The file is untracked, so it is not in the commit range, and its header names M63zx.
- Uncommitted work: `git status --porcelain` (excluding `.harness/`) lists `e2e-runner-package.test.ts` and the six report and research files above. The rule is that uncommitted files still belong in the change set, so they are recorded here. The first four files are committed; the untracked files are not.
