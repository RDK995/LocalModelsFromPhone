TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION - a bounded change to the step-definition attempt loop in jobs.ts with a job-API test oracle; ordinary implementation.

Goal:
FR158 part 3. In /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts, in the step-definitions attempt loop (lint/typecheck block at about lines 1950-1985: `tidyAndCheckStepFiles`, `previous`, `lastFailure`, the `step_file_checks` events), keep a file that already passed instead of letting a retry break it:

When an attempt follows an attempt whose lint or typecheck failed (the previous attempt's outcome was a `step_file_checks` failure with check C and output O), and this attempt's tidy/check also fails on the same check C with output O2, then for each step file F written by this attempt such that
  (a) F was also written by the previous attempt and its path does not appear in O (it passed the previous check),
  (b) this attempt's content of F differs from the previous attempt's written content of F, and
  (c) F's path appears in O2,
F is written back to the previous attempt's version (the content that was on disk after the previous attempt's tidy, or the content written by it - pick the one that passed the previous check, i.e. after tidy). Then run tidyAndCheckStepFiles once more (same arguments) and judge the attempt on THAT run (pass -> carry on to the frozen-file check, red gate etc. as today; fail -> the usual failure handling with that run's output). Push one job event `{ kind: "step_file_kept_previous", detail: "attempt <n>: kept the previous version of <F> (it passed the <C> and this answer broke it)" }` per file put back, before the re-run's step_file_checks event. Files named in O, new files and unchanged files take the model's answer as today. Remember per attempt what is needed (check name, output, written files' post-tidy contents) and reset it when an attempt's checks pass or fail differently, so the rule only applies to back-to-back same-check failures. Path matching: a file counts as "named" in an output if its relative path (as written, e.g. features/step_definitions/vite_config.ts) or its basename-with-dir as the tool prints it appears in the output text; look at what tidyAndCheckStepFiles output looks like for tsc (`path(line,col): error TS...`) and the linter, and use the relative path.

Unchanged: attempt counts (MAX_STEP_DEFINITION_ATTEMPTS; the re-run does NOT count as a new attempt), the FR131 single send-back limit, the step-definition review, every trap and check, reply formats, the outline and import corrections, the runner.

Build red, green, refactor: write the new job-API test first, see it fail on today's code, then change the code.

Relevant Requirements:
FR158 (3) and (4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (read lines 2195-2236).

Acceptance Criteria (M63zzl-AC3):
- New job-API test with a scripted model (model it on server/src/http/jobsStepFileChecks.test.ts: its setup of a ready TypeScript project, scripted step_definitions replies and eventsOf helper): attempt 1's answer has two TypeScript step files A and B, the typecheck fails naming only A; attempt 2's answer fixes A but breaks B (a type error in B). Expect: one step_file_kept_previous event naming B, B on disk equals its attempt-1 version, the re-run step_file_checks event for attempt 2 says passed, and the job goes on to the next stage (red gate / onward as in the existing passing tests). No attempt 3 step_definitions request is made.
- Same setup where attempt 2's answer still breaks A (named in the previous errors): A takes the rewrite (no step_file_kept_previous for A) and the attempt fails as today.
- A retry whose answer breaks no clean file (fixes A, B unchanged) behaves as today: no step_file_kept_previous event, a single step_file_checks event for attempt 2.
- Existing tests in jobsStepFileChecks.test.ts, jobsStepDefinitionReview.test.ts, jobsRedGate.test.ts, jobsSameScenarioTs.test.ts pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (lines ~1740-1760 for loop state incl. lastFailure, ~1895-2000 for corrections, writes and the check block)
- server/src/jobs/stepFileChecks.ts (tidyAndCheckStepFiles ~line 101, its output format)
- server/src/http/jobsStepFileChecks.test.ts (pattern for the new test; read only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsKeptPreviousStepFile.test.ts (new)

Constraints:
- Do not edit any existing test file.
- Another worker edits server/src/jobs/importCorrections.ts and a new server/src/jobs test file concurrently; do not touch them. If typecheck fails ONLY in files you did not change, report it rather than fixing it.
- Do not commit. Obey every rule in /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzl-HARD-RULES.txt.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsKeptPreviousStepFile.test.ts && bun test src/http/jobsStepFileChecks.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsRedGate.test.ts src/http/jobsSameScenarioTs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (which new tests failed before the code change)
- Unresolved issues
