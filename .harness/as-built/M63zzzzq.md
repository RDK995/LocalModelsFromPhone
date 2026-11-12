# As Built — M63zzzzq

Baseline: 88131544f1bb796efa79f74e338bb2c1bbd98d4d
Change source: git diff 88131544f1bb796efa79f74e338bb2c1bbd98d4d HEAD (committed, excluding `.harness/`), plus `git status --porcelain` (uncommitted, excluding `.harness/`), recorded below

## Diagram

```mermaid
flowchart TD
  C16["C16 — Jobs and projects"]
  C4["C4 — Server HTTP layer (context, not changed)"]
  C16 -->|"test-only: jobsRedEditCheck.test.ts imports createServer from server.ts"| C4
```

Intra-component imports (jobs.ts to redEditCheck.ts, workerActions.ts to redEditCheck.ts, redEditCheck.ts to redContent.ts and redTestShape.ts) are all inside C16 and are not drawn. See Edges Observed.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | `server/src/jobs/jobs.ts` (M), `server/src/jobs/workerActions.ts` (M), `server/src/jobs/taskRedGreen.ts` (M), `server/src/jobs/redEditCheck.ts` (A), `server/src/jobs/redEditCheck.test.ts` (A), `server/src/http/jobsRedEditCheck.test.ts` (A) | Yes (milestone `### Architecture`: C16) |

Notes on the table:
- C16 has no `### C16` entry under `## Components` in `.harness/architecture.md`. Its definition is in `## Deviations`, entry D-M36-1 (and later D-M53-1 to D-M63zs-1). The `Location` used for attribution is the one in D-M36-1: `server/src/jobs/`.
- `server/src/http/jobsRedEditCheck.test.ts` sits at C4's location but tests C16's red-stage job behaviour through C4's `createServer`. It is attributed to C16 by content. C4 source is not changed in this milestone.
- `redEditCheck.ts` is a new file. It is attributed to C16 because it sits in C16's location and holds a responsibility of C16's job lifecycle (red-stage checks). No `NEW-` component was created.

## Edges Observed

Boundary-crossing edges (drawn):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C16 (`server/src/http/jobsRedEditCheck.test.ts`) | C4 (`server/src/http/server.ts`) | Test imports `createServer`, `setValidToken`, `OllamaStateClient` to run the job routes | `server/src/http/jobsRedEditCheck.test.ts:5` `import { createServer, setValidToken, type OllamaStateClient } from "./server";` |

Intra-component edges (C16 to C16, counted as zero boundary edges, not drawn):

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| `jobs.ts` | `redEditCheck.ts` | Calls `redEditRepairs(...)` in the new private method `redEditHandled` | `server/src/jobs/jobs.ts:42` import; call in `redEditHandled` (added near line 4407) |
| `jobs.ts` | `redEditCheck.ts` via `workerActions.ts` | Passes the red-stage input into `runFileChecks(..., red)` | `server/src/jobs/jobs.ts` near line 3530 (`runFileChecks(worktree, fileCommands, parsed.action.path, undefined, red)`) |
| `workerActions.ts` | `redEditCheck.ts` | Calls `filterRedTypecheck` on red-stage typecheck output | `server/src/jobs/workerActions.ts:12` import; call in `runFileChecks` |
| `jobs.ts` | `taskRedGreen.ts` | Calls `committedCodeFiles` and `packageNameOf` (both now exported) | `server/src/jobs/jobs.ts:41` import; `server/src/jobs/taskRedGreen.ts` export lines |
| `redEditCheck.ts` | `redContent.ts` | Calls `redContentCheck` for in-memory repairs | `server/src/jobs/redEditCheck.ts:8` import |
| `redEditCheck.ts` | `redTestShape.ts` | Uses `IMPORT_EXTENSIONS`, `resolveSpecifier`, `taskCodeFiles` | `server/src/jobs/redEditCheck.ts:9` import |
| `redEditCheck.test.ts` | `workerActions.ts` | Test calls `runFileChecks` | `server/src/jobs/redEditCheck.test.ts:6` import |

Edges with no evidence in the change set are not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. The name matches no agreed responsibility and no content exists to attribute. Sits in C16's directory but is not attributed to C16 on that basis alone. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked, not committed. Its header cites M63zx / FR144, not this milestone's FR213. Path matches C9's test-tooling role (D-M63zs-1), but it is held here because it is uncommitted and cites another milestone. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md`, 8 entries under `reports/linkedin-*` | Untracked, outside `server/`. No link to the red-stage check. |
| `research_notes/Model roles and upgrade options/` (4 entries) | Untracked, outside `server/`. No link to the red-stage check. |
| `server/fixtures/plan-replies/replies/*` (16 untracked files) | Untracked. Run ids (`c5c5u1`, `zuagv3`, `v8tuaq`, `7ucvha`) are not the `cm9zin` run this milestone's AC6 names. Nothing in the change set reads them. |
| `server/fixtures/red-tests/tests/*` (11 untracked files) | Untracked. Same run ids as above; not the `cm9zin` run. Nothing in the change set reads them. |

The `cm9zin` fixtures named by AC6 (11 files) are tracked at the baseline and are not in the diff.

## Claim vs Observation

- Claimed `C16`: observed (see Components Observed). No component-level mismatch.
- Observed but not claimed: none. The only other component touched is C4, and only by a test import; no C4 source file changed.
- Note (not a mismatch): C16 is not a `### C16` entry under `## Components`; it is defined by D-M36-1 and later deviations.
- Note: the change set includes uncommitted, untracked files under `server/` (`orkerTurn.ts` 0 bytes; `e2e-runner-package.test.ts`). They are not in the milestone's commits. See Unmapped Files.
- Note: AC6's claim that the `cm9zin` fixtures are committed agrees with `git ls-files` (11 tracked); they are not in the diff because they predate the baseline.
