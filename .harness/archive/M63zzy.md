## M63zzy — A task the plan leaves with no unit test command runs the project's own unit tests, so a correct config-only task is no longer failed every try

Status: DONE

### Outcome

FR169 (AC168). Fix loop round 2's fix (FR137 step 4), during the job-model trial. Run 2026-11-08T22-23-29-893Z-eejxrr, diagnosis `.harness/evidence/e2e/2026-11-08T22-23-29-893Z-eejxrr/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 20ac251e ("Add Tailwind CSS") task 3 (files ["src/index.css"]) was accepted with unit_test_command ""; validatePlan (server/src/jobs/taskPlan.ts ~line 150-195) only checks it is a string, isConfigOnlyTask skips the red/green rules and the allow-list check runs only when argv is non-empty. planChecks (server/src/jobs/taskChecks.ts ~line 60) always adds a unit check from unitTestArgv(task.unit_test_command, commands), which is [] for a blank command, and runTaskChecks (~line 223) records that as exit 127 "The unit command is empty."; the model's CSS was correct after its lint fix, but every try failed the unit check (10 times), the loop guard tripped, the split gave nothing usable and the job raised a stalled-task question the runner does not answer. Fix: in planChecks, when task.unit_test_command.trim() is empty, the unit check's argv is unitTestArgv(commands.unit, commands) (the project's own unit command, with uv run for a bare Python tool as today); otherwise unchanged. Callers (runTaskChecks' callers, workerActions.ts ~line 182) need no change. Unchanged: unitTestArgv (taskChecks.test.ts:139 expects unitTestArgv("  ", ...) to be []), validatePlan and the plan it returns (taskPlan.test.ts:75 expects a blank command's plan back as given, so the diagnosis's part 2 backstop is not taken), taskRedGreen.ts and taskFailFirst.ts, final checks, the allow-list, runTaskChecks' empty-argv branch, every prompt. Signals: none (1 production file, server/src/jobs/taskChecks.ts; 1 worker task; one outcome). Recon (planning): no existing test calls planChecks with a blank unit_test_command and no test expects "command is empty" text. No existing expect line may change; if building finds one, that is a FR137 stop. New tests beside them (e.g. server/src/jobs/taskChecksBlankUnit.test.ts). Built red, green, refactor. Focused tests (the new test plus src/jobs/taskChecks.test.ts, src/jobs/taskPlan.test.ts, src/http/featureRetryKeepsChecks.test.ts, src/http/impossibleChecksRemovedRoutes.test.ts in one foreground group) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR169. Traces to: FR169, AC168, FR137, FR141, FR150.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzy.md` — RECORDED (C16, C9 observed; 1 claim mismatch: untracked server/scripts/e2e-runner-package.test.ts is pre-existing uncommitted work, not this milestone's).

### Acceptance Criteria

- [x] **M63zzy-AC1**: planChecks for a config-only task (files ["src/index.css"]) with unit_test_command "" or only spaces gives a unit check whose argv is the project's unit command (["bun", "test"] for the TypeScript commands; ["uv", "run", "pytest"] for Python commands whose unit is bare pytest while another command uses uv run), never an empty argv; a non-blank unit_test_command gives today's argv (AC168 (a), (c), FR169 (1)).
- [x] **M63zzy-AC2**: A plan holding that task is accepted by validatePlan, and runTaskChecks over it with a stub runner that passes runs the project's unit command for the unit check and records no "The unit command is empty." (AC168 (b), FR169 (1)).
- [x] **M63zzy-AC3**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (the new test, src/jobs/taskChecks.test.ts, src/jobs/taskPlan.test.ts, src/http/featureRetryKeepsChecks.test.ts, src/http/impossibleChecksRemovedRoutes.test.ts, in one foreground group) pass with counts recorded (AC168 (d), FR169 (2)).

### Baseline

9bb9f823053d964466d03ed8f8af79b90fa04aac on m63zzy-blank-unit-runs-project-unit

### Evidence

- T1 — planChecks blank unit_test_command → project unit command: Cheap (haiku), attempt 1, PASS; verifier PASS; commit bc6fe9ee. Evidence `.harness/evidence/M63zzy-T1-verifier.log`.
- M63zzy-AC1: server/src/jobs/taskChecksBlankUnit.test.ts lines 17-40 (blank, spaces, tab → ["bun","test"] TS; ["uv","run","pytest"] for bare-pytest Python and PYTHON_COMMANDS; non-blank → today's argv).
- M63zzy-AC2: server/src/jobs/taskChecksBlankUnit.test.ts lines 44-64 (validatePlan ok; runTaskChecks unit record command "bun test", exit 0, no "The unit command is empty.").
- M63zzy-AC3: `git diff 9bb9f823 -- 'server/**/*.test.ts'` empty; focused group 82 pass / 0 fail across 5 files; typecheck exit 0.

### Validation

- `cd server && bun test src/jobs/taskChecksBlankUnit.test.ts src/jobs/taskChecks.test.ts src/jobs/taskPlan.test.ts src/http/featureRetryKeepsChecks.test.ts src/http/impossibleChecksRemovedRoutes.test.ts` → 82 pass / 0 fail, exit 0; `cd server && bun run typecheck` → exit 0. Artifact `.harness/evidence/M63zzy-T1-verifier.log`.

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet, review floor; only task Cheap/haiku), diff 9bb9f823..0ab22001; AC1-AC3 PASS; 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; log `.harness/evidence/M63zzy-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-08 from fix loop round 2 (FR137 step 4, job-model trial), run 2026-11-08T22-23-29-893Z-eejxrr, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome.
- Not in this milestone (would change an existing test's assertions): filling a blank unit_test_command in when the plan is accepted (taskPlan.test.ts:75 expects the blank plan back unchanged); changing unitTestArgv for a blank command (taskChecks.test.ts:139 expects []).
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- State file is ~3750 lines (over the 400-line archiving threshold); archiving of settled milestones (e.g. M63zzs-M63zzw) was not done in this phase - archive stubs for 258 milestones already exceed 400 lines.
