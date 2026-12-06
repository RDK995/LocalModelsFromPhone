# Diagnosis: e2e-front-end-screen, job ec20072c (run 2026-11-08T03-38-33-579Z-9omrmd)

The owner's real server stayed idle for the whole run, so this is an app failure, not a busy-server stall.

## Where it went wrong

Job 1 ("Create React entry point and static screen layout") ended stuck at 04:11:59 with "The model gave no usable scenario proposal in 3 attempts."

The order of events:

1. Proposal 1 (03:47) was approved. The server then set the scenario "Project compiles with the static layout in place" to keeps_working, because `bun run typecheck` already passed on the empty starter (event `checks_settled_by_command`, from `settleScenariosByCommand` in `server/src/jobs/jobs.ts`). That scenario also has the Given "the project contains src/main.tsx and src/App.tsx", which the job itself creates, so it can never pass before the work.
2. The step-definition attempts failed, and the job used its one untestable send-back at 03:54:38. Proposal 2 rewrote the feature checks. The When step `the contents of "src/main.tsx" are read` stayed in the first check.
3. Proposal 2 was approved, and the same scenario was settled keeps_working again. The red gate then failed twice with `keeps_working_failed` ("Expected file src/main.tsx not found"), so the checks were sent back at 04:05:28.
4. Proposal 3 was approved, settled keeps_working the same way, and failed the same way twice. At 04:08:45 the red gate also recorded `given_when_error` for the When step `the contents of "src/main.tsx" are read` (ENOENT) in `job.red_gate_given_errors`. The checks were sent back again at 04:11:21.
5. In the next proposal round (04:11:38, 04:11:48, 04:11:59) all three replies were rejected with the same reason: `The step "the contents of "src/main.tsx" are read" failed before the work in the red gate ... What the job creates cannot be a Given`. The last reply (kept in `stuck.output`) does not contain that step at all.

## Why

The cause is in the code, not in the model's answer. Two code paths work against each other.

**Main cause: a rejection the model cannot fix.** In the proposal loop (`server/src/jobs/jobs.ts`, about lines 3686-3707), this is a feature job and the untestable send-back is already used. So `openUntestableSendBack(job)` returns null, and `putInFeatureChecks` copies the saved feature checks (`job.feature_checks`) into the reply word for word. Those saved checks still hold the When step `the contents of "src/main.tsx" are read`. Next, `impossibleGiven(checked.value, job.red_gate_given_errors)` (line ~479, M63zzi / FR155 part 1) looks at every Given and When in the merged proposal, finds that step, and rejects it. Whatever the model writes, the server puts the rejected step back in before the check runs. The rejection then tells the model to move the step to a Then, but the model is not allowed to edit the feature checks. All three attempts fail in the same way, every time, and the job goes stuck. The message also calls the step a Given when it is a When.

**What set it up: settling a scenario by command alone.** `commandSettledCandidates` (`server/src/jobs/settledCommandScenarios.ts:33`, M63zzj / FR156 part 2) looks only at the When (it runs typecheck) and the Thens (success only). It never looks at the Givens. "Project compiles with the static layout in place" has the Given "the project contains src/main.tsx and src/App.tsx", which is false before the work. The scenario was set to keeps_working because typecheck passed on the empty starter, but as written it can only fail before the work. That caused two keeps_working send-backs in a row (04:05:28 and 04:11:21). Each send-back threw away step definitions that were otherwise fine, and the second one led straight into the deadlock above.

A minor model-side detail: in the last red gate, the step definition for the typecheck Then ran an npm script that does not exist ("npm error Missing script"). That made the same keeps_working failure happen once more. It does not change the diagnosis.

## Proposed fix

Code fixes only. Both are deterministic, and no prompt change is needed.

1. **Never reject a proposal for a step the server put in itself.** In the proposal loop, run `impossibleGiven` only on the scenarios the model wrote. Leave out the feature checks that `putInFeatureChecks` copied in (they can be matched by name, or by position since they come first). If an impossible step is in a saved feature check that the model cannot rewrite, do not spend the proposal attempts on it. Do one of these instead:
   - (a) If no untestable send-back has been used yet, open one so that the check can be rewritten (FR131 path).
   - (b) Otherwise, stop the job at once with a clear reason that names the feature check and its impossible step, rather than "no usable scenario proposal in 3 attempts".

   Also make the message say "Given or When" when the step is a When.
2. **Do not settle a scenario by command when its Givens need what the job will create.** In `commandSettledCandidates`, or in `settleScenariosByCommand` where the worktree is known, skip a candidate when any Given names a quoted file path that does not yet exist in the worktree (here `"src/main.tsx"` and `"src/App.tsx"`). A simpler and stricter option is to settle only scenarios whose Givens name no project file except `package.json`. The scenario then stays new, and its Given fails before the work. That Given error is already recorded and sent back as "cannot be a Given", while the model can still rewrite it, so the endless keeps_working loop does not start.

Tests to add: (1) a feature job with the untestable send-back used, whose saved feature check holds a recorded impossible When, does not use up 3 proposal attempts with the same rejection. (2) A typecheck-only scenario whose Given names a missing file is not set to keeps_working.
