# As Built — M63zzzzze

Baseline: 2c41649686c0e8d3c4d386806be4a6abce58b676
Change source: git diff 2c41649686c0e8d3c4d386806be4a6abce58b676 HEAD (excluding `.harness/`)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer"]
  C16["C16 — Jobs and projects (server/src/jobs)"]
  GIT["git CLI (external process, context)"]
  C4 -->|"test-only imports of JobService, createProject, TaskLimits, JOB_NUM_CTX"| C16
  C16 -->|"spawns git diff --name-only (already-done check)"| GIT
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects (server/src/jobs) | server/src/jobs/jobs.ts (M), server/src/jobs/redRules.ts (M), server/src/jobs/earlierTasksChanged.test.ts (A) | Yes, in the Architecture field. Note: C16 has no entry under `## Components` in architecture.md (that section lists C1 to C15); it is defined only by Decision D-M36-1. |
| C4 | Server HTTP layer (tests only) | server/src/http/jobsJobWideFiles.test.ts (A), server/src/http/jobsRedOutOfTaskWarning.test.ts (M), server/src/http/jobsRedTestShape.test.ts (M) | Yes, in the Architecture field. No non-test file under server/src/http/ changed. |

No `NEW-*` component was observed. Change in `git diff` range: 6 files, 355 insertions, 48 deletions.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | Test-only imports: the three C4 test files import C16 modules (`../jobs/createProject`, `../jobs/jobs`, `../jobs/jobModel`) and drive them through `createServer`. No production C4 file imports C16 in this diff. | `server/src/http/jobsJobWideFiles.test.ts` lines 6-7; `server/src/http/jobsRedOutOfTaskWarning.test.ts` lines 6-7; `server/src/http/jobsRedTestShape.test.ts` lines 6-7 |
| C16 | git CLI (external process) | Spawns `git diff --name-only <fixRoundBase or base_commit> HEAD` in the job worktree to find files changed by earlier committed tasks. Added in this milestone. The git helper itself is from `./taskGuards`. | `server/src/jobs/jobs.ts` around line 4811 (`git(worktree, ["diff", "--name-only", ...])`); `server/src/jobs/jobs.ts` line 46 (import of `git` from `./taskGuards`) |

Internal C16 edges (not drawn, same component): `server/src/jobs/jobs.ts` imports `earlierTasksChangedFile` from `./redRules` (line 37 region); `server/src/jobs/earlierTasksChanged.test.ts` imports `./redRules`.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| server/src/jobs/orkerTurn.ts | Untracked (`??` in `git status`), zero bytes. Not in the milestone diff. Excluded as instructed (untracked files). Its name does not match any agreed responsibility. |
| server/scripts/e2e-runner-package.test.ts | Untracked (`??` in `git status`). Not in the milestone diff. Excluded as instructed. Its header says M63zx / FR144, which is a different milestone. |

Other `git status --porcelain` entries outside `.harness/` are untracked reports, fixtures and assets (for example `reports/`, `research_notes/`, `server/fixtures/`). None is a tracked modification. They are excluded as instructed and not attributed.

## Claim vs Observation

- C4 is claimed. The diff contains only C4 test files under `server/src/http/`. No production C4 source file changed in this milestone.
- C16 is claimed and observed. Architecture document gap: `## Components` in `.harness/architecture.md` has no C16 entry (only C1 to C15), so C16 is not in the agreed component list there, although Decision D-M36-1 defines it.
