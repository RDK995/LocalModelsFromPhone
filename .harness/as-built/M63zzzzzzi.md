# As Built — M63zzzzzzi

Baseline: 1ef199b3bad1be15396b9fe87f7df17ce6f5c7f5
Change source: git diff 1ef199b3bad1be15396b9fe87f7df17ce6f5c7f5 HEAD (committed, 6 commits: 9f6a7492 .. 47425973) plus git status --porcelain (uncommitted, 92 entries outside .harness/)

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4["C4 — Server HTTP layer (context: test files only)"]
  C5["C5 — Model manager (context: test import only)"]
  C6["C6 — Generation manager (context: test import only)"]
  C7["C7 — Ollama client (context: test import only)"]
  C4 -->|"test imports createServer, createProject (jobs API driven over HTTP)"| C16
  C16 -->|"test imports ModelManager (scenarioReviewBrowserPart.test.ts:10)"| C5
  C16 -->|"test imports GenerationManager (scenarioReviewBrowserPart.test.ts:9)"| C6
  C16 -->|"test imports OllamaClient (scenarioReviewBrowserPart.test.ts:11)"| C7
```

No production (non-test) edge between components was added by this milestone. The only new production imports are inside C16 (`jobs.ts` imports `./lockedFailure`; `jobs.ts` imports the new helpers from `./interactionDeps`).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/interactionDeps.ts` (M), `server/src/jobs/lockedFailure.ts` (A), `server/src/jobs/browserPartOf.test.ts` (A), `server/src/jobs/removedStillExpected.test.ts` (A), `server/src/jobs/lockedFailure.test.ts` (A) | Yes |
| C4 | Server HTTP layer (observed only through test files at its Location) | `server/src/http/jobsLockedSameFailure.test.ts` (A), `server/src/http/scenarioReviewBrowserPart.test.ts` (A), `server/src/http/scenarioReviewRemovedItem.test.ts` (A) | No |

C5, C6 and C7 are named by imports in the diff but no file in the change set constitutes them; they are shown in the diagram as context only and are not counted as observed.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (test files) | C16 | Test calls `createServer` (C4) and `createProject` (C16) to drive the job API over HTTP | `server/src/http/jobsLockedSameFailure.test.ts:11-12`; `server/src/http/scenarioReviewRemovedItem.test.ts:5-6`; `server/src/http/scenarioReviewBrowserPart.test.ts:6-8` |
| C16 (test) | C5 | Test constructs `ModelManager` | `server/src/http/scenarioReviewBrowserPart.test.ts:10` |
| C16 (test) | C6 | Test constructs `GenerationManager` | `server/src/http/scenarioReviewBrowserPart.test.ts:9` |
| C16 (test) | C7 | Test constructs `OllamaClient` | `server/src/http/scenarioReviewBrowserPart.test.ts:11` |

Also referenced by a test, not in the change set and not drawn: `server/scripts/fake-ollama` (`scenarioReviewBrowserPart.test.ts:12`).

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and zero bytes (created 2026-11-10). Name matches no agreed component; no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, uncommitted, not in any milestone commit. It tests the e2e runner (`./e2e-runner`), which architecture D-M63zi-1 places under the C9 role, but C9 is not claimed by this milestone and the file is outside the commit rule. Not attributed. |
| `reports/M51 series audit.md` | Uncommitted report document; not a system component. |
| `reports/Model roles and upgrade options.md` | Uncommitted report document; not a system component. |
| `reports/linkedin-graphic-src/` | Uncommitted report assets; not a system component. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Uncommitted report assets; not a system component. |
| `research_notes/Model roles and upgrade options/` | Uncommitted research notes; not a system component. |
| 83 files under `server/fixtures/plan-replies/`, `server/fixtures/red-tests/` | Uncommitted recorded replay fixtures with timestamps from 2026-11-11 to 2026-11-16 and job ids from earlier milestones; not part of this milestone's commits. Not attributed. |

Attribution count: 9 of 101 change-set entries (9 committed, 92 uncommitted; 92 + 9 = 101).

## Claim vs Observation

- Claimed `C16`: the diff contains files that constitute C16 (job lifecycle and review-check logic in `server/src/jobs/`). Matched.
- `C4` observed (three new test files at `server/src/http/`, which is C4's Location) but was not in the Claimed Components list. The test files exercise C16 behaviour through C4's `createServer`.
- `C16` has no `### C16` entry in the `## Components` section of `.harness/architecture.md` (that section lists C1 to C15). C16 is defined in the decision log only (`### D-M36-1`, line 668). This is a fact about the architecture document, not a judgement on it.
- Uncommitted work: 92 entries from `git status --porcelain` outside `.harness/` (83 fixture files, 9 other paths, listed under Unmapped Files). These are not in the committed milestone range.
