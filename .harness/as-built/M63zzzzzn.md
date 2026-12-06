# As Built — M63zzzzzn

Baseline: c4869e2c8003f0b7f5c655b57cace9f4f1523a29
Change source: git diff c4869e2c8003f0b7f5c655b57cace9f4f1523a29 HEAD (HEAD d63e765e, branch m63zzzzzn-driver-fresh-copy), plus git status --porcelain for uncommitted work outside .harness/

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test scripts in server/scripts/: fix-loop driver, runner, test-server launcher)"]
  C16["C16 — Jobs and projects (test copy, context only, not changed in this milestone)"]
  C9 -->|"runner sends GET /v1/jobs, GET /v1/features, POST /v1/projects to the test copy (e2e-runner.ts:312, 325, 336-337; invoked by e2e-driver.ts:482)"| C16
  C9 -->|"test-server launcher starts the test copy of C4/C16 (test-server.ts header, lines 2-4; driven by e2e-driver.ts:286, 419-461)"| C16
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test scripts in `server/scripts/`, role per D-M63zs-1 and D-M63zi-1) | `server/scripts/e2e-driver-core.ts` (M), `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-driver-code-changed.test.ts` (A), `server/scripts/e2e-driver-queue-retry.test.ts` (A), `server/scripts/e2e-runner-package.test.ts` (uncommitted, see Unmapped note) | No. The Claimed Components list names C16 only. |
| C16 | Jobs and projects | none in this milestone's change set. Shown as context in the diagram: the driver reaches the test copy of C4/C16 through the test-server launcher and the runner's HTTP requests, both unchanged here. | Yes (claimed, not observed in the diff) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-driver.ts`) | C16 test copy (via `e2e-runner.ts`) | HTTP GET `/v1/jobs`, GET `/v1/features`, POST `/v1/projects` with bearer token | `server/scripts/e2e-runner.ts:247, 280` (`fetch(`${base}${path}`)`), `:312` (POST /v1/projects, name_taken), `:325` (real-server GET), `:336-337` (GET /v1/jobs, GET /v1/features). Driver calls runner at `e2e-driver.ts:482` (`plain("run", cfg.runnerCmd, ...)`). File `e2e-runner.ts` is not in this milestone's diff; the edge is pre-existing and the driver's new code runs in front of it. |
| C9 (`e2e-driver.ts`) | C16 test copy (via `test-server.ts`) | Launch, stop, status and move-aside of the second server copy | `server/scripts/e2e-driver.ts:286` (`testServer = (args) => plain("test-server", cfg.testServerCmd, args, 120_000)`), `:419` (stop), `:421` (status), `:425` (move-aside --project), `:429` (start), `:431` (status), `:458-461` (status, start). `test-server.ts` header lines 2-4 say it runs "a second, test-only copy of the real server entry point (src/index.ts)". `test-server.ts` is not in this milestone's diff. |

Not drawn as component edges:
- `e2e-driver.ts` spawns a fresh copy of itself (`spawnDriverCopy`, `e2e-driver.ts:861` `spawn(process.execPath, ["run", "scripts/e2e-driver.ts", "run", ...])`, and the call at `:954`). This is the same file within C9.
- `e2e-driver.ts` imports `holdsQueue, newRunId` from `./e2e-runner` (line 66), and `./e2e-driver-core`, `./test-server`, and other C9 scripts (lines 49-69). These are internal to C9.
- Test files import from `./e2e-driver` and `./e2e-driver-core` (`e2e-driver-code-changed.test.ts`, `e2e-driver-queue-retry.test.ts`), internal to C9.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked and empty (0 lines). Not in the commit range. The name does not match any C16 responsibility, and the file has no content to attribute. |
| `reports/M51 series audit.md` | Uncommitted, under `reports/`. Not part of the system's code, and no link to this milestone is visible in its path. |
| `reports/Model roles and upgrade options.md` | Same as above. |
| `reports/linkedin-graphic-src/` | Uncommitted folder under `reports/`. Not part of the system's code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Uncommitted media under `reports/`. Not part of the system's code. |
| `research_notes/Model roles and upgrade options/` | Uncommitted folder of notes. Not part of the system's code. |
| `server/fixtures/plan-replies/replies/*.json` (17 files, dated 2026-11-11 and 2026-11-12) | Uncommitted recorded data. The fixture names do not identify a producer in this milestone, and the producer (`plan-replay-collect` per the driver's imports) is not changed here. Not attributed to a component. |
| `server/fixtures/red-tests/tests/*.json` (6 files, dated 2026-11-11 and 2026-11-12) | Uncommitted recorded data. Same reasoning as the plan-replies fixtures (producer `red-test-collect` is not changed here). Not attributed to a component. |

Note on `server/scripts/e2e-runner-package.test.ts` (uncommitted, attributed to C9 by path and role): its header comment says "M63zx / FR144 / AC142", so it belongs to an earlier milestone and was not committed under M63zzzzzn. It is counted as C9 test tooling, not as this milestone's work.

Files in the change set: 36 (4 committed, 32 uncommitted, including the 1 empty file above). Attributed: 5 of 36 (4 committed, 1 uncommitted test file). Unmapped: 31 (the empty `orkerTurn.ts` (1), the reports and research entries (7), 17 plan-reply fixtures and 6 red-test fixtures). Attribution count is recorded as 5 of 36.

## Claim vs Observation

- Claimed `C16` (Jobs and projects). The diff contains no file under `server/src/jobs/` or any other C16 responsibility. C16 was not observed in this milestone.
- Observed `C9` (Mac ops tooling, test scripts in `server/scripts/`). C9 was not in the Claimed Components list for this milestone.
