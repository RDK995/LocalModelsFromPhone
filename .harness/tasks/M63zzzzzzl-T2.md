TASK (M63zzzzzzl T2, Top / opus, reason_code CROSS_CUTTING: turn-limit finish path + protected-file lock/hash state shared with the task's own locked red test)

Goal:
When an attempt ends at the turn limit with the last unit / worker-run unit command failed on a locked earlier-job container text check, the server's container-text-widened known repair (or, if it cannot clear it, the fixed widen question) runs instead of the model-written task question — including when the protected earlier-job test file is the same file as this task's locked red test (test_file). Only test blocks that were already in the protected earlier-job base content are widened; the task's own tests stay byte-for-byte; the protected hash and the stored red test are then kept in step; the re-run passes.

Already built (T1, this branch): widenContainerText (server/src/jobs/redRules.ts) now detects `const list = getByRole("list"); expect(list.children[0].textContent).toBe("New item")` and the other spellings; fixableTextFailures (server/src/jobs/knownRepairs.ts ~102) calls it.

Relevant Requirements:
.harness/requirements.md FR249 (starts line 5307; read to the next "- [FR" entry), "(2)"; FR247 (2)-(3) (container-text known repair and fixed question; grep -n '\[FR247\]'); FR206 (turn-cap finish; grep -n '\[FR206\]'); AC248 (line 7318). Milestone: .harness/milestones.md "## M63zzzzzzl" (### Outcome: "Cause in code (b)" and "Fix (FR249 (2))").

Cause in code (from the diagnosis, verify line numbers yourself):
- At the turn limit with the unit check failing, lastActionPassedUnit (server/src/jobs/jobs.ts ~4245 / ~4612) is false, so the failure comes from failedBase with check null; containerTextWidenOffer (~3984) returns null at once when check is not "unit"; knownRepairsFirst likewise gets nothing to work on.
- containerTextWidenOffer (and its loop ~3995) skip file === rctx.lockedRedTest; in the run, src/App.test.tsx was both the protected earlier-job test (protected_tests) and the task's test_file.
- keepProtectedFileInStep (~4036) keeps hash / stored red test in step for the separate-file case only.

Design:
- A green-or-not attempt that ends at the turn limit whose last unit command (or the worker's own last run of the unit command) failed returns that command's output as the failure with check "unit" (instead of check null), so knownRepairsFirst and containerTextWidenOffer run on it. Other turn-limit endings keep today's path (FR206).
- When the protected earlier-job file equals the locked red test, it is not skipped: widen only the test blocks that are in the protected base content (use the existing testStartLines helper to find test blocks; a block is "earlier-job" if its text appears in the protected base content stored for that file), leave every other block byte-for-byte, then extend keepProtectedFileInStep to the same-file case so the protected hash AND the stored red test (ctx.redTests / the job's stored red content) both match the new file content.
- The widen question (fixed wording, FR247 (3)) is used when the repair cannot clear the failure — unchanged.

Acceptance Criteria (M63zzzzzzl-AC2):
- New route test file server/src/http/jobsContainerTextTurnCap.test.ts, modelled on server/src/http/jobsOffLimitsContainerText.test.ts, jobsContainerTextQuestion.test.ts and jobsTurnCapFinish.test.ts (copy their helpers; do not edit them): job 2-style protected src/App.test.tsx holding job 2's exact block, the same file is the current task's test_file with its own new test block appended; the fake worker's attempt ends at the turn limit with its last unit run failing (received "New itemDelete"). Assert: a container-text-widened repair event is recorded (no model task_question stored, no model task-question call); the earlier-job block now reads toContain("New item"); the task's own block is byte-identical to before; the protected hash matches the new file content and the stored red test equals the new file content; the re-run passes and the task moves on.
- Also assert the separate-file case and a turn-limit ending with no unit failure keep today's path (existing tests in the Tests line cover most of this; add one case only if none does).
- Red first: run the new test before implementing; save the failing output to .harness/evidence/M63zzzzzzl-T2-red.log.
- Existing tests in the Tests line pass with no existing expect line changed.

Relevant Files:
- server/src/jobs/jobs.ts (failedBase / turn-limit finish ~4245 and ~4612, containerTextWidenOffer ~3984-4030, keepProtectedFileInStep ~4036, knownRepairsFirst callers ~3385, ~5652)
- server/src/jobs/knownRepairs.ts (fixableTextFailures, RepairContext), server/src/jobs/redRules.ts (testStartLines, widenContainerText)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/knownRepairs.ts
- server/src/jobs/redRules.ts (only to export an existing helper if needed)
- server/src/http/jobsContainerTextTurnCap.test.ts (new)
- .harness/evidence/M63zzzzzzl-T2-red.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzl-rules.txt and follow every line.
- No other worker is running during this task.

Tests (run as two foreground groups):
cd server && bun test src/http/jobsContainerTextTurnCap.test.ts src/http/jobsOffLimitsContainerText.test.ts src/http/jobsContainerTextQuestion.test.ts src/http/jobsTurnCapFinish.test.ts src/http/jobsOffLimitsAttemptEnd.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsTaskQuestionOptions.test.ts && bun test src/jobs/knownRepairsContainerText.test.ts src/jobs/knownRepairs.test.ts src/jobs/redContainerTextRole.test.ts src/jobs/redContainerText.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), Summary, Files changed, Tests run, Test result (pass/fail counts), Red evidence, Unresolved issues
