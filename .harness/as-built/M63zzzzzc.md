# As Built — M63zzzzzc

Baseline: 677416caad15f70074385ecdf97c6fa9c9a6ec78
Change source: git diff 677416caad15f70074385ecdf97c6fa9c9a6ec78 HEAD (committed range, branch m63zzzzzc-red-test-dispute, HEAD ae766e25), plus git status --porcelain for uncommitted work outside `.harness/`.

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (server/src/jobs/)"]
  C4 -->|"test only: createServer drives POST /v1/jobs, approve, GET /v1/jobs/{id}; imports createProject and disputeDecidedDetail"| C16
```

Notes on the diagram: no production file under `server/src/http/` changed, so the only C4 to C16 crossing is the test file `server/src/http/jobsRedDispute.test.ts`. No new component (`NEW-*`) was observed; the dispute detectors and the ladder hook are C16 responsibilities (job engine, red-test rules) under its agreed location.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (`server/src/jobs/`, defined in architecture.md `## Deviations` D-M36-1, not in the `## Components` list C1–C15) | `server/src/jobs/redDispute.ts` (added, 202 lines: failure signature, same-failure comparison, outside-project read scan, missing-file rule, crash-before-assertion rule, contradicts-locked-check rule); `server/src/jobs/redDispute.test.ts` (added); `server/src/jobs/jobs.ts` (modified, +69: `JobService.disputeRedTest` hooked into the ladder after a failed attempt, `red_test_dispute` and `red_test_dispute_decided` job events, `Ladder.greenFailure`); `server/src/jobs/redRules.ts` (modified, +113: `dispute-*` rows in the rule table, `decideDispute`, `disputeOpenedFor`, `disputeDecidedDetail`, `disputeFeedback`, `sameFailureReason`, `DisputeInput`); `server/src/jobs/redRules.test.ts` (modified, +28/-8) | Yes (Architecture field: C16, C4) |
| C4 | Server HTTP layer (`server/src/http/`) | `server/src/http/jobsRedDispute.test.ts` (added, 349 lines; the only file in C4's location in this change set; no production C4 file changed) | Yes (Architecture field: C16, C4) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 (test file `server/src/http/jobsRedDispute.test.ts`) | C16 | Test imports `createProject` from `../jobs/createProject` and `disputeDecidedDetail` from `../jobs/redRules`; drives job routes over HTTP via `createServer` (`post("/v1/jobs", ...)`, `/approve`, `get("/v1/jobs/${id}")`). Test-only; no production edge. | `server/src/http/jobsRedDispute.test.ts` lines 6, 7, 8 (imports), lines 64–65 (fetch helpers), 107–112 (job routes) |

Intra-component imports (not drawn as boundary edges): `server/src/jobs/jobs.ts:40` imports `decideDispute, disputeDecidedDetail, disputeOpenedFor, lockRedTest, unlockRedTest` from `./redRules`; `server/src/jobs/jobs.ts:41` imports `failureSignature, sameDisputedFailure` from `./redDispute`; `server/src/jobs/redRules.ts:27` imports `contradictsLockedTest, crashBeforeAssertion, missingUncreatableFile, outsideProjectRead` from `./redDispute`; `server/src/jobs/redDispute.ts:10–11` imports `./redCrash` and `./projectPath`.

Edges checked and not observed: no C16 to C7 (Ollama client) edge. The new code in `jobs.ts`, `redRules.ts` and `redDispute.ts` contains no `ollama`, `chat(` or `featureModelChat` call; `decideDispute` is a pure function and `disputeRedTest` reads files from the worktree with `readFileSync`/`existsSync` (filesystem, not a component). No C16 to C4 production edge was added (no production file under `server/src/http/` changed).

## Unmapped Files

Uncommitted, untracked, outside `.harness/` (from `git status --porcelain --untracked-files=all`). None of these is in the committed change set `677416ca..HEAD`. The M63zzzzzc review notes (architecture-side milestones.md entry, Review, cycle 1) record uncommitted work outside `.harness/` as "pre-existing ... not this milestone's". They are listed here so the record is complete; they could not be attributed from their content to an agreed component on this milestone's work.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Zero bytes, untracked. Path sits in C16's location, but the file has no content to attribute a responsibility. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test under `server/scripts/`; not in the committed change set; its content was not read for this record. |
| `server/fixtures/plan-replies/replies/*.json` (17 files, dated 2026-11-11 and 2026-11-12) | Untracked recorded-reply fixtures; not in the committed change set; no code in this milestone's diff imports them. |
| `server/fixtures/red-tests/tests/*.json` (6 files, dated 2026-11-11 and 2026-11-12) | Untracked recorded red-test fixtures; not in the committed change set; no code in this milestone's diff imports them. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` | Documentation outside the agreed components. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png`, `reports/linkedin-graphic-src/` (5 files: `anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html`) | Media and graphic source outside the agreed components. |
| `research_notes/Model roles and upgrade options/` (4 files) | Research notes outside the agreed components. |

Count: 39 untracked files, all listed above (17 + 6 + 2 + 3 + 5 + 4 + 1 + 1 = 39).

## Claim vs Observation

- C4 is claimed. The change set contains one test file in its location (`server/src/http/jobsRedDispute.test.ts`); no production file under `server/src/http/` changed in this milestone.
- C16 is claimed and observed. architecture.md has no `### C16` entry in `## Components` (the ids there run C1–C15). C16's definition is in `## Deviations`, entry D-M36-1 (architecture.md around line 668), and the milestone's Architecture field names it.

## Attribution counts

Committed change set: 6 files, all attributed (C16: 5, C4: 1).
Uncommitted, outside `.harness/`: 39 files, all unmapped.
Total examined: 45 files.
