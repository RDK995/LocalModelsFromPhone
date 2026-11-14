# As Built — M63zzzzzm

Baseline: 422932a2c9926eae9f6640cd25a9a80142db5370
Change source: git diff 422932a2c9926eae9f6640cd25a9a80142db5370 HEAD, plus git status --porcelain (uncommitted work at record time, 2026-11-14), both excluding `.harness/`

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test-tooling role: e2e driver, runner, fixtures)"]
  TS["test-server.ts (context, pre-existing, C9 role)"]
  C16["C16 — Jobs and projects (context, pre-existing; test copy's jobs folder, read only)"]
  C9 -->|"spawns `bun run scripts/test-server.ts` with stop / status / start / move-aside"| TS
  C9 -->|"reads each <id>.json (project, id, state, waiting_for) from the test home jobs folder"| C16
```

Internal (not drawn, same component): `e2e-driver.ts` imports `holdsQueue` and `newRunId` from `e2e-runner.ts` (line 65); `e2e-driver-queue-holders.test.ts` imports from `e2e-driver.ts`, `e2e-runner.ts` and `test-server.ts`.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling (test-tooling role per D-M63zi-1 and D-M63zs-1: the e2e driver and runner under `server/scripts/`) | Committed: `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-runner.ts` (M), `server/scripts/e2e-driver-queue-holders.test.ts` (A). Uncommitted: `server/scripts/e2e-runner-package.test.ts` (untracked), `server/fixtures/plan-replies/replies/*.json` (17 files) and `server/fixtures/red-tests/tests/*.json` (6 files), untracked, replay data the driver reads from its default fixture dirs | No (the claim is C16) |

C16 is not listed here as observed: no committed file in the change set lies under `server/src/jobs/` (see Claim vs Observation).

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`e2e-driver.ts`) | `test-server.ts` (context) | Process spawn of `bun run scripts/test-server.ts` with `stop`, `status`, `start`, `move-aside --project <name>` | `server/scripts/e2e-driver.ts` line 285 (`testServer = (args) => plain("test-server", cfg.testServerCmd, args, ...)`), default command at line 734; calls in `restartServer` |
| C9 (`e2e-driver.ts`) | C16 test copy's jobs folder (context) | Filesystem read of `<id>.json` job records; fields read: `project`, `id`, `state`, `waiting_for` (via `holdsQueue`) | `server/scripts/e2e-driver.ts` lines 396–411 (`queueHolders`, `readdirSync` / `readFileSync` on `cfg.testJobsDir`); default dir from `testServerPaths(defaultTestHome()).jobs` at line 739 |

Not drawn as edges:
- `server/scripts/e2e-runner.ts` line 235–236 comment says `holdsQueue` mirrors `holdsQueue` in `server/src/jobs/jobQueue.ts`. The script does not import it (the comment says so). No edge.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes, filename matches no agreed responsibility and no evident one; not committed; cannot tell what it was meant to hold |
| `reports/M51 series audit.md` | Untracked report document; not code of any system component |
| `reports/Model roles and upgrade options.md` | Untracked report document; not code of any system component |
| `reports/linkedin-graphic-src/` | Untracked media source folder; not code of any system component |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media file; not code of any system component |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media file; not code of any system component |
| `reports/linkedin-self-fixing-loop.png` | Untracked media file; not code of any system component |
| `research_notes/Model roles and upgrade options/` | Untracked research notes folder; not code of any system component |

## Claim vs Observation

- C16 (Jobs and projects, `server/src/jobs/`) is claimed for this milestone. The change set contains no committed file under `server/src/jobs/`. The only file there in the change set is the untracked 0-byte `server/src/jobs/orkerTurn.ts` (Unmapped). C16 was not observed.
- C9 (Mac ops tooling, test-tooling role in `server/scripts/`) was observed in the committed change set and was not claimed.

## Commit log reference (for context, not an observation)

- `422932a2` planned; `95702374` M63zzzzzm T1; `47097227` implementation complete, status REVIEW.
- Change-set counts: 35 files in total (3 committed, 32 uncommitted, excluding `.harness/`). Attributed: 27. Unmapped: 8.
