# As Built — M63zzzzza

Baseline: c920baa6c9503f1e77968a9476821ebac7b96226
Change source: git diff c920baa6 HEAD (4 commits: 4fa56632, 943b5271, 3b8bce23, 99e5eb70) plus `git status --porcelain` for uncommitted entries outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (red-stage rules table)"]
  C6["C6 — Generation manager (context)"]
  C7["C7 — Ollama client (context)"]
  C9["C9 — Mac ops tooling (context; uncommitted test file changed)"]
  C16 -->|"type import OllamaChatClient (jobs.ts:9)"| C6
  C16 -->|"type import OllamaChatRequest / OllamaChatResponse (jobs.ts:10)"| C7
  C16 -->|"type import RedTestFixture (redReplay.ts:8)"| C9
```

Notes on the diagram:
- Only C16 is claimed. C6, C7 and C9 are drawn as context: C16's files cross into them, but this milestone did not change any of their files (the C9 file is an uncommitted test that imports only from `server/scripts/e2e-runner`).
- Edges between files inside C16 (for example `redRules.ts` importing `redEndings.ts`, `redCrash.ts`, `redPaths.ts`) are intra-component and are not drawn.
- Type-only imports are counted as edges because they are import statements in the component's code.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, red-stage rules and detectors) | 62 (39 committed: 38 modified/added under `server/src/jobs/` and 1 deleted `redContent.ts`; 23 uncommitted fixture JSON under `server/fixtures/plan-replies/` and `server/fixtures/red-tests/`) | Yes |
| C9 | Mac ops tooling (`server/scripts/`, test tooling role per D-M63zi-1 / D-M63zs-1) | 1 (uncommitted: `server/scripts/e2e-runner-package.test.ts`) | No |

Attribution basis for C16: `architecture.md` D-M36-1 places the job lifecycle and job code in C16 at `server/src/jobs/`. The red stage is job code in that directory, so the red-stage files (`redRules.ts` new; `redContent.ts` deleted; `redCrash.ts`, `redEditCheck.ts`, `redGate.ts`, `redGatePython.ts`, `redGateTypescript.ts`, `redPaths.ts`, `redReplay.ts`, `redTaskFileImport.ts`, `redTestShape.ts`, `taskRedGreen.ts`, `jobs.ts`, and their tests) are attributed to C16. No `NEW-` component was created: no file in the change set falls outside C16's stated location and responsibility.

Attribution basis for the 23 fixture files: `server/src/jobs/gateCorpus.test.ts` reads `server/fixtures/red-tests/tests` (line 32) and `server/fixtures/plan-replies/replies` (line 105). They are test data for a C16 test and are attributed to C16. They are untracked, so they are not in the commit range.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 | C6 (context) | Type `OllamaChatClient` from the generation manager (pre-existing line, in a changed file) | `server/src/jobs/jobs.ts:9`: `import type { OllamaChatClient } from "../generations/manager";` |
| C16 | C7 (context) | Types `OllamaChatRequest`, `OllamaChatResponse` from the Ollama client (pre-existing line, in a changed file) | `server/src/jobs/jobs.ts:10`: `import type { OllamaChatRequest, OllamaChatResponse } from "../ollama/client";` |
| C16 | C9 (context) | Type `RedTestFixture` from the red-test collect script | `server/src/jobs/redReplay.ts:8`: `import type { RedTestFixture } from "../../scripts/red-test-collect";`. Same import in `redReplay.test.ts:3`, `redReplayCertain.test.ts:3`, `redTestShapeRootSlash.test.ts:4`, `redUnrenderedPropsReplay.test.ts:4` |

Not observed:
- No C16 to C4 (HTTP), C1/C2 (phone), or C3 edge appears in the change set.
- `server/scripts/e2e-runner-package.test.ts` has no import outside `server/scripts/` (`./e2e-runner`, `node:*`, `bun:test`). No C9 to C16 edge is cited from it.
- No new HTTP route string, spawn, or network call was found in the changed files for this milestone.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name matches no tracked file (the tracked file is `workerTurn.ts`). An empty file has no responsibility to attribute. |
| `reports/M51 series audit.md` | Untracked report document. Not system code; no component's responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document. Not system code; no component's responsibility. |
| `reports/linkedin-graphic-src/` | Untracked directory of graphic source. Not system code; no component's responsibility. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file. Not system code; no component's responsibility. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file. Not system code; no component's responsibility. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file. Not system code; no component's responsibility. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes directory. Not system code; no component's responsibility. |

## Claim vs Observation

- Claimed `C16`: observed. The committed diff contains the red-stage rules table (`server/src/jobs/redRules.ts`, added) and its consumers under `server/src/jobs/`.
- Observed `C9` (`server/scripts/e2e-runner-package.test.ts`, uncommitted, untracked): not in Claimed Components.
- Unclaimed and uncommitted entries under `reports/`, `research_notes/`, and the empty `server/src/jobs/orkerTurn.ts` are listed under Unmapped Files, not as components.
