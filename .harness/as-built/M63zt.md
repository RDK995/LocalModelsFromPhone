# As Built — M63zt

Baseline: d5dcac3428bf729db906f3211eb155d33fdbdb8c
Change source: git diff d5dcac34 dc7017fb (branch m63zt-driver-rerun, HEAD at record time dc7017fb83674c76ba170f67470d63d4a21c2d2f). Commits after dc7017fb were excluded. Uncommitted state from `git status --porcelain` is listed under Unmapped Files.

## Diagram

No diagram. The committed change set outside `.harness/` is empty, so no component or edge was observed for this milestone.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| — | none observed | 0 | C9 (Mac ops tooling) is claimed; no file in the diff constitutes it |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| — | — | none | Committed change set contains no non-`.harness/` file |

## Unmapped Files

Committed range (`d5dcac34..dc7017fb`), non-`.harness/` paths: none.

Committed range, `.harness/` paths (excluded by rule, listed for completeness): `.harness/archive/M63zu.md`, `.harness/evidence/M63zt-T3-verifier.log`, `.harness/evidence/M63zt-T4-verifier.log`, `.harness/evidence/M63zt/rerun/precheck.md`, `.harness/evidence/M63zt/rerun/start.md`, `.harness/milestones.md` (M), `.harness/state.json` (M), `.harness/tasks/M63zt-T3.md`, `.harness/tasks/M63zt-T4.md`.

Uncommitted at record time (`git status --porcelain`), non-`.harness/` paths:

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` | Untracked report document at repo root. Not system code; no agreed component's Location or responsibility. |
| `reports/Model roles and upgrade options.md` | Untracked report document at repo root. Not system code; no agreed component's Location or responsibility. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` | Untracked research note. Not system code; no agreed component's Location or responsibility. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` | Untracked research note. Not system code; no agreed component's Location or responsibility. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` | Untracked research note. Not system code; no agreed component's Location or responsibility. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` | Untracked research note. Not system code; no agreed component's Location or responsibility. |

Uncommitted `.harness/` changes (driver evidence logs, `outcome.json` deleted, `driver.pid` untracked) are excluded by rule and not attributed.

## Claim vs Observation

- Claimed C9 (Mac ops tooling, `ops/`). The committed diff contains no file under `ops/` and no file that installs LaunchAgents, Tailscale Serve mappings, the pf anchor, or the C14 venv. C9 was not observed in this milestone.
- The milestone's committed work is entirely harness record (tasks T3/T4, verifier logs, pre-check and start evidence, archive of M63zu, milestone and state files). No system component was observed.
- Uncommitted non-`.harness/` files (see Unmapped Files) are present in the working tree and were not part of the committed milestone.
