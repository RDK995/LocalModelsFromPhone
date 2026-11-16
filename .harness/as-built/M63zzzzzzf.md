# As Built — M63zzzzzzf

Baseline: 24ff7359
Change source: git diff 24ff7359 HEAD (milestone branch m63zzzzzzf-screen-known-good, HEAD 36371af7), plus git status --porcelain for uncommitted work. `.harness/` excluded throughout per the record rule.

Scope note: the milestone's main deliverables are `.harness/` data (known-good reply folders `e2e-front-end-screen` and `e2e-list-screen`, replay evidence, task and verifier logs). These are excluded from the change set by rule: 106 `.harness/` paths appear in `git diff 24ff7359 HEAD -- .harness`. They are not attributed here.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (test tooling in server/scripts role)"]
```

No cross-component edge was observed in the change set (see Edges Observed).

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-known-good.test.ts` (committed, 712557e4); `server/scripts/e2e-runner-package.test.ts` (uncommitted, untracked) | Yes (milestone Architecture field: C9) |

Attribution basis for C9: the architecture's Decisions section places `server/scripts/` test and e2e tooling in the C9 role (D-M63zi-1, D-M63zs-1). The C9 `Location` line names `ops/`, not `server/scripts/`. Neither file touches `ops/`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | None drawn. | `server/scripts/e2e-known-good.test.ts` imports only `bun:test`, `node:*` modules and `./e2e-scripted-model` (line 11, a C9-role file that predates this milestone and is internal to C9). It reads `.harness/e2e/test-features.json` and `.harness/e2e/known-good/**` as data (lines 16, 20-25). Reading harness data is not a boundary crossing into an agreed component. |

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `server/src/jobs/orkerTurn.ts` | Untracked, 0 bytes. No content to derive a responsibility from. The name does not match any agreed component. |
| `server/fixtures/plan-replies/replies/*.json` and `server/fixtures/red-tests/tests/*.json` (72 files, untracked, dated 2026-11-11 to 2026-11-15) | Saved model replies from earlier loop runs. Not in this milestone's commits. The responsibility (replay fixture data) is not in the agreed components, and the files are not this milestone's work, so they were not attributed. |
| `reports/M51 series audit.md`, `reports/Model roles and upgrade options.md` | Untracked documents under `reports/`. Not system code. |
| `reports/linkedin-graphic-src/` (`anim.js`, `capture.ts`, `gen4.py`, `gen5.py`, `self-fixing-loop.html`) | Untracked marketing graphic source under `reports/`. Not system code. |
| `reports/linkedin-self-fixing-loop.gif`, `.mp4`, `.png` | Untracked media under `reports/`. Not system code. |
| `research_notes/Model roles and upgrade options/*.md` (4 files) | Untracked research notes. Not system code. |

## Claim vs Observation

- Claimed C9 (Mac ops tooling, `Location: ops/`). Observed C9 only as `server/scripts/` test tooling. The change set contains no file under `ops/`, so none of the C9 `Location` or the responsibilities listed for `ops/` (LaunchAgents, pf anchor, Serve mapping, token) appear in this milestone's change set.
- Counts for the record: `Files Attributed: 2 of 89` non-harness files (1 committed, 1 uncommitted, 87 unmapped in the table above, counting the 72 fixtures as one row each).
- `server/src/` has no change in the committed range (name-status shows only `server/scripts/e2e-known-good.test.ts` outside `.harness/`).
- Uncommitted: `server/scripts/e2e-runner-package.test.ts` (11519 bytes) is untracked and is not in any of the four milestone commits. Its header cites M63zx / FR144 / AC142, an earlier milestone. It is attributed to C9 by the server/scripts role above, and recorded here as uncommitted work.
