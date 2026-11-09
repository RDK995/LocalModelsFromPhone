## M63zzzg — A scenario placed on a task that cannot reach a file it names is moved to the later task that lists that file, or the file is added to the task, so no task is gated on a file it may not write

Status: DONE

### Outcome

FR177 (AC176). Fix loop round 1's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-09T10-53-16-590Z-el70k7, diagnosis `.harness/evidence/e2e/2026-11-09T10-53-16-590Z-el70k7/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 24ce62b3 of e2e-front-end-screen had an accepted plan whose task 1 (files index.html, src/main.tsx, tsconfig.json) carried the scenarios "App renders a page header with a title" and "Entry point and App component files exist", both naming src/App.tsx, which only task 2 listed; the worker's src/App.tsx write was refused by the file guard (worker invalid), the scenarios check failed three times ("found no such file in the project folder"), both split attempts were invalid (task_split_skipped) and the job stopped on a task_question. The post-accept plan checks (validatePlan; gateSharedScenariosLate in server/src/jobs/taskPlan.ts ~line 239, which only moves a scenario named on two tasks; fixPlaceholderAndTsconfig in server/src/jobs/jobs.ts ~line 73) never compare a scenario's quoted file paths with the files its task or an earlier task may write. Fix (FR177 (1)-(6)): (1) a pure helper (e.g. scenarioFilePaths beside givenFilePaths in server/src/jobs/settledCommandScenarios.ts) collects quoted project file paths from every Given, When and Then step with givenFilePaths' detection (quoted word, no spaces, no ://, holding / or a file extension; library-phrase args count); givenFilePaths unchanged. (2)-(4) a pure plan helper (e.g. placeScenariosWhereTheirFilesAre(tasks, scenarios, worktree) in a new server/src/jobs/taskPlanScenarioFiles.ts, following taskPlanPlaceholder.ts) treats a path as reachable for task N when it is in task N's files, an earlier task's files, or exists in the worktree (leading ./ stripped); a scenario with an unreachable path that a later task lists moves to the last such later task (moves returned for one plan_normalised event, clause e.g. `Scenario "..." moved from task 1 to task 2 (it needs src/App.tsx)`); an unreachable path no task lists is added to task N's files (returned for one plan_files_added event, like plan_tsconfig_added); never mutates the input. (5) wired into both accept paths of server/src/jobs/jobs.ts (plan ~line 2836 and split ~line 3180) after gateSharedScenariosLate and before fixPlaceholderAndTsconfig, scenarios from job.approved_scenarios.proposal.scenarios matched by name; an all-reachable plan is unchanged with no event. (6) prompts, validatePlan, gateSharedScenariosLate, the file guard, givenFilePaths and the scenarios check unchanged; existing tests' assertions unchanged; made-up model answer edits only under the owner's standing class-level OK, each listed in Evidence. Any other existing expect line changing is a FR137 stop. Signals: none (2 production files plus one new helper: server/src/jobs/settledCommandScenarios.ts, server/src/jobs/jobs.ts, new server/src/jobs/taskPlanScenarioFiles.ts; about 2 worker tasks (pure path and placement helpers with unit tests; wiring into both accept paths with job-API tests); one outcome: no task is gated on a scenario needing a file it cannot write). New tests beside the existing ones (e.g. server/src/jobs/taskPlanScenarioFiles.test.ts; server/src/http/jobsPlanScenarioFiles.test.ts following jobsPlanSharedScenario.test.ts). Built red, green, refactor. Focused tests only (owner 2026-10-18), each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanPlaceholder.test.ts`; group 2 `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts`; group 3 `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsProgressFields.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR177. Traces to: FR177, AC176, FR104, FR137, FR141, FR150, FR157, FR170, FR173.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzg.md` — RECORDED (2 claim mismatches: C16 defined in D-M36-1 not the Components list; untracked server/scripts/e2e-runner-package.test.ts observed, not claimed)

### Acceptance Criteria

- [x] **M63zzzg-AC1**: The all-steps path helper returns the quoted project file paths from Given, When and Then steps (including library-phrase arguments) and skips words with spaces, `://`, or no `/` and no extension; givenFilePaths' existing results are unchanged (AC176 (d), FR177 (1)).
- [x] **M63zzzg-AC2**: The pure placement helper on run el70k7's plan (task 1 index.html, src/main.tsx, tsconfig.json with both scenarios naming src/App.tsx; task 2 src/App.tsx, tsconfig.json, no scenarios) moves both scenarios to task 2 and reports both moves naming src/App.tsx; a path no task lists and the worktree lacks is added to its task's files and reported; a plan whose paths are all reachable (own task, earlier task, or in the worktree) comes back unchanged with nothing reported; the input is not mutated (AC176 (a)-(c), FR177 (2)-(4)).
- [x] **M63zzzg-AC3**: Through the job API, an accepted plan like el70k7's records a plan_normalised event naming the move and src/App.tsx with task 1 no longer carrying the scenarios, a plan with an unlisted path records plan_files_added with the path in the task's files, and an all-reachable plan records neither; the split accept path applies the same step (AC176 (e), FR177 (5)).
- [x] **M63zzzg-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line, with any made-up model answer edits listed in Evidence; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC176 (f), FR177 (6)).

### Baseline

6287c9012c918525b21a837a62b48d7ef83a2f5b on m63zzzg-scenario-files-reachable (tree had only others' uncommitted .harness/evidence/e2e/..., reports/, research_notes/, server/scripts/e2e-runner-package.test.ts, .harness/as-built/M63zzt.md; not owned by this milestone, left uncommitted and untouched)

### Evidence

- T0 — archive M63zzzc-M63zzze detail (milestones.md 3862 -> 3702; 160 = 193 archived - 33 stub lines): Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS. Verifier: check-state.py exit 0, archives byte-identical to HEAD sections. Commit bd5e5c88. `.harness/evidence/M63zzzg-T0-verifier.log`
- T1 — scenarioFilePaths (shared private collector with givenFilePaths, behaviour unchanged) + new server/src/jobs/taskPlanScenarioFiles.ts (placeScenariosWhereTheirFilesAre, scenarioMovedDetail, filesAddedDetail) + tests: Cheap (haiku, BOUNDED_LOW_RISK), attempt 1, PASS. Verifier: group 1 + typecheck exit 0, 100 pass 0 fail (253 expect), tsc clean; files within allowed list; tests weakened NO. Commit 201de8dd. `.harness/evidence/M63zzzg-T1-verifier.log`
- T2 — private placeScenariosByFiles in jobs.ts, wired on the plan accept path and the split accept path after gateSharedScenariosLate and before fixPlaceholderAndTsconfig; new server/src/http/jobsPlanScenarioFiles.test.ts (M63zzzg-AC3 (a) move, (b) plan_files_added, (c) all-reachable neither, (d) split path): Mid (sonnet, ORDINARY_IMPLEMENTATION), attempt 3, PASS. Verifier: group 2 exit 0 21 pass 0 fail; group 3 exit 0 11 pass 0 fail; typecheck exit 0; no existing test file changed. Commit e063d944. `.harness/evidence/M63zzzg-T2-verifier.log`
- AC1: settledCommandScenarios.test.ts, 5 new M63zzzg-AC1 tests. AC2: taskPlanScenarioFiles.test.ts (el70k7 3-file plan as written, unlisted path, three all-reachable variants, ./ match, non-mutation, unknown name). AC3: jobsPlanScenarioFiles.test.ts (a)-(d).
- AC4 (implementation-side): `git diff 6287c901 HEAD --stat -- server` = new taskPlanScenarioFiles.ts/.test.ts, jobsPlanScenarioFiles.test.ts; edits jobs.ts (+10/-1), settledCommandScenarios.ts, settledCommandScenarios.test.ts (only removed line: the import line, extended with scenarioFilePaths; new tests appended). No expect line changed or removed; no made-up model answer edits.

### Validation

Reviewer runs once, from server/, each group in the foreground, never backgrounded, no full suite (owner 2026-10-18): group 1 `bun test src/jobs/taskPlanScenarioFiles.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanPlaceholder.test.ts`; group 2 `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts`; group 3 `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsChangedFiles.test.ts src/http/jobsProgressFields.test.ts`; then `bun run typecheck`. Diff: 6287c901..HEAD.

### Review

- Cycle 1 (whole milestone, diff 6287c901..HEAD): PASS, reviewer tier Mid (sonnet; highest routed task tier Mid). AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Groups 1/2/3: 100/21/11 pass, 0 fail; typecheck exit 0. `.harness/evidence/M63zzzg-review.log`

### Review Cycles

0

### Follow-ups

- Planned 2026-11-09 from fix loop round 1 (FR137 steps 3 and 4, job-model trial), run 2026-11-09T10-53-16-590Z-el70k7, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- Not in scope (diagnosis): the scenario reviewer objected four times to the file-existence scenario and the proposal was approved anyway; separate quality point, did not cause the stall.
- Interpretation (FR177 (4), mixed case): when a scenario both moves and names a path no task lists, the path is added to the task carrying the scenario after the move (the later task), not the original task N; both satisfy reachability. Untested edge cases: two later tasks listing the path, two unreachable paths, the mixed case.
- jobsPlanScenarioFiles.test.ts's el70k7 plan uses 2-file tasks (no tsconfig.json) because validatePlan caps tasks at MAX_TASK_FILES=2 (server/src/jobs/taskPlan.ts:22); the pure-helper test uses the 3-file plan as written.
