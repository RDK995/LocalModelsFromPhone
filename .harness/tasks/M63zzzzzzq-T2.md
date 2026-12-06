TASK (M63zzzzzzq T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a pure output classifier at the final-checks stuck path plus a pause-choice branch for its new reason, with tests; clear oracle from this run's real output)

Read first: .harness/tasks/_M63zzzzzzq-rules.txt (standing rules; breaking one is a failed attempt). Another worker is concurrently editing server/src/jobs/featurePlan.ts and a new test file; do not touch them.

Goal:
When a FEATURE job's final_scenarios check fails and every failing step is an "is absent" file step (`the file "<path>" does not contain "<text>"` or `the file "<path>" does not exist`) from an EARLIER job's frozen feature file (features/job-<other id>.feature, not this job's own features/job-<job.id>.feature) on a path the current job's tasks were allowed to change, the job ends stuck with a plain planning-clash reason naming the earlier check (scenario name), the step and the file, and the feature pauses with pause_choices WITHOUT "try_again" and pause_suggested "replan". Any other final_scenarios failure (or final_unit failure, or a non-feature job) keeps today's stuck reason, pause choices and suggestion exactly.

Relevant Requirements:
FR254 (2), (3) — .harness/requirements.md lines 5544-5580; AC253 lines 7565-7570.

Acceptance Criteria (verbatim):
- M63zzzzzzq-AC2: Safety net: a feature job whose final_scenarios fail only on an earlier job's frozen "does not contain" / "does not exist" file step on a file the job's tasks were allowed to change ends with a planning-clash reason naming the earlier check, step and file, and the feature pauses with pause_choices without "try_again" and "replan" suggested; a final_scenarios failure on any other step keeps today's stuck reason and pause choices (AC253, FR254 (2), (3)).

Where the code is:
- server/src/jobs/jobs.ts ~3026-3040: `runFinal` / `final = await runFinal()` / known repairs / `if (!final.ok) { stuck(final.output); return; }`. The failed check record is the last pushed job.checks entry (check "final_scenarios", output = failureOutputForModel(raw)). final.output begins "The final_scenarios check failed (...)".
- server/src/jobs/taskChecks.ts ~282-310 runFinalChecks (read only; do not change).
- server/src/jobs/featureJobs.ts: pauseChoices (~22-25, DO NOT change its signature or results), onFeatureJobEnded (~323-350) sets pause_choices: pauseChoices(feature.plan, index), pause_suggested: "try_again". Add the branch there: when the stuck reason is the planning-clash reason, pause_choices = pauseChoices(...) without "try_again" and pause_suggested = "replan"; everything else identical.
- The job's tasks' allowed files: look at the Job / plan task type (server/src/jobs/jobStore.ts) — the job plan's tasks each have a `files` list; use the union (and test_file if tasks carry one).
- Real failing output from this run (job c79f4243, check final_scenarios), to base the parser and its test on:

```
.....................F-.............

Failed scenarios:
  1) Form elements are present without any submit handler logic # features/job-86801f1d-da41-4ff7-b9aa-72ab9397125c.feature:11
       Then the file "src/App.tsx" does not contain "onSubmit" # features/steps/ken-menu.steps.ts:127
           AssertionError [ERR_ASSERTION]: the file "src/App.tsx" does not contain "onSubmit": the file contains it
               + expected - actual
           
               -false
               +true
           
               at <anonymous> (/Users/ryankenny/.phone-models-test/worktrees/c79f4243-7f1f-4452-9dc4-ccd6c7c611b8/features/steps/ken-menu.steps.ts:129:10)

1 hook (1 passed)
6 scenarios (5 passed, 1 failed)
35 steps (33 passed, 1 skipped, 1 failed)
0m 0.221s (0m 0.204s executing your code)
$ bun --bun cucumber-js
error: "cucumber-js" exited with code 1
error: script "scenarios" exited with code 1
```
  (full record: .harness/evidence/e2e/2026-11-18T06-10-34-812Z-p4x11z/jobs/c79f4243-7f1f-4452-9dc4-ccd6c7c611b8.json — untracked, read only, do not commit.)

Design (decided):
- New small module server/src/jobs/finalScenariosClash.ts exporting a pure function, e.g. `planningClashOf(output: string, ownJobId: string, allowedFiles: string[]): { scenario, step, file, featureFile } [] | undefined` — returns the clashes when there is at least one failed scenario AND every failed scenario is in a features/job-<id>.feature with id !== ownJobId AND every failed step under it is an is-absent file step whose path is in allowedFiles; otherwise undefined (including when the "Failed scenarios:" block is missing or unparseable: be conservative, fall back to today's path). Also export the reason builder and a predicate (e.g. a fixed reason prefix constant `PLANNING_CLASH_PREFIX` and `isPlanningClashReason(reason)`).
- Reason wording (plain words), one line per clash after a head: `Planning clash: job <earlier job's feature file id>'s check "<scenario>" says <step text without the keyword>, but this job had to change <file>; trying again would fail the same way, so the plan needs a re-plan.` Keep the full original final.output after it so nothing is lost. Name the earlier check, step and file.
- In jobs.ts, only when `job.feature` is set and the failed check was final_scenarios, call the parser; when it returns clashes, stuck(<planning-clash reason>) instead of stuck(final.output). Otherwise unchanged.
- No change to prompts, reply schema, menu phrases, check names (no new check record name), caps, KNOWN_REPAIRS, featureLegacyPause.ts.

Tests:
- server/src/jobs/finalScenariosClash.test.ts (new): the real output above with ownJobId c79f4243-... and allowedFiles ["src/App.tsx"] -> one clash naming the scenario, step and src/App.tsx; the same output with allowedFiles not including src/App.tsx -> undefined; own job's feature file -> undefined; a failure on a non-absent step (e.g. `Then the page contains the text "x"`) alongside the absent one -> undefined; does-not-exist form -> clash; no "Failed scenarios" block -> undefined.
- server/src/http/featureFinalScenariosClash.test.ts (new, route level): model on server/src/http/featureJobsFullRun.test.ts / featureJobOwnChecks.test.ts (their fake model/runner setup). A feature whose job 2 (allowed to change src/App.tsx) fails final_scenarios with output like the above from job 1's frozen feature file -> job stuck with reason starting with the planning-clash prefix and naming the scenario, step and file; feature paused with pause_choices not containing "try_again", containing "replan", pause_suggested "replan". Second case: final_scenarios failing on another step -> today's reason (final.output) and pause_choices from pauseChoices with pause_suggested "try_again". If a route-level harness for final checks is impractical, a test of onFeatureJobEnded with a stuck job record plus a jobs-level test of the stuck reason is acceptable — say which you did.

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/featureJobs.ts, server/src/jobs/taskChecks.ts (read), server/src/jobs/jobStore.ts (read)
- server/src/http/featureJobsFullRun.test.ts, server/src/http/featureJobOwnChecks.test.ts (read, patterns)

Files Allowed To Change:
- server/src/jobs/finalScenariosClash.ts (new)
- server/src/jobs/finalScenariosClash.test.ts (new)
- server/src/jobs/jobs.ts
- server/src/jobs/featureJobs.ts
- server/src/http/featureFinalScenariosClash.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing expect lines unchanged.

Tests:
cd server && bun test src/jobs/finalScenariosClash.test.ts src/http/featureFinalScenariosClash.test.ts src/http/featureJobOwnChecks.test.ts src/http/featureJobProvesChecks.test.ts src/http/featureJobsFullRun.test.ts src/http/featureJobs.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
