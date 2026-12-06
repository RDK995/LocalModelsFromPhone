# As Built — M63zzq

Baseline: 86fdc5d09360d9eac665ed54f029e06f5e9b0ac5
Change source: git diff 86fdc5d09360d9eac665ed54f029e06f5e9b0ac5 HEAD (9 committed files, branch m63zzq-fixed-check-menu) plus `git status --porcelain` (4 uncommitted entries outside `.harness/`, listed below and attributed in the same way)

## Diagram

```mermaid
flowchart TD
  C4["C4 — Server HTTP layer (not claimed)"]
  C7["C7 — Ollama client (context, pre-existing)"]
  C16["C16 — Jobs and projects"]
  NEW1["NEW-e2e-runner-tests (unplanned, uncommitted test tooling)"]
  C4 -->|"JobsOptions.checkMenu flag passed into JobService models"| C16
  C16 -->|"menu proposal request via chatLogged, then ollama.chat"| C7
```

Notes on the diagram: `NEW-e2e-runner-tests` has no product edge in this change set; its only import is of the e2e runner script (test-only). The C4 → C16 edge is the flag wiring only; the C4 test files (below) also call into C16, but test-only edges are not drawn.

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C16 | Jobs and projects | 7: `server/src/jobs/checkMenu.ts` (A), `server/src/jobs/checkMenu.test.ts` (A), `server/src/jobs/checkMenuProposal.test.ts` (A), `server/src/jobs/jobs.ts` (M), `server/src/jobs/packageInstall.ts` (M), `server/check-menu/typescript/ken-menu.steps.ts` (A, fixed step file; path is outside C16's Location `server/src/jobs/`, attributed by responsibility: it is the step file `checkMenu.ts` copies into a job's working copy) | Yes (the milestone's `### Architecture` field is C16) |
| C4 | Server HTTP layer | 3: `server/src/http/jobRoutes.ts` (M), `server/src/http/jobsCheckMenu.test.ts` (A), `server/src/http/jobsCheckMenuGate.test.ts` (A) | No. Observed in the diff; not in the milestone's Claimed Components |
| NEW-e2e-runner-tests | Provisional. Test of the e2e runner's package-request answering (FR144 / AC142 as cited in its header). Test tooling, not product code | 1: `server/scripts/e2e-runner-package.test.ts` (untracked) | No. Not in the commit range; not in the architecture |

Note on the two `server/src/http/` test files: they sit in C4's Location and exercise `createServer` (C4) together with `createProject` and the job pipeline (C16). They are attributed to C4 by location and by the route-level behaviour they test.

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C4 | C16 | The `checkMenu` switch from `JobsOptions` into `JobModelOptions` / `JobService` | `server/src/http/jobRoutes.ts` diff: `checkMenu?: boolean;` added to `JobsOptions`, and `checkMenu: options.checkMenu,` added in the `buildJobRoutes` models object (the `JobService` construction). Pre-existing C4 → C16 edge; this milestone adds the flag |
| C16 | C7 | Menu proposal request sent to the model through the existing job chat path | `server/src/jobs/jobs.ts` diff: `this.chatLogged(this.proposalRequest(job, language, library, rejectedAttempt, menuOffer), "proposal", ...)`. The path ends in pre-existing `this.ollama.chat(request)` at `server/src/jobs/jobs.ts` lines ~4829 and ~4843, with `OllamaChatClient` imported from `../generations/manager` and `../ollama/client` (lines 9-10). Pre-existing mechanism, reused by this milestone's code. Context edge |
| C16 (internal) | C16 (internal) | Not drawn. `jobs.ts` imports `./checkMenu`; `checkMenu.ts` imports `./packageInstall` (`NPM_NAME`) and `./scenarios`; `checkMenu.ts` reads `server/check-menu/typescript/ken-menu.steps.ts` via `readFileSync` (`MENU_STEP_SOURCES`) and `writeAndProveMenuChecks` writes it into the job worktree at `features/steps/ken-menu.steps.ts` | `server/src/jobs/checkMenu.ts` lines 9-12 and `MENU_STEP_SOURCES` / `MENU_STEP_FILE`; `server/src/jobs/jobs.ts` import line for `./checkMenu` |
| C4 tests | C16 | Test-only: `jobsCheckMenu.test.ts` and `jobsCheckMenuGate.test.ts` import `createProject` (`../jobs/createProject`) and `TaskLimits` (`../jobs/jobs`) | `server/src/http/jobsCheckMenu.test.ts` lines 11-13; `server/src/http/jobsCheckMenuGate.test.ts` lines 15-17. Not drawn |
| NEW-e2e-runner-tests | (none in product) | Test-only: imports `./e2e-runner` (`server/scripts/e2e-runner.ts`, pre-existing, not changed in this change set) | `server/scripts/e2e-runner-package.test.ts` lines 6-7. Not drawn |

Product edges drawn: 2 (C4 → C16; C16 → C7 context). Test-only edges listed, not drawn: 2.

## Unmapped Files

| File | Why it could not be attributed |
| --- | --- |
| `reports/M51 series audit.md` (untracked, `??` in `git status --porcelain`) | A written report outside any component's responsibility; no code. Not known to belong to M63zzq from the diff |
| `reports/Model roles and upgrade options.md` (untracked) | A written report outside any component's responsibility; no code. Not known to belong to M63zzq from the diff |
| `research_notes/Model roles and upgrade options/claude_tier_routing.md` (untracked) | Research notes, no code; no agreed component covers research notes |
| `research_notes/Model roles and upgrade options/runtime_reliability_levers.md` (untracked) | Research notes, no code; no agreed component covers research notes |
| `research_notes/Model roles and upgrade options/job_model_candidates.md` (untracked) | Research notes, no code; no agreed component covers research notes |
| `research_notes/Model roles and upgrade options/review_chat_research_models.md` (untracked) | Research notes, no code; no agreed component covers research notes |

Attribution count: 10 of 16 files (9 committed, 1 uncommitted test). 6 unmapped.

## Claim vs Observation

- Claimed `C16`: present in the diff (`server/src/jobs/checkMenu.ts`, `jobs.ts`, `packageInstall.ts`, two `checkMenu` tests, and the fixed step file at `server/check-menu/typescript/ken-menu.steps.ts`). No claimed component is absent.
- Observed `C4` (`server/src/http/jobRoutes.ts` and two test files in `server/src/http/`): not in Claimed Components.
- Observed `NEW-e2e-runner-tests` (`server/scripts/e2e-runner-package.test.ts`): not in Claimed Components; uncommitted (untracked) at the time of recording.
- Uncommitted entries inside the change set: `server/scripts/e2e-runner-package.test.ts`, the two `reports/` files and the four `research_notes/` files. These were found by `git status --porcelain`, not by the commit range.
- C16's Location in the architecture is `server/src/jobs/`. The fixed step file for the menu is at `server/check-menu/typescript/ken-menu.steps.ts`, outside that location. It was attributed to C16 by responsibility.
- No change to `server/src/index.ts` appears in the diff, and `grep checkMenu server/src/index.ts` returns nothing. In this change set nothing sets `checkMenu` to true in production; `jobRoutes.ts` describes the switch as one that "FR164 turns on in main()". Recorded as observed; no judgement made.
