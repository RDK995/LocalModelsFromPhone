# Diagnosis: run 2026-11-12T11-29-24-017Z-g48dmq (e2e-word-count)

## Where it went wrong

The run never got to building anything. It paused in the planning part of the questions stage (pause step `checks_fixup`) after about 40 minutes.

- The questions went fine (3 questions, answered with the suggested options). But the third question was "How many Cucumber scenarios should the feature file contain?" — the model read "with tests" in the description as "write Cucumber feature files".
- The feature plan (`feature_plan`, accepted on the first try) then had three jobs:
  1. `src/wordCount.ts` — the function (fine).
  2. "Add a new file `features/word-count.feature` ..."
  3. "Add a new file `features/steps/word-count.steps.ts` ..."
- Jobs 2 and 3 put **all** of their work inside `features/`. That folder belongs to the harness (it writes each job's checks there as `features/job-<id>.feature` and the step files under `features/steps/`), and feature checks are not allowed to look inside it (`checkBlank` "path" in `server/src/jobs/checkMenu.ts`, around line 499).
- The checks call (3 tries) and then the checks fix-up for jobs 2 and 3 (3 tries) were all turned down:
  - checks tries 1 and 2, fix-up try 1: `"I call the function ... with """` / `"   "` — an empty or blank text value is not allowed (the model's honest attempt at the "empty input returns 0" case);
  - checks try 3: job 1 had 3 checks (more than 2);
  - fix-up try 2: `Then the file "features/word-count.feature" exists` — folder checks may not look at;
  - fix-up try 3: with no path allowed, the model fell back to `I run the project command "bunx cucumber features/word-count.feature --dry-run"` — not an allowed command. Third failure, feature paused.

## Why

The main cause is in the code, not the model. `validateFeaturePlan` (`server/src/jobs/featurePlan.ts`, line 123) accepts any job request. Nothing stops a plan whose job only writes files in the harness-owned `features/` folder. A job like that can **never** get a valid feature check: every path check into `features/` is turned down, and a command check can only be the unit, typecheck or lint command or `bun run <script>`. So the checks fix-up for jobs 2 and 3 had no correct answer. The model kept trying sensible things and each one was refused. The plan step is the only place this can be caught cheaply, and it let it through. The fix-up then spent three slow tries (about 17 minutes) on a job list that could not be checked.

The model's part: it read "with tests" as "write the project's own Cucumber files", and it did that already in the questions. That is a fair reading, given that the harness itself runs Cucumber, but it is wrong for this harness. The empty-text turn-downs (tries 1, 2 and fix-up 1) are a second, smaller cost. The model wanted to check "empty input gives 0", and the `text` blank of the "call the function" step does not allow an empty value. That cost three tries but did not cause the final pause on its own.

The owner's real server stayed idle the whole run (runner.log, report.md), so this was not a busy-server stall.

## Proposed fix

A code fix at the plan step, so the failure class is removed before any checks are asked for:

1. In `validateFeaturePlan` (`server/src/jobs/featurePlan.ts`), turn down a plan when a job's request names a file path under `features/` (also `node_modules/` and `.git/`; for Python projects, `features/` and `.venv/`). Use the same folder list `checkBlank` uses, shared from `checkMenu.ts` so the two cannot drift. Pull the paths out of the request with a simple path regex (for example tokens like `features/...` ending in a file extension, or the bare folder `features/`). The refusal reads, in plain words: `job 2 asks for "features/word-count.feature", which is in the harness's own checks folder (features/); put the project's own files and tests outside features/, such as "src/wordCount.test.ts"`. This goes through the plan's existing retry with the reason, so the model re-plans (for example as "add unit tests in `src/wordCount.test.ts`"), and that plan can be checked with the unit command.
2. (Secondary, same pass.) For the TypeScript "I call the function {string} in {string} with {string}" step, let the input blank take an empty or blank one-line value (the `value` blank type already allows empty), so that "empty input returns 0" is a valid check rather than a turn-down. If that step's text is passed through to the call as-is, this is a blank-type change in the menu entry only.

No prompt change is needed for (1). The validator's turn-down text is the feedback the retry already carries.
