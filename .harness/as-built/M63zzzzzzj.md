# As Built — M63zzzzzzj

Baseline: 879dc72ff252349ba69aca741240eabff6de720a
Change source: git diff 879dc72ff252349ba69aca741240eabff6de720a HEAD (committed, 10 files, excluding `.harness/`) plus `git status --porcelain` (uncommitted, 111 files, excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (unplanned in Components; defined by D-M36-1)"]
  C4["C4 — Server HTTP layer (context)"]
  C9["C9 — Mac ops tooling (test tooling, not claimed)"]
  C16 -->|"test-only: createServer() and /v1/jobs routes"| C4
```

Notes on the diagram:
- Only C16 is claimed by this milestone. C4 appears as context because three committed test files in `server/src/http/` import from it.
- C9 appears because one uncommitted file, `server/scripts/e2e-runner-package.test.ts`, sits in the test tooling folder that the architecture's deviations (D-M63zi-1, D-M63zs-1) place under C9's role. It has no observed edge to another component.
- Imports between C16 modules (`jobs.ts` to `knownRepairs.ts` to `redRules.ts`, and `taskRedGreen.ts` to `redRules.ts`) are internal to C16 and are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 105: 10 committed (`server/src/jobs/jobs.ts`, `knownRepairs.ts`, `knownRepairs.test.ts`, `knownRepairsContainerText.test.ts`, `redRules.ts`, `redContainerText.test.ts`, `taskRedGreen.ts`, `server/src/http/jobsContainerTextQuestion.test.ts`, `jobsOffLimitsContainerText.test.ts`, `jobsRedContainerText.test.ts`); 95 uncommitted replay fixtures (58 under `server/fixtures/plan-replies/replies/`, 37 under `server/fixtures/red-tests/tests/`) | Yes (`Architecture: C16` in the milestone block). Note: `## Components` in `architecture.md` lists only C1 to C15; C16 is defined in deviation D-M36-1. |
| C9 | Mac ops tooling (test tooling) | 1 uncommitted: `server/scripts/e2e-runner-package.test.ts` | No |
| C4 | Server HTTP layer (context only, not a file owner in this milestone) | 0 attributed; touched only as an import target | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (route tests in `server/src/http/`) | C4 (`server/src/http/server.ts`) | Test-only: `createServer`, `setValidToken` and `OllamaStateClient` are imported and the job routes are called | `server/src/http/jobsContainerTextQuestion.test.ts:5` (`import { createServer, setValidToken, type OllamaStateClient } from "./server";`), same import at line 5 of `jobsOffLimitsContainerText.test.ts` and `jobsRedContainerText.test.ts`; route strings `/v1/jobs`, `/v1/jobs/${id}/approve`, `/v1/jobs/${id}/task-question` at `jobsContainerTextQuestion.test.ts:105, 110, 118` |

No new production edge to C7 (Ollama client) or any other component was observed in the diff. The `jobs.ts` hunks add calls to `offLimitsBlock` and `knownRepairsFirst`, which already exist at baseline; no added line in `jobs.ts` references `ollama`, `reviewModel` or `featureModelChat`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and 0 bytes. The name is not a recognisable responsibility, and no content exists to attribute. |
| `reports/M51 series audit.md` | Report document outside any component's Location (not server or mobile code). |
| `reports/Model roles and upgrade options.md` | Report document outside any component's Location. |
| `reports/linkedin-graphic-src/` (5 files) | Marketing or report graphics outside any component's Location. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` (3 files) | Media output outside any component's Location. |
| `research_notes/Model roles and upgrade options/` (4 files) | Research notes outside any component's Location. |

## Claim vs Observation

- The milestone's AC4 says "this run's plan-replay and red-test fixtures are committed". At the time of recording, all 95 fixture files under `server/fixtures/plan-replies/replies/` and `server/fixtures/red-tests/tests/` are untracked (`??` in `git status --porcelain`), so none of them is in the committed diff.
- `Claimed Components` lists C16 only. C9 (`server/scripts/e2e-runner-package.test.ts`, uncommitted) was observed and is not claimed.
- The claimed component C16 is not in the `## Components` section of `architecture.md` (which ends at C15). Its definition is in deviation D-M36-1.
- The `server/src/jobs/orkerTurn.ts` file (0 bytes, untracked) is in the working tree and is not attributed to any component.
- Uncommitted report and research folders are present in the working tree (see Unmapped Files).
