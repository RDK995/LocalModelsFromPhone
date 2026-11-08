# Diagnosis: e2e-front-end-screen, run 2026-11-08T00-54-34-640Z-2n0rkt

## Where it went wrong

The feature's first job ("Add Vite + React toolchain", job f7c84f44) never got past writing its tests. The feature questions and plan went through, and the job's checks were approved, but the step definitions failed four times. The job was sent back once to have its checks rewritten, then failed four more times and was marked stuck. That paused the feature. The owner's real server stayed idle the whole run, so this was not a busy-server stall.

The failures, round by round (from the job's events and `stuck.steps_tried`):

- Round 1 (proposal 1): two typecheck failures (`Property 'dependencies' does not exist on type '{}'`, then `'jsx'`) and one lint failure. Attempt 4 passed the file checks and the step review, then failed the red gate: `given_when_error` on `Given the file vite.config.ts exists at the project root` -> `vite.config.ts does not exist`. The checks were sent back as untestable (`checks_sent_back_untestable`).
- Round 2 (proposal 2, the rewrite): the scenario `vite.config.ts registers the React plugin` came back **with the same Given step word for word** (`the file vite.config.ts exists at the project root`).
  - Attempts 1 and 2: red gate `given_when_error` in all three scenarios: `The "paths[0]" property must be of type string, got undefined`. The step file built paths with `path.join(this.projectRoot, ...)`. `this.projectRoot` is a world property the model made up, and nothing sets it.
  - Attempts 3 and 4: the path bug was gone (`process.cwd()` fallback), but the red gate failed on the same Given as round 1: `vite.config.ts does not exist`. After the fourth attempt the job went stuck with `failing_check: red_gate`.

## Why

There are two causes, and both come from the model's answers. In each case the code had a chance to catch the mistake and didn't.

1. **The scenario needs, as its starting point, something the job itself is supposed to create.** Creating `vite.config.ts` is part of this job's work. The red gate runs before that work, and it needs every Given/When step to pass so that only a Then step fails. A Given that asserts the file exists will fail before the work every time, however the step definitions are written. Only changing the scenario can fix it. The server did notice this once and sent the checks back. But the rewrite returned the same Given sentence, and nothing compared the rewrite with the step that had just failed the red gate. So round 2 used all four step-definition attempts again on a scenario that could never pass the gate. Attempts 3 and 4 of round 2 also failed with the exact same message on the exact same step, and the loop kept going. Neither the scenario reviewer nor the step-definition reviewer flagged the Given.

2. **The step file read a value that is never set** (`this.projectRoot`, later `this.parameters?.paths?.[0]`). The Cucumber `this` has no type, so typecheck and lint both passed. The step review passed it too. The mistake only showed up at the red gate as a crash inside a Given. That used up two of round 2's four attempts.

## Proposed fix

Code fixes only. No prompt changes needed.

1. **Reject a rewrite that brings back a step that already failed the red gate before any Then (main fix).** Each red-gate `given_when_error` is recorded per job: the step sentence plus the error. When the proposer replies during an untestable send-back (FR131), or in any later proposal round for the job, the server checks the reply mechanically. If a scenario still holds, in a Given or When position, a sentence that failed this way with an error that is not a code crash (for example "does not exist" or an assertion), the proposal is invalid. It goes back to the proposer through the existing rejected-attempt path (the M51zq / M51zzp repeat-note mechanism) with a reason like: `The step "<sentence>" failed before the work in the red gate (<error>). What the job creates cannot be a Given; check it in a Then step instead.` Code then guarantees that a rewrite after an untestable send-back really changes the step that failed. Place: the proposal check in `server/src/jobs/jobs.ts`, next to the existing `same` / `earlier` repeat detection (around lines 3580-3600), fed from the red-gate failures in `redGate.ts`.

2. **Stop retrying the step definitions early when the same Given/When fails twice in a row with the same message.** If two red-gate attempts in a row both report `given_when_error` on the same step sentence with the same error text, rewriting the step file has not helped. The server should go straight to the send-back, or to stuck if the send-back has already been used, instead of spending the remaining attempts. In this run that would have saved the last attempt and its review (about two minutes) and given a clearer stuck reason. Place: the step-definition attempt loop in `server/src/jobs/jobs.ts`, beside `sendBackUntestable`.

3. **Catch reads of world properties that nothing sets before the red gate runs.** Add a step-trap check next to trap (3) in `server/src/jobs/stepTraps.ts`. It already knows which `this.<name>` each step sets and reads. The new check flags a read (for example `this.projectRoot`) that no step, hook or world constructor in the project or the new files ever sets. It reports this as a trap with a plain-words reason (`this.projectRoot is read but never set; use process.cwd() for the project folder`). As a narrower auto-correction in `importCorrections.ts`, the server can also rewrite the well-known forms `this.projectRoot` and `this.parameters?.paths?.[0]`, used as a folder, to `process.cwd()`. Each rewrite is recorded as a job event, the same way the M63zzh import corrections are.
