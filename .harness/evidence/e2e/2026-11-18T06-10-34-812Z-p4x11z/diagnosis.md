# Diagnosis: run 2026-11-18T06-10-34-812Z-p4x11z (e2e-front-end-screen)

## Where it went wrong

The run stopped in job 3 of 4 ("Wire submit to show a confirmation message"), at the job's last scenario check (`final_scenarios`, `bun run scenarios`). All of job 3's own work was in place. Five of the six scenarios passed. The one that failed was a scenario that belongs to job 2, kept in `features/job-86801f1d-da41-4ff7-b9aa-72ab9397125c.feature`:

> Form elements are present without any submit handler logic
> Then the file "src/App.tsx" does not contain "onSubmit" (it also checks the file does not contain "onClick")

Job 3 had to add a click or submit handler to `src/App.tsx`, so this check had to fail. Nothing job 3 could do would make both job 2's check and its own work pass. The job became stuck and the feature paused.

The owner's real server stayed idle for the whole run (report.md, runner.log). This was not a stall.

## Why

The fault comes from the feature plan, at the feature-checks step (`feature_checks`, accepted on attempt 3 and saved in `feature.json` `job_list.checks`). The model's answer gave job 2 a check that says some text is absent: `the file "src/App.tsx" does not contain "onSubmit"` / `"onClick"`. It did this to capture job 2's request wording, "No handler logic yet". But in the same plan, job 3 builds on job 2 (`builds_on: [2]`), and job 3's request edits `src/App.tsx` to add exactly that handler. A check that says "not there yet", once frozen as a scenario every later job must keep passing, can never hold after the later job does its work.

So the model's answer is the immediate cause. But the code let it through. `validateFeatureChecks` (`server/src/jobs/featurePlan.ts:270`) checks job numbers, how many checks each job has, unique names and the scenario form. It never compares a check against what later jobs in the same plan will change. Then job 2 froze the check into its own feature file. Job 3's final check runs every earlier job's scenarios, so the conflict only showed up at the very end of job 3, about 30 minutes into the run, with no way out except a re-plan.

## Proposed fix

A code fix, in the feature-checks validator. No prompt change is needed.

1. In `validateFeatureChecks` (and the same rule in `keepValidChecks`, so a re-ask keeps the good checks), turn down any "is absent" file check (`the file {string} does not contain {string}`, and also `the file {string} does not exist`) given to job N when its path will be touched by a later job that builds on job N, directly or through a chain of `builds_on`. A path counts as touched when the later job's title or request names it. The refusal reason says, in plain words: "check "<name>" of job N says <path> does not contain "<text>", but job M builds on job N and changes <path>; an earlier job's check cannot forbid what a later job adds". The existing turn-down-and-ask-again loop handles the rest. For re-plans, apply the same rule to new jobs against later new jobs.
2. A safety net for checks already saved, and for paths a later request does not name: when an earlier job's frozen feature file is run inside a later job's `final_scenarios`, and the only failures are "is absent" file steps on files the current job was allowed to change, report this as a planning clash and pause on re-plan, rather than marking the job stuck and offering "try again" (which will fail the same way).
3. Regression test: a two-job plan where job 1 has `the file "src/App.tsx" does not contain "onClick"` and job 2 (`builds_on: [1]`) asks to add a click handler in `src/App.tsx`. The validator must refuse it and name both jobs and the path. The same plan without job 2 must still be accepted.
