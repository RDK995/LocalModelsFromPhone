# M63zzzzzzl T2b handoff (Cheap attempt 1)

Last completed step: added the FR249 (2) roll-back `it` to server/src/http/jobsContainerTextTurnCap.test.ts; it passes.
Current diff state: only server/src/http/jobsContainerTextTurnCap.test.ts changed by this task (untracked file, 3 tests, all pass, exit 0).
The earlier same-file `it` (line ~152) is unchanged. No production file touched.

Validation already run:
- cd server && bun test src/http/jobsContainerTextTurnCap.test.ts -> 3 pass, 0 fail (exit 0).

Not yet done:
- Separate-file `it` (AC3): tried, removed. The set-up did not reach the intended path. The task-2 file guard rejected the task
  ("The file guard rejected the task and nothing was committed") and the last-turn unit check passed, so the earlier block never failed.
  Needs a different set-up (the earlier file's commit probably trips the guard; check how jobsOffLimitsContainerText sets a separate file).
- Stored red test (AC1): not observable over HTTP (ctx.redTests is in-memory only). Proxies used: protected sha and HEAD content (already in the same-file test), plus
  the roll-back `it` checks the disk after the retry equals the stored red content (EARLIER_RED + OWN_BLOCK).
- Red evidence file .harness/evidence/M63zzzzzzl-T2b-red.log not written. Needs: temporarily change one expected value in each new expect, run, paste failing lines, restore.
- Remaining validation: bun test jobsOffLimitsContainerText / jobsContainerTextQuestion / jobsTurnCapFinish, bun run typecheck, bun test planReplay + redReplay.

Exact next step: write the sep-file set-up fix (or report it as not achieved), make the red log, then run the remaining commands.

Roll-back `it` observed behaviour: repair "not cleared"; then the review model is asked and the reply is unreadable so the decision is "keep"; then task_retry; then the job settles as waiting_for_you with a task question whose options are ["Try once more", "Stop the job"] (not the widen question). The test answers Stop (choice 1) and expects state "stuck" with reason containing 'The owner chose "Stop the job"'.

## Orchestrator addendum after continuation 1 (INTERRUPTED at its 40-turn limit, 2026-11-17)
Repository state read by the orchestrator (not the worker's account):
- server/src/http/jobsContainerTextTurnCap.test.ts now has 4 `it`s: setup (:172), same-file (:184), roll-back (:213), and a NEW separate-file `it` (:234) with helpers (sepTask1/sepTask2, separateCommitted, SEP_WIDENED, EARLIER, OWN_FILE, OWN_TEST).
- The interrupted worker's last words: "Clean failure for the separate-file check. Restoring that line now, then writing the red log." It was mid red-evidence mutation. FIRST verify every expected value in the separate-file `it` (and the others) is the intended one, not a temporarily mutated value.
- .harness/evidence/M63zzzzzzl-T2b-red.log does NOT exist yet.
- The Orchestrator note's indirect stored-red-test check (AC1) is NOT added yet: the same-file `it` only has a comment saying the stored red test follows.
Remaining: AC1 indirect check (or a precise reason it is unreachable), red log, then all three Tests commands. Keep turns tight: this is the last continuation.
