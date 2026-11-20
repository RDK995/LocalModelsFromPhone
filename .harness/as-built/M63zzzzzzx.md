# As Built — M63zzzzzzx

Baseline: 54105996f41760548b30d53f4129f39dea4897b4
Change source: git diff 54105996f41760548b30d53f4129f39dea4897b4 HEAD (committed range: 2 commits, cc7e7e35 and 546f868d), plus `git status --porcelain` for uncommitted work outside `.harness/`

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (e2e runner, test role)"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C9 -->|"HTTP requests to /v1/jobs/{id}, /v1/features, /v1/projects"| C4
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (e2e runner, test-tooling role per D-M63zi-1 and D-M63zs-1) | `server/scripts/e2e-runner.ts` (modified, committed in 546f868d); `server/scripts/e2e-runner-already-done.test.ts` (added, committed in 546f868d); `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked) | No. The milestone claimed C16. |
| C4 | Server HTTP layer | none changed; context only (the runner calls its routes) | Not claimed for this milestone |

Basis for C9: the agreed `## Components` entry for C9 names `ops/` as its location and lists Mac-side commands. The runner is in `server/scripts/`, which decision records D-M63zi-1 and D-M63zs-1 place in the C9 role ("Mac-side test tooling in `server/scripts/`"). The attribution is by responsibility and decision record, not by the Location line.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 | C4 | HTTP requests from the runner's `call()` helper to the server, including `GET /v1/jobs/${entry.id}` (the job record checked in `finish()`), and the feature and project routes the runner uses elsewhere | `server/scripts/e2e-runner.ts` line 634 (`await call("GET", \`/v1/jobs/${entry.id}\`)`); other call sites at lines 374-375, 454, 468, 527 |

Not drawn:
- `server/scripts/e2e-runner-already-done.test.ts` line 6 and `e2e-runner-package.test.ts` import `./e2e-runner`. Both are inside C9, so they are not a boundary crossing.
- The test files start their own `Bun.serve` stand-in on loopback (`e2e-runner-already-done.test.ts` lines 26-33). It is a test double, not an agreed component, so no node or edge is drawn for it.
- No file in the change set imports or calls C16 (`server/src/jobs/`). The only C16 edge available is through C4's HTTP routes, and that is the edge drawn above.

## Unmapped Files

Uncommitted files outside `.harness/` (`git status --porcelain`). None of them is in the committed range `54105996..HEAD`. They are listed so the change set is complete. Counts are per group.

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, `reports/linkedin-self-fixing-loop.gif`, `reports/linkedin-self-fixing-loop.mp4`, `reports/linkedin-self-fixing-loop.png`, `reports/linkedin-graphic-src/` (5 files) (10 files in total under `reports/`) | Uncommitted documentation and media. Not code, and no agreed component owns `reports/`. |
| `research_notes/Model roles and upgrade options/` (4 files) | Uncommitted research notes. Not code, and no agreed component owns `research_notes/`. |
| `server/fixtures/plan-replies/replies/` (67 files, named by e2e run ids) | Uncommitted captured model replies. Data, not code. The filenames tie them to e2e loop runs, not to a component's responsibility, and no agreed component owns fixtures. |
| `server/fixtures/red-tests/tests/` (45 files, named by e2e run ids) | Uncommitted captured red-test records. Data, not code. Same reason as above. |
| `server/src/jobs/orkerTurn.ts` (0 bytes) | Empty file with a truncated name, sitting beside `workerTurn.ts` in `server/src/jobs/`. Its content does not show a responsibility, so it cannot be attributed to C16 or any other component. |

Attributed: 3 of 130 changed files (2 committed, 128 uncommitted). Unmapped: 127.

## Claim vs Observation

- C16 was claimed for this milestone. The change set contains no file that constitutes C16 (jobs and projects). Nothing under `server/src/jobs/` changed in the committed range, and the one uncommitted file there is empty and unattributable. The committed change is the e2e runner's `finish()` check in `server/scripts/e2e-runner.ts` (lines 617-645), which is C9 tooling.
- C9 was observed in the change set and was not claimed.
- Fact from the architecture document: `## Components` lists C1 to C15 only. C16 is defined by decision records D-M36-1 and later amendments (D-M53-1, D-M54-1, D-M55-1, D-M57-1, D-M58-1), not by a `## Components` entry. The C9 Location line names `ops/`, while the observed files are in `server/scripts/`, as decision records D-M63zi-1 and D-M63zs-1 describe.
