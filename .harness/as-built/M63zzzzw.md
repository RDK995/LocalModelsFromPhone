# As Built — M63zzzzw

Baseline: cd97ba2afcd3e278f77b9b5b1c729542f2703761
Change source: git diff cd97ba2afcd3e278f77b9b5b1c729542f2703761 HEAD (committed change set, 3 files); `git status --porcelain` run and its 36 uncommitted non-`.harness/` entries recorded under Unmapped Files.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (jobs.ts, job scenario review)"]
  C4["C4 — Server HTTP layer (context)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -.->|"test-only: imports createServer (scenarioReviewLabelledNames.test.ts line 6)"| C4
  C16 -.->|"test-only: imports ModelManager (line 10)"| C5
  C16 -.->|"test-only: imports GenerationManager (line 9)"| C6
  C16 -.->|"test-only: imports OllamaClient (line 11)"| C7
```

No production (non-test) edge crosses a component boundary in this milestone. The new `matchReviewScenarioNames` is called from `JobService` in the same file (`server/src/jobs/jobs.ts` line 5134), which is internal to C16.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (job lifecycle, scenario review) | `server/src/jobs/jobs.ts` (M, +32/+2 lines: exported pure helper `matchReviewScenarioNames` at ~408, call after the review verdict at ~5134); `server/src/jobs/reviewScenarioNames.test.ts` (A, unit tests of the helper); `server/src/http/scenarioReviewLabelledNames.test.ts` (A, replay of run kx2of4 through the routes) | Yes (milestone Architecture field: C16) |
| C4 | Server HTTP layer | context only, touched by the replay test's import; no file of C4 changed | Not claimed by this milestone (context) |
| C5 | Model manager | context only, touched by the replay test's import; no file changed | Not claimed by this milestone (context) |
| C6 | Generation manager | context only, touched by the replay test's import; no file changed | Not claimed by this milestone (context) |
| C7 | Ollama client | context only, touched by the replay test's import; no file changed | Not claimed by this milestone (context) |

Note: `architecture.md` `## Components` lists C1 to C15 only. C16 is defined in decision D-M36-1 (`.harness/architecture.md` line 668) and later decisions, not in `## Components`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test-only import of `createServer` and `setValidToken` to drive real routes | `server/src/http/scenarioReviewLabelledNames.test.ts` line 6: `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |
| C16 (test) | C5 | Test-only construction of `ModelManager` | same file, line 10: `import { ModelManager } from "../models/manager";` |
| C16 (test) | C6 | Test-only construction of `GenerationManager` | same file, line 9: `import { GenerationManager } from "../generations/manager";` |
| C16 (test) | C7 | Test-only construction of `OllamaClient` against a fake Ollama | same file, line 11: `import { OllamaClient } from "../ollama/client";` |

Not drawn: `server/src/jobs/reviewScenarioNames.test.ts` imports only `./jobs` (C16, internal). The `startFakeOllama` helper imported from `server/scripts/fake-ollama` (line 12 of the replay test) is a test double, not in this change set, and is not drawn as a component.

Edges Observed: 4 (all test-only; 0 production boundary crossings).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. Name matches no agreed responsibility. Not in the baseline..HEAD range. The milestone's Follow-ups record uncommitted files of this kind as pre-existing and left alone. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, 11519 bytes. A test of the e2e runner script (`./e2e-runner`), which is harness tooling, not an agreed component. Not in the baseline..HEAD range; the Follow-ups list it as pre-existing. |
| `server/fixtures/plan-replies/replies/*.json` (16 files) | Untracked fixture data for plan replays. No agreed component owns fixture data. Not in the baseline..HEAD range; the Follow-ups list them as pre-existing. |
| `server/fixtures/red-tests/tests/*.json` (11 files) | Untracked fixture data for red-test replays. Same reason as above. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (6 entries) | Untracked report and media material outside `server/` and `.harness/`. No agreed component. Not part of the milestone; the Follow-ups list `reports/` as pre-existing. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes outside `server/` and `.harness/`. No agreed component. Not part of the milestone. |

Totals: committed change set 3 files, all attributed to C16. Uncommitted non-`.harness/` entries 36, all in Unmapped Files (0 attributed).

## Claim vs Observation

- The milestone's Architecture field claims C16. The diff contains C16 (jobs.ts and both new test files), so the claimed component is observed.
- No component was observed that was not claimed. No `NEW-` component was identified.
- C4 to C7 appear only as test-only import targets in the replay test. They are context and were not claimed by this milestone.
- Documentation observation: C16 has no entry under `## Components` in `.harness/architecture.md` (which ends at C15). Its definition sits in decision D-M36-1 (line 668). The claim references it by id only.
- Consistent with the milestone's Evidence: no existing test file changed (only A and M entries in the diff); jobs.ts diff is insertions only (303 insertions across 3 files, 0 deletions).
