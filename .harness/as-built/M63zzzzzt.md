# As Built — M63zzzzzt

Baseline: e1b9bad1677d88026f93b139532eed5a8c170328
Change source: git diff e1b9bad1677d88026f93b139532eed5a8c170328 HEAD (committed: T1 c8786fcc, T2 7f0cccb1, plus the planning and baseline commits e1c515ea, e1b9bad1 excluded as non-code); plus `git status --porcelain` for uncommitted work outside `.harness/`.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (changed; defined in D-M36-1)"]
  C4["C4 — Server HTTP layer (context, test-only)"]
  C5["C5 — Model manager (context, test-only)"]
  C6["C6 — Generation manager (context, test-only)"]
  C7["C7 — Ollama client (context, test-only)"]
  C16 -->|"test imports createServer (scenarioReviewFeatureCheckInteraction.test.ts:6)"| C4
  C16 -->|"test imports ModelManager (:10)"| C5
  C16 -->|"test imports GenerationManager (:9)"| C6
  C16 -->|"test imports OllamaClient (:11)"| C7
```

Production code in this milestone has no cross-component edge. The changes to `checkMenu.ts` and `jobs.ts` stay inside C16.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined in D-M36-1, not in the `## Components` list) | `server/src/jobs/checkMenu.ts` (M), `server/src/jobs/jobs.ts` (M), `server/src/jobs/checkMenuTestRunnerOutput.test.ts` (A), `server/src/http/scenarioReviewFeatureCheckInteraction.test.ts` (A, see Unmapped note on location) | Yes (the milestone's `Architecture: C16`) |
| C4 | Server HTTP layer | none changed; crossed by one test import | No (context) |
| C5 | Model manager | none changed; crossed by one test import | No (context) |
| C6 | Generation manager | none changed; crossed by one test import | No (context) |
| C7 | Ollama client | none changed; crossed by one test import | No (context) |

Attribution of the scenarioReview test: it exercises C16 feature checks (`FeatureStore`, `createProject`, feature-check interaction), so it is attributed to C16 even though it sits in `server/src/http/`, the directory of C4.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (test) | C4 | Test calls `createServer` and `setValidToken` | `server/src/http/scenarioReviewFeatureCheckInteraction.test.ts:6` (`import { createServer, setValidToken, type OllamaStateClient } from "./server"`) |
| C16 (test) | C5 | Test constructs `ModelManager` | `server/src/http/scenarioReviewFeatureCheckInteraction.test.ts:10` |
| C16 (test) | C6 | Test constructs `GenerationManager` | `server/src/http/scenarioReviewFeatureCheckInteraction.test.ts:9` |
| C16 (test) | C7 | Test constructs `OllamaClient` | `server/src/http/scenarioReviewFeatureCheckInteraction.test.ts:11` |

Edges not drawn, with reason:
- `checkMenuTestRunnerOutput.test.ts` imports `./checkMenu` (C16 to C16), so not a boundary crossing.
- `checkMenu.ts` imports `./packageInstall` and `./scenarios` (C16 to C16).
- `jobs.ts` calls `checkMenuProposal` from `./checkMenu` (C16 to C16, line 66 import; calls at lines 5395, 5509).
- `checkMenu.ts` comment says BOOLEAN_ATTRIBUTES must match `server/check-menu/typescript/ken-menu.steps.ts`. That is a text-level mirror with no import, so no edge is drawn.
- `server/scripts/fake-ollama.ts` is imported by the scenarioReview test (`:12`). It is a pre-existing test helper outside the agreed components and outside this change set, so it is not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` (untracked, 0 bytes) | Empty file with a name that matches no component or responsibility. No file in the repository imports it (grep matches for the substring are `workerTurn...` names, not this file). |
| `server/scripts/e2e-runner-package.test.ts` (untracked) | Test for the harness's e2e runner (header names M63zx, FR144/AC142). It is harness loop tooling, not one of the agreed components, and it is not part of this milestone's commits. |
| `server/fixtures/plan-replies/replies/*.json` (40 untracked files) | Generated fixture replies for the harness's planning loop. Not system code; not a component responsibility; not in this milestone's commits. |
| `server/fixtures/red-tests/tests/*.json` (23 untracked files) | Generated fixture tests for the harness's red-test step. Same reason as above. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` (2 files) | Written reports, not system code. |
| `research_notes/Model roles and upgrade options/*.md` (4 files) | Research notes, not system code. |
| `reports/linkedin-graphic-src/*` (5 files), `reports/linkedin-self-fixing-loop.{gif,mp4,png}` (3 files) | Marketing graphic sources and renders, not system code. |

Total untracked outside `.harness/`: 79 files. Committed change set: 4 files. Attributed: 4 of 83.

## Claim vs Observation

- Claimed `C16`; the diff contains C16 code (`checkMenu.ts`, `jobs.ts`, two test files). Match.
- C16 is not in the `## Components` list of `architecture.md` (that list stops at C15). It is defined in `### D-M36-1` at `.harness/architecture.md:668`, with location `server/src/jobs/`. The attribution above uses that definition.
- C4, C5, C6 and C7 are crossed by one test file but were not claimed. They are marked context and no change was made to them in this milestone.
- Uncommitted work exists: 79 untracked files outside `.harness/` (listed above). None of them is a committed part of this milestone.
