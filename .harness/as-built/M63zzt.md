# As Built — M63zzt

Baseline: a3acf596861e747137f9e6e962a5218b3562a973
Milestone tip: 4aeeed68f74ce801b44ccb7ec642633f99163761 (branch `m63zzt-restart-loop-trial-model`)
Change source: git diff a3acf596 4aeeed68 (read by ref; the shared checkout was not switched)

## Diagram

Not drawn. The change set outside `.harness/` is empty, so there is no component or edge to draw.

## Commits in range

| Commit | Subject | Non-`.harness` files |
| --- | --- | --- |
| d54c5f6c | M63zzt T0: archive settled M63zzv; record M63zzt baseline | none |
| 8a27dbbb | M63zzt T1: read-only pre-check recorded; test server restarted through the trial wrapper (AC164) | none |
| 4aeeed68 | M63zzt T2 + implementation phase complete: driver started once, Run 20 recorded (AC164); REVIEW | none |
| 8f2e4740 | e2e diagnosis (driver commit, not M63zzt work) | none |
| 86aa82ca | M63zzw planned (driver commit, not M63zzt work) | none |

`git diff --name-status a3acf596 4aeeed68`, excluding `.harness/`, lists zero files. The full range touches 16 files, all under `.harness/` (archive, evidence, tasks, milestones, requirements, state).

## Working tree (not part of this milestone)

`git status --porcelain` was run against the shared checkout. That checkout is on branch `m63zzw-leftover-project-cleared`, not on the milestone ref. It shows uncommitted edits to `server/scripts/e2e-driver.ts`, `server/scripts/e2e-runner.ts`, untracked `server/scripts/e2e-*-leftover.test.ts` and `server/scripts/e2e-runner-package.test.ts`, and `reports/` and `research_notes/` items. None of these are on the M63zzt ref, so they are excluded from the change set and not attributed to any component.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| — | None observed | 0 | C16 claimed (see Claim vs Observation) |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None | No non-`.harness/` file in the change set |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| — | None. No non-`.harness/` file is in the change set. |

## Claim vs Observation

- Claimed (milestone `### Architecture` field, `.harness/milestones.md`): `C16`.
- Observed: no file in the milestone's change set constitutes C16 or any other component. The milestone is proof-only, and its files are evidence, task, state and archive records under `.harness/`, which are excluded by rule.
- Mismatch: C16 is claimed and no C16 file is in the diff.
