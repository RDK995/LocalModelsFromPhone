# As Built — M51zi

Baseline: 97111b1a907c41de6b3c114109544ff9ecc8b1f4
Change source: git diff 97111b1a907c41de6b3c114109544ff9ecc8b1f4 HEAD (branch m51zi-plan-check-fix-hints)

Uncommitted state at record time: `git status --porcelain` shows only `?? .harness/evidence/M51zi-review.log`, which is under `.harness/` and excluded from the change set. No uncommitted source changes.

Component source: `architecture.md` has no `### C16` heading under `## Components`. C16 is defined by deviation D-M36-1 (`## Deviations`, location `server/src/jobs/`). That is where this record takes C16 from.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (D-M36-1)"]
  C4["C4 — Server HTTP layer (context, pre-existing)"]
  C16 -->|"test-only: imports createServer and calls /v1/jobs over HTTP"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (D-M36-1) | `server/src/jobs/taskPlan.ts`, `server/src/jobs/taskPlan.test.ts`, `server/src/jobs/jobs.ts`, `server/src/http/jobsPlanTestOnlyTask.test.ts` | Yes (state.json `architecture` field: "C16 (jobs and projects, D-M36-1)") |

C4 appears in the diagram as context only. It is not a changed component in this milestone; the only changed file that touches it is a test file attributed to C16.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test file `server/src/http/jobsPlanTestOnlyTask.test.ts`) | C4 | Test imports the server factory and bearer-token setter and issues HTTP requests to C4's routes (`/v1/jobs`, `/v1/jobs/{id}`, `/v1/jobs/{id}/approve`) on a local port. Test only; production code is not changed to cross this boundary. | `import { createServer, setValidToken, type OllamaStateClient } from "./server";` and `fetch(\`http://127.0.0.1:${server.port}${path}\`...)` in the same file |

Intra-component imports added in this milestone (not boundary crossings, not drawn):
- `server/src/jobs/taskPlan.ts` → `server/src/jobs/taskGuards.ts` (`import { isTestFile } from "./taskGuards";`), both C16.
- `server/src/jobs/jobs.ts` → `server/src/jobs/taskPlan.ts` (`NEW_TEST_SAME_TASK_RULE` added to the existing import), both C16.
- `server/src/http/jobsPlanTestOnlyTask.test.ts` → `server/src/jobs/createProject.ts` and `server/src/jobs/taskPlan.ts`, both C16.

The planning request itself (`jobs.ts`, existing Ollama chat call) is unchanged in this milestone. Only its system-prompt string gained `NEW_TEST_SAME_TASK_RULE`, so no new C16 → C6 or C16 → C7 edge is drawn from this diff.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| (none) | All four changed files attributed. `server/src/http/jobsPlanTestOnlyTask.test.ts` sits under C4's location (`server/src/http/`), but its content tests C16 plan-check behaviour (M51zi-AC1/AC2/AC3) and so is attributed to C16. |

## Changed files (attribution detail)

| File | Status | Lines | Component |
| --- | --- | --- | --- |
| server/src/http/jobsPlanTestOnlyTask.test.ts | A | +140 | C16 (test) |
| server/src/jobs/jobs.ts | M | +1/-1 (import) +1/-1 (prompt string) | C16 |
| server/src/jobs/taskPlan.test.ts | M | +130 | C16 (test) |
| server/src/jobs/taskPlan.ts | M | +45/-11 | C16 |

Totals: 4 files, 308 insertions, 11 deletions.

## Claim vs Observation

No mismatch.
