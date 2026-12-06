# As Built — M63zzzzu

Baseline: 14ab363878c83334ecc23311ff23c1ee4b07e1ef
Change source: git diff 14ab3638 HEAD (4 committed files, `.harness/` excluded), plus `git status --porcelain` (36 untracked paths outside `.harness/`, recorded under Unmapped Files)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"type import ../generations/manager (pre-existing in jobs.ts)"| C6
  C16 -->|"type import ../ollama/client (pre-existing in jobs.ts)"| C7
  C16 -->|"test imports ./server, createServer; real routes /v1/features, /v1/jobs (test only)"| C4
  C16 -->|"test import ../models/manager (test only)"| C5
  C16 -->|"test import ../generations/manager (test only)"| C6
  C16 -->|"test import ../ollama/client (test only)"| C7
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/checkMenu.ts` (M); `server/src/jobs/jobs.ts` (M); `server/src/jobs/checkMenuLineBreak.test.ts` (A); `server/src/http/scenarioReviewUnanswerableObjection.test.ts` (A, tests C16 behaviour; file sits under C4's Location directory) | Yes — milestone Architecture field is C16 |
| C4 | Server HTTP layer (context) | No file changed; crossed by one test file's import of `./server` and its `/v1/features` and `/v1/jobs` route calls | No |
| C5 | Model manager (context) | No file changed; crossed by one test import | No |
| C6 | Generation manager (context) | No file changed; crossed by a type import in `jobs.ts` and one test import | No |
| C7 | Ollama client (context) | No file changed; crossed by a type import in `jobs.ts` and one test import | No |

C16 is not listed under `## Components` in `.harness/architecture.md` (that section ends at C15). Its agreed definition is in the deviation entry D-M36-1 (architecture.md, around line 668), with D-M53-1 extending it to the feature store.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/jobs/jobs.ts`) | C6 | Type import `OllamaChatClient` | `jobs.ts` line 9: `import type { OllamaChatClient } from "../generations/manager";` (pre-existing; this milestone did not add it) |
| C16 (`server/src/jobs/jobs.ts`) | C7 | Type imports `OllamaChatRequest`, `OllamaChatResponse` | `jobs.ts` line 10: `import type { ... } from "../ollama/client";` (pre-existing) |
| C16 (`server/src/http/scenarioReviewUnanswerableObjection.test.ts`) | C4 | Test imports `createServer`; real HTTP calls to `/v1/features`, `/v1/features/{id}`, `/v1/features/{id}/plan/approve`, `/v1/jobs/{id}` | Test file import `from "./server"`; `fetch` helpers around lines 120-121; route strings lines 143-150 |
| C16 (test) | C5 | Test import of model manager | Test file import `from "../models/manager"` |
| C16 (test) | C6 | Test import of generation manager | Test file import `from "../generations/manager"` |
| C16 (test) | C7 | Test import of Ollama client | Test file import `from "../ollama/client"` |

No production edge was added by this milestone. The two committed source changes (`checkMenu.ts`, `jobs.ts`) add no import lines (the new `unanswerableObjections` function and the `argStr` schema use existing types and identifiers). The fake Ollama used by the scenario test (`server/scripts/fake-ollama`) is test tooling, not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. No responsibility can be read from it. Its name does not match any agreed component file. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. Tests an e2e runner script (`./e2e-runner`) and its header cites M63zx / FR144 / AC142, not M63zzzzu. The e2e runner is not an agreed component. |
| `server/fixtures/plan-replies/replies/*.json` (16 files, dated 2026-11-11) | Untracked recorded model replies from earlier e2e runs, predating the baseline. Not in any milestone commit. Purpose inferred only from the directory name. |
| `server/fixtures/red-tests/tests/*.json` (11 files, dated 2026-11-11) | Untracked recorded test outputs from earlier e2e runs, predating the baseline. Not in any milestone commit. Purpose inferred only from the directory name. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png` (6 paths) | Untracked documents and media under `reports/`. Not system code and not in the agreed architecture. |
| `research_notes/Model roles and upgrade options/` (1 path) | Untracked notes directory. Not system code and not in the agreed architecture. |

Count of untracked paths listed above: 36 (orkerTurn 1, e2e test 1, plan-replies 16, red-tests 11, reports 6, research_notes 1). Total change set: 4 committed plus 36 untracked = 40 files.

## Claim vs Observation

No mismatch. The claimed component C16 is present in the diff (both source files and both new test files). No component was observed that was not claimed, other than the context components C4, C5, C6 and C7, which were crossed by imports only and not changed.

Notes for the reviewer, not graded here:
- The scenario test's file location (`server/src/http/`) is C4's Location directory, while its content tests C16 behaviour. It is attributed to C16 by content.
- `server/src/jobs/orkerTurn.ts` is an empty untracked file inside C16's Location directory. It is in the working tree, not in the milestone's commits.
