# Diagnosis: e2e-front-end-screen, run 2026-11-15T11-47-58-707Z-ij4d9t

## Where it went wrong

The run stopped before any job was built. The feature paused at the checks fix-up step
(`pause_step: "checks_fixup"`) because no feature check for job 3 passed validation in six tries
(three tries at the full checks, then three fix-up tries for job 3 alone).

Job 3 in the agreed job list was **"Define E2E test scenario"**: *"Create a cucumber feature file
that describes the scenario of entering text and verifying that the success message appears."*
Job 4 was **"Implement E2E test steps"** (step definitions for that scenario).

Every check the model wrote for job 3 was turned down, and they fell into two kinds:
- `Then the file {string} exists` / `the file {string} contains {string}` on
  `features/screen.feature`. `checkBlank` (`server/src/jobs/checkMenu.ts:518`) turns this down
  because `features/` is one of the harness's own folders (`TS_HARNESS_FOLDERS`). This happened in tries 1, 3, fix-up 1 and fix-up 3.
- `the command output contains "entering text and verifying…"` after `bun test`. The FR236 rule
  turns this down because a passing test run does not print test names. This happened in try 2 and fix-up 2.

The owner's real server stayed idle the whole time. This is not a busy-server stall.

## Why

The job plan had a job that no allowed check can prove. The only thing job 3 makes is a Cucumber
`.feature` file. The natural (and in this harness, the only) home for that is `features/`, which
checks are not allowed to look at. Job 3 also has no visible behaviour on the page, and nothing in
a test run's output proves it. So the model could not have written a valid check for job 3. Retrying gave the same result six times.
Each try is about 7–11 minutes on the trial model, so the run spent about 45 minutes on it.

The plan guard that should have stopped this is `harnessFolderRefusal`
(`server/src/jobs/featurePlan.ts:121`, FR215). It only matches a **path** written in the job's
request, such as `features/x.feature`. Job 3's request said "a cucumber feature file" without a
path, so the guard let it through. Job 4, which asks for step definitions, has the same flaw.
Writing Gherkin scenarios and step definitions is the harness's own work. Its feature checks
already are the end-to-end tests, and they live under `features/` and run with cucumber-js.

The idea came from the questions stage. The question model added "Implement both the UI and the
E2E tests" as the suggested scope, and a second-round question asked which tool to "pair with
Cucumber". The owner's description never asked for tests. The models' answers set this off, but
the fault that stopped the run is in code: the job-plan check let through a job that can never get a check.

## Proposed fix

Code fix in the job-plan check (`validateFeaturePlan` and the re-plan path in
`server/src/jobs/featurePlan.ts`, next to `harnessFolderRefusal` / `testsOnlyRefusal`):

1. Add a deterministic "harness's own work" detector. A job matches when its title or request asks
   to write Cucumber/Gherkin scenarios or step definitions, by words and not only by path:
   e.g. `/\b(cucumber|gherkin)\b/i`, `/\bfeature files?\b/i`, `/\bstep definitions?\b/i`, `/\.feature\b/`.
   Use the same test with the folder list as the existing path check, so Python is covered as well.
2. Auto-correct instead of re-asking. Drop the matching jobs from the plan in code. Re-point any
   `builds_on` that named a dropped job to that job's own `builds_on`, then renumber. Here jobs 3
   and 4 would go, and the feature would keep jobs 1–2 and their already-valid checks. Record the drop in the feature (for example under
   `turned_down` with a plain reason "the harness writes the feature checks and their step
   definitions itself"). Only when *every* job matches, fall back to a refusal with that reason so the
   plan call is asked again.
3. Optional, same area: in the checks fix-up, if every try for a job is turned down only for
   harness-folder paths, treat that as "this job cannot be checked". Pause with that plain reason
   after the first such turn-down rather than spending all three tries.

Regression test: the job list from this run's `feature.json` (`job_list.jobs`) gets jobs 3 and 4 dropped
and keeps jobs 1–2 with the right `builds_on`. A job that asks for "src/App.test.ts" is kept.

A prompt change, such as telling the question model not to offer E2E-test scope, could help as well,
but it is not needed. The code fix removes the failure class whatever the model writes.
