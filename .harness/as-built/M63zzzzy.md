# As Built — M63zzzzy

Baseline: 280ad7b0770dd55af84b5ceef59a7add4c3312ec
Change source: git diff 280ad7b0770dd55af84b5ceef59a7add4c3312ec HEAD (87 files, `.harness/` excluded), plus `git status --porcelain -uall` for uncommitted files (41 untracked, `.harness/` excluded). HEAD at recording: 0d73fa9f on branch m63zzzzy-gate-corpus-red-done.

Claimed Components (from the milestone's Architecture field): C16.

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  NEWGC["NEW-gate-corpus (unplanned)"]
  C9["C9 — Mac ops tooling"]
  C16 -->|"gateCorpus.test.ts reads cases/ and red-tests/ fixtures"| NEWGC
  NEWGC -->|"collect.ts imports collectRedTests from scripts/red-test-collect.ts"| C9
```

Not drawn: `NEW-gate-corpus` collectors read `.harness/evidence/e2e/` (`collect.ts` line 13 `EVIDENCE`, `collect-already-done.ts` line 9). `.harness/` is the harness record, not a component.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/domTestPreload.ts` (M), `server/src/jobs/redLock.ts` (A), `server/src/jobs/gateCorpus.test.ts` (A); fixture data read by C16 tests: `server/fixtures/red-tests/tests/*.json` (13: 7 A, 6 untracked), `server/fixtures/plan-replies/replies/*.json` (19, untracked) | Yes |
| NEW-gate-corpus | Offline replay corpus of gate decisions, with its one-off collectors and reasons lists (provisional; no agreed component holds test corpus data) | `server/fixtures/gate-corpus/**` (76 A: `README.md`, `collect.ts`, `collect-already-done.ts`, `excluded.md`, `known-wrong.json`, `context-incomplete.json`, 70 under `cases/`) | No |
| C9 | Mac ops tooling (context: test tooling in `server/scripts/`, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked; header names M63zx) | No |

Attribution basis:
- `gateCorpus.test.ts` imports `./redReplay`, `./redContent`, `./redCrash`, `./domTestPreload`, `./featureJobs`, `./featureStore`, `./redLock`: all in `server/src/jobs/` (C16).
- `jobs.ts` now imports `lockRedTest, unlockRedTest` from `./redLock` (line 43) and `testSetupAfterReset, testSetupPlan, type TestSetupPlan` from `./domTestPreload` (line 20).
- `red-tests` fixtures are consumed by C16 tests in `server/src/jobs/red*.test.ts` and by `gateCorpus.test.ts`. `plan-replies` fixtures are consumed by C16 tests in `server/src/jobs/plan*.test.ts`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`gateCorpus.test.ts`) | NEW-gate-corpus | Reads replay cases and the red-test fixtures it names | `server/src/jobs/gateCorpus.test.ts`: `const CORPUS = join(import.meta.dir, "../../fixtures/gate-corpus")`, `const RED_TESTS = join(import.meta.dir, "../../fixtures/red-tests/tests")` |
| NEW-gate-corpus (`collect.ts`) | C9 (`scripts/red-test-collect.ts`, context) | Imports the FR186 red-test collector | `server/fixtures/gate-corpus/collect.ts` line 11: `import { collectRedTests, type RedTestFixture } from "../../scripts/red-test-collect";` |

Intra-component links, not drawn: `jobs.ts` → `redLock.ts`, `jobs.ts` → `domTestPreload.ts`, `gateCorpus.test.ts` → `redReplay`/`redContent`/`redCrash`/`featureJobs`/`featureStore` (all C16). `e2e-runner-package.test.ts` → `./e2e-runner` (C9, unchanged). The milestone's new pure functions (`lockRedTest`, `unlockRedTest`, `testSetupPlan`, `testSetupAfterReset`) were not observed importing anything outside C16.

No new edge to C7, C11, C4 or any other agreed component was observed in this change set. `e2e-runner-package.test.ts` starts its own stub server on a loopback port and does not contact C4; no edge drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name matches no agreed file or responsibility (the nearest tracked file is `workerTurn.ts`, which is not in this change set). Empty content gives no evidence of a responsibility. |
| `server/fixtures/plan-replies/replies/*.json` (19 files) | Attributed to C16 above, not unmapped. Listed here only as a note: all 19 are untracked, not in the milestone's commits. |
| `reports/M51 series audit.md` | Untracked, outside `server/` and `.harness/`; content is a report, not code of a component. Not verified to belong to M63zzzzy. |
| `reports/Model roles and upgrade options.md` | Same as above. |
| `reports/linkedin-graphic-src/` (`anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html`) | Untracked, outside `server/`; a graphic-generation source, no agreed component. Not verified to belong to M63zzzzy. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Untracked binary media outside `server/`. No component. |
| `research_notes/Model roles and upgrade options/` (4 `.md` files) | Untracked research notes outside `server/`. No component. |

## Claim vs Observation

- C16 was claimed and is observed (`jobs.ts`, `domTestPreload.ts`, `redLock.ts`, `gateCorpus.test.ts`).
- C9 was observed (`server/scripts/e2e-runner-package.test.ts`) and was not claimed.
- NEW-gate-corpus was observed (76 files under `server/fixtures/gate-corpus/`) and was not claimed; no agreed component holds test corpus data.
- Uncommitted: 27 files that belong to the code areas above are untracked, not in the milestone's commits: 19 under `server/fixtures/plan-replies/replies/`, 6 under `server/fixtures/red-tests/tests/`, `server/scripts/e2e-runner-package.test.ts`, and the empty `server/src/jobs/orkerTurn.ts`. Recorded here as observed; not graded.
- Claim mismatches: 2 (C9 observed without claim; NEW-gate-corpus observed without claim).
