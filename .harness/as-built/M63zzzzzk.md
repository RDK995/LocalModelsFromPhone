# As Built — M63zzzzzk

Baseline: 232ef1a906dac09d3f5db9436d985179bef48aa5
Change source: git diff 232ef1a9 HEAD (committed range 232ef1a9..32c0cbcf, HEAD = 32c0cbcf) plus git status --porcelain (uncommitted, non-.harness paths)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test tooling in server/scripts, uncommitted file only)"]
  CTX["server/scripts/e2e-runner.ts (context: tracked, pre-existing, unchanged in this milestone)"]
  C9 -->|"import of packageAnswerFor, runFeature (line 6)"| CTX
```

Not drawn: C16 (no file in the change set constitutes it; see Unmapped). No committed non-.harness file changed, so the committed range contributes no node or edge.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test tooling in `server/scripts/`, per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner-package.test.ts` (untracked, 206 lines) | Yes |

Committed range 232ef1a9..32c0cbcf: 15 files, all under `.harness/` (excluded by rule). Committed non-`.harness` files: none. `ops/` untouched.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (test file) | server/scripts/e2e-runner.ts (context) | Test imports the runner's `packageAnswerFor`, `runFeature` and `FeatureDefinition`/`RunResult` types | `server/scripts/e2e-runner-package.test.ts` line 6: `import { packageAnswerFor, runFeature, ... } from "./e2e-runner";` |

Not drawn: the test's stub server on 127.0.0.1 answers routes such as `POST /v1/projects`, `POST /v1/features`, `GET /v1/jobs/j1`, `POST /v1/jobs/j1/package/allow` (lines 79-96). These are a test-local stub, not a call into C4 or C16, and the test's own header says "nothing real is contacted". No edge to C4 or C16 is drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and zero bytes. The path sits in C16's location (`server/src/jobs/`), but the file has no content, so no responsibility can be read from it. The name resembles the tracked `server/src/jobs/workerTurn.ts`, but that is a guess and is not drawn. |
| `server/fixtures/plan-replies/replies/*.json` (17 files) | Untracked recorded replies (dated 2026-11-11 and 2026-11-12). Data fixtures, not code. Their owning component and milestone are not stated in the change set. |
| `server/fixtures/red-tests/tests/*.json` (6 files) | Untracked recorded red-test fixtures (dated 2026-11-11 and 2026-11-12). Data, not code; owner not stated in the change set. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` | Documents under `reports/`. Not system code and no architecture component owns reports. |
| `reports/linkedin-graphic-src/` (5 files: anim.js, capture.ts, gen4.py, gen5.py, self-fixing-loop.html) | Graphic source for a LinkedIn asset. Not system code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Binary media under `reports/`. Not system code. |
| `research_notes/Model roles and upgrade options/` (4 .md files) | Research notes. Not system code. |

## Claim vs Observation

- C9: the committed diff contains no C9 file (`ops/` and the committed `server/scripts/` are untouched). The only C9-role file in the change set is an uncommitted test file, `server/scripts/e2e-runner-package.test.ts`. The committed range is `.harness/` only, which includes the milestone's readiness check, test server restart and live run records (`.harness/tasks/M63zzzzzk-T1..T3.md`, `.harness/evidence/M63zzzzzk/*`); those are harness records, not C9 code.
- C16: claimed, not observed. No file in the change set constitutes C16. `server/src/jobs/orkerTurn.ts` is empty and is under Unmapped.
- Uncommitted work outside `.harness/` exists (39 files per `git status --porcelain`), which the commit rule would not have covered. The test file above is one of them.
- C9 and C16 were the only claimed components; no other component was observed.
