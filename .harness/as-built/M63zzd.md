# As Built — M63zzd

Baseline: 3c9cbc2df190cf23f8c9319a18b59751420af4d7
Change source: git diff 3c9cbc2df190cf23f8c9319a18b59751420af4d7 HEAD (committed, 9eb5c0db on branch m63zzd-code-first-fixes), plus `git status --porcelain` for uncommitted work. `.harness/` excluded throughout.

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling (loop driver, server/scripts/)"]
  EXT["External: Claude CLI (no agreed component id)"]
  C9 -->|"judgement prompt in; diagnosis.json / fix-plan.json read back"| EXT
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | `server/scripts/e2e-driver.ts` (M), `server/scripts/e2e-driver-core.ts` (M), `server/scripts/e2e-driver-sessions.ts` (M), `server/scripts/e2e-driver.test.ts` (M), `server/scripts/e2e-driver-sessions.test.ts` (M), `server/scripts/e2e-runner-package.test.ts` (untracked) | Yes (milestone Architecture field: C9) |

No `NEW-*` component was observed. Location note: C9's agreed Location is `ops/`; every observed C9 file is under `server/scripts/`, the location recorded for Mac-side loop-driver tooling by D-M63zs-1 in `.harness/architecture.md`.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 (`server/scripts/e2e-driver.ts`) | External Claude CLI (no agreed id) | Diagnose and plan-fix judgement prompts are passed to the configured `claudeBin` command; the driver then reads `diagnosis.json` and `fix-plan.json` written by that session | `e2e-driver.ts:247` `sessionCommand(step, ctx, { claudeBin: cfg.claudeBin, ... })`; `e2e-driver.ts:198` `spawn(cmd, args, ...)`; `e2e-driver-sessions.ts` diff adds the `fix_kind` / `why_not_code` prompt text (`diagnosePrompt`, `planFixPrompt`); `e2e-driver.ts` diff at `diagnose` step reads `diagnosis.json` |

Internal edges, not drawn (same component C9): `e2e-driver.ts` imports `./e2e-driver-core` and `./e2e-driver-sessions` (lines 43-54). No edge to C4, C16 or any other agreed component appears in the milestone's diff. `e2e-runner-package.test.ts` stubs the C4 routes (`/v1/projects`, `/v1/features`, `/v1/jobs/...`) with a local stub server (an `async fetch(req)` handler); this is test-only, is not a runtime crossing, and is not drawn.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked) | Markdown report at repo root; no agreed component's responsibility covers reports. Not referenced by the milestone's diff. |
| `reports/Model roles and upgrade options.md` (untracked) | Markdown report at repo root; no agreed component's responsibility covers reports. Not referenced by the milestone's diff. |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Research note (prose); no agreed component holds research notes. |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Research note (prose); no agreed component holds research notes. |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Research note (prose); no agreed component holds research notes. |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Research note (prose); no agreed component holds research notes. |

Count: 12 file entries in the change set outside `.harness/` (5 committed, 7 uncommitted); 6 attributed, 6 unmapped.

## Claim vs Observation

- Claimed C9 and observed C9: no component mismatch.
- Not part of the committed milestone: `server/scripts/e2e-runner-package.test.ts` is untracked on this branch. Its header cites M63zx / FR144 / AC142, not M63zzd. It is attributed to C9 by path and role, but it is outside the milestone's commits.
- Uncommitted and unmapped: the two `reports/` files and the `research_notes/Model roles and upgrade options/` folder (four files) are present in `git status --porcelain` and are not attributable to any agreed component.
- Location: C9's agreed Location (`ops/`) does not match the observed path (`server/scripts/`); D-M63zs-1 in `architecture.md` records `server/scripts/` as the C9 location for this tooling.
