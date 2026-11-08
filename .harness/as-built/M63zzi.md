# As Built — M63zzi

Baseline: c698c118
Change source: git diff c698c118 HEAD, plus `git status --porcelain` (uncommitted files outside `.harness/` included in the change set)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (server/scripts, uncommitted)"]
  C16 -->|"test harness calls createServer()"| C4
```

C9 is drawn with no edge: the only file attributed to it has no import or call into another component's files.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | server/src/http/jobsImpossibleGiven.test.ts (A); server/src/jobs/importCorrections.ts (M); server/src/jobs/importCorrections.test.ts (M); server/src/jobs/jobStore.ts (M); server/src/jobs/jobs.ts (M); server/src/jobs/redGate.ts (M); server/src/jobs/redGateGivenWhen.test.ts (A); server/src/jobs/stepTraps.ts (M); server/src/jobs/stepTraps.test.ts (M) | Yes, in the Architecture field. Not in the `## Components` section of architecture.md (C1–C15 only). Defined by deviation record D-M36-1 (Location `server/src/jobs/`). |
| C9 | Mac ops tooling | server/scripts/e2e-runner-package.test.ts (untracked, not in the commit range) | No. Placed in the C9 role by deviation records D-M63zi-1 and D-M63zs-1; the agreed C9 Location is `ops/`. |

C4 appears in the diagram as context only. No C4 file is in the change set.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C4 | Test harness imports and calls the server factory (`createServer`, `setValidToken`) to drive the job API | `server/src/http/jobsImpossibleGiven.test.ts` line 5: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Not drawn: `server/src/jobs/jobs.ts` lines 9 and 10 import types from `../generations/manager` (C6) and `../ollama/client` (C7). Both lines exist before this milestone and are not in the diff, so they are not drawn as milestone edges.

Intra-component imports (for example `stepTraps.ts` importing `worldValuesSet` from `importCorrections.ts`, and `redGate.ts` importing from `./scenarios`) are inside C16 and are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| reports/M51 series audit.md | Untracked document. Not code for any agreed or new component. |
| reports/Model roles and upgrade options.md | Untracked document. Not code for any agreed or new component. |
| research_notes/Model roles and upgrade options/claude_tier_routing.md | Untracked research note. Not code for any agreed or new component. |
| research_notes/Model roles and upgrade options/runtime_reliability_levers.md | Untracked research note. Not code for any agreed or new component. |
| research_notes/Model roles and upgrade options/job_model_candidates.md | Untracked research note. Not code for any agreed or new component. |
| research_notes/Model roles and upgrade options/review_chat_research_models.md | Untracked research note. Not code for any agreed or new component. |

Attributed: 10 of 16 files (9 committed, 1 untracked script).

## Claim vs Observation

- The claimed component C16 is present in the diff (9 committed files).
- C16 is claimed but has no entry in the `## Components` section of `.harness/architecture.md`, which lists C1–C15 only. Its definition is in deviation record D-M36-1.
- C9 is observed (`server/scripts/e2e-runner-package.test.ts`) but was not claimed.
- `server/scripts/e2e-runner-package.test.ts` is uncommitted (untracked). It is outside the commit range `c698c118..HEAD`.
