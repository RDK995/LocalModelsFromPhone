# As Built — M63zzzzzp

Baseline: fd27e5ca5c0546e0d55962e6636a15d598b6ec51
Change source: git diff fd27e5ca5c0546e0d55962e6636a15d598b6ec51 HEAD (committed range, 4 files); plus `git status --porcelain --untracked-files=all` for uncommitted work (48 untracked paths outside `.harness/`, recorded below under Unmapped Files). HEAD at record time: 6fd65790.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context)"]
  C5["C5 — Model manager (context)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C16 -->|"test imports createServer; drives /v1/jobs routes (test only)"| C4
  C16 -->|"test imports createServer; drives /v1/features routes (test only)"| C4
  C16 -->|"test imports ModelManager (test only)"| C5
  C16 -->|"test imports GenerationManager (test only)"| C6
  C16 -->|"test imports OllamaClient (test only)"| C7
```

Notes on the diagram: the only production-code change is inside C16 (`jobs.ts`, `interactionDeps.ts`). No edge from C16 production code to C4, C5, C6 or C7 appears in the added lines of this milestone. The edges above come only from the two new test files. Process spawns in `jobs.ts` (`runCommandOnce`, `runTaskChecks`) run commands inside a job worktree and are not drawn as component edges. Intra-C16 imports (`./taskChecks`, `./interactionDeps`) are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (modified, 265 insertions, 34 deletions), `server/src/jobs/interactionDeps.ts` (modified, +25), `server/src/http/jobsRedScenariosClashWorkerRuns.test.ts` (added, 532 lines), `server/src/http/scenarioReviewRenderStep.test.ts` (added, 296 lines) | Yes |
| C4 | Server HTTP layer | none changed; touched as context by test imports | No (context only) |
| C5 | Model manager | none changed; touched as context by test import | No (context only) |
| C6 | Generation manager | none changed; touched as context by test import | No (context only) |
| C7 | Ollama client | none changed; touched as context by test import | No (context only) |

No `NEW-<name>` component was identified. Every changed production file is a C16 responsibility: job-side check logic (clash memory, same-shape re-lock, render-step detection, UI framework naming in the handoff note) and tests of that logic.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (jobsRedScenariosClashWorkerRuns.test.ts) | C4 | Test creates the HTTP server and calls `/v1/jobs`, `/v1/jobs/{id}`, `/v1/jobs/{id}/approve` | line 5 `import { createServer, setValidToken, type OllamaStateClient } from "./server";`; `createServer({` in test body |
| C16 (scenarioReviewRenderStep.test.ts) | C4 | Test creates the HTTP server and calls `/v1/features`, `/v1/features/{id}`, `/v1/features/{id}/plan/approve`, `/v1/jobs/{id}/cancel` | line 6 `import { createServer, ... } from "./server";`; `const server = createServer({` |
| C16 (scenarioReviewRenderStep.test.ts) | C5 | Test constructs the model manager | line 10 `import { ModelManager } from "../models/manager";` |
| C16 (scenarioReviewRenderStep.test.ts) | C6 | Test constructs the generation manager | line 9 `import { GenerationManager } from "../generations/manager";` |
| C16 (scenarioReviewRenderStep.test.ts) | C7 | Test constructs the Ollama client; a fake Ollama (`server/scripts/fake-ollama`, pre-existing, a test double) stands in for C11 | line 11 `import { OllamaClient } from "../ollama/client";`; line 14 `import { FAKE_REVIEW_MODEL, startFakeOllama } from "../../scripts/fake-ollama";` |

All five edges are test-only. None is a production-code edge added by this milestone.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and empty (0 lines). It sits in C16's location, but its name matches no agreed responsibility and it has no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked. Its header comment cites "M63zx / FR144 / AC142", a different milestone. It is not in this milestone's committed diff. Its responsibility (e2e runner package requests) matches no agreed component in `## Components`. |
| `server/fixtures/plan-replies/replies/*` (23 paths) | Untracked e2e run outputs dated 2026-11-11 to 2026-11-14 (plan and split replies). No code in this milestone's diff references them by path. Attribution to a component is not derivable from the files. |
| `server/fixtures/red-tests/tests/*` (9 paths) | Untracked e2e run outputs (red-test fixtures) of the same kind. Not referenced by this milestone's diff. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-graphic-src/` (5 paths), `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (10 paths in total) | Untracked documents and media under `reports/`. No component responsibility. |
| `research_notes/Model roles and upgrade options/` (4 paths) | Untracked research notes. No component responsibility. |

Count of untracked paths outside `.harness/`: 48 (23 + 9 plan and red-test fixtures = 32 under `server/fixtures/`; 10 under `reports/`; 4 under `research_notes/`; 1 under `server/scripts/`; 1 under `server/src/jobs/`).

## Claim vs Observation

- Claimed `C16` (milestone Architecture field): the committed diff contains C16 files. Matched.
- `C16` has no entry under `## Components` in `.harness/architecture.md` (which lists C1 to C15). C16 is defined only under `## Deviations`, entry `D-M36-1` (line 668), with Location `server/src/jobs/`, and extended by `D-M53-1` and `D-M54-1`.
- Untracked, uncommitted file `server/src/jobs/orkerTurn.ts` (empty) sits in C16's location. It is not in the committed diff.
- Test files import C4, C5, C6 and C7 code (test-only edges). None of those components is claimed by this milestone and none of their files changed. They appear here as context.
