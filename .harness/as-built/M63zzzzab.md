# As Built — M63zzzzab

Baseline: 6833d50d2134ce1b73a9fa7da1cb0c92d0cf1851
Change source: git diff 6833d50d2134ce1b73a9fa7da1cb0c92d0cf1851 HEAD (plus git status --porcelain)

## Diagram

No diagram. The committed change set outside `.harness/` is empty, so no component is observed and no edge is drawn.

Committed range `6833d50d..HEAD` is one commit, `f862ad38`. Its 11 changed paths are all under `.harness/` (excluded): `.harness/evidence/M63zzzzab-T1-verifier.log`, `.harness/evidence/M63zzzzab/T1-resume.md`, six files under `.harness/evidence/e2e/2026-11-10T20-36-09-686Z-62e7n2/`, `.harness/milestones.md` (M), `.harness/state.json` (M), `.harness/tasks/M63zzzzab-T1.md`.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| — | none | 0 committed files outside `.harness/` | C16 claimed, not observed |

## Edges Observed

None.

## Unmapped Files

Uncommitted (`git status --porcelain`, outside `.harness/`). None is in the committed range, so none is part of this milestone's commit.

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. Name resembles `workerTurn.ts` but the file has no content to attribute. |
| `server/scripts/e2e-runner-package.test.ts` | Untracked test for the e2e runner (header cites M63zx / FR144 / AC142). Test tooling, not an agreed component, and not in this milestone's committed range. Its origin predates this milestone. |
| `reports/M51 series audit.md` | Untracked report document. Not system code. |
| `reports/Model roles and upgrade options.md` | Untracked report document. Not system code. |
| `reports/linkedin-graphic-src/` | Untracked graphic source (`gen4.py`, `gen5.py`, `capture.ts`, `anim.js`, `self-fixing-loop.html`). Marketing material, not system code. |
| `reports/linkedin-self-fixing-loop.gif` | Untracked media. Not system code. |
| `reports/linkedin-self-fixing-loop.mp4` | Untracked media. Not system code. |
| `reports/linkedin-self-fixing-loop.png` | Untracked media. Not system code. |
| `research_notes/Model roles and upgrade options/` | Untracked research notes (4 markdown files). Not system code. |

Files attributed: 0 of 9 untracked entries; 0 of 0 committed non-harness paths.

## Claim vs Observation

- Claimed `C16` (Jobs and projects, `server/src/jobs/`, per `.harness/architecture.md` decision D-M36-1). The `## Components` section of `architecture.md` lists C1 to C15 only, so C16 is agreed only through the decision record. The committed change set contains no file under `server/src/jobs/` or any other code path. Observed: no C16 in this milestone's change set.
- Observed components not claimed: none.
