TASK M63zzzzzzc-T3b — known fixes at the red stage too, and a repair that does not clear the block leaves nothing behind

Tier: Top (opus). Routing: reason_code DIFFICULT_CONCURRENCY — changes checkRed's rejection flow (worktree reset, test removal, attempt lifecycle) and the rollback of a server repair; being wrong silently breaks the red stage for every job.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzc-rules.txt and follow it exactly. Requirement: FR243 lines 5097-5116 of .harness/requirements.md, esp. (2) "After any check run of an attempt (red, green, the final checks, the type check)" and (3) "If the checks then pass or a failure points at a changeable file, the task goes on as today with no attempt used".

State before you start (committed): T1 server/src/jobs/offLimits.ts; T2 (7c4a600f) `offLimitsBlock` hook + off_limits_block events; T3 (61b41afe) server/src/jobs/knownRepairs.ts KNOWN_REPAIRS + jobs.ts `knownRepairsFirst` (~:5213) wired at the green finish (~:4187), turn-cap finish (~:4270) and final checks (~:2984). Read `git show 61b41afe -- server/src/jobs/jobs.ts` first. The T3 verifier found two gaps; this task closes exactly those:

Gap 1 — red stage not repaired. At jobs.ts ~:4140 the red stage's failing run (check "typecheck"/"red", opts redStage: true) only records the block; checkRed (~:5125) has already reset the worktree and removed the test by then. FR243 (2)/(3) say the known fixes run after ANY check run, including red and the red-stage type check.
  Decision: run `knownRepairsFirst` for a red-stage block BEFORE checkRed rejects (i.e. inside/at the end of checkRed's rejection path, before resetJobWorktree / test removal), with the re-run being the same red checks (checkRedStage). If cleared, checkRed proceeds as if those red checks had given that re-run result (red passes → the normal red-passed path; or the failure now points at a changeable file → the normal rejection as today), with no attempt used. If not cleared, the rejection proceeds exactly as today. Keep the existing red-stage behaviour of existing features (M63zzzzzw redMatcherMessage, red typecheck gate, already-done paths) unchanged — every existing test must still pass with its expect lines unchanged; if an existing feature already repairs the same thing earlier, that is fine (the known repair then simply does not apply).
  Note: before red passes the red test is the worker's own file (T2 adds test_file to jobFiles at the red stage), so red-stage blocks are tsconfig/settings/server-file blocks.

Gap 2 — a repair that runs but does not clear the block persists. In `knownRepairsFirst`, a repair that changed a file is committed and ctx.redTests / job.protected_tests updated BEFORE the re-run, and stays when the block is not cleared.
  Decision (milestone Outcome: "When no repair clears it, the task goes on exactly as today"): a repair's changes become permanent only when the block is cleared. When no repair clears it, the worktree, the job branch commits, ctx.redTests, job.protected_tests and any other state a repair touched are back exactly as before the first repair ran (e.g. commit only after the re-run clears; or record the pre-repair commit and restore the job worktree to it with the server's existing worktree reset helpers inside the JOB worktree — never in this repository). Keep the off_limits_repair events (they record what was tried) with outcome "not cleared".

Also (small): the attemptEnd site at ~:3920 stays observation-only (no repair applies to an assertion mismatch; leave it), but add a one-line comment there saying why.

Relevant Requirements: FR243 (2), (3), (5); AC242. Criterion M63zzzzzzc-AC3 (verbatim): "Known fixes first: when a known repair applies and clears the block, a job event names the repair and file, the re-run checks pass or point at a changeable file, and the task's attempt count is unchanged (no attempt used); when no repair clears it the task goes on exactly as today; the worker cannot open a block (AC242, FR243 (3), (5))."

Acceptance Criteria (add tests to a NEW file server/src/http/jobsOffLimitsRepairRed.test.ts; do not edit existing test files, including T2's and T3's):
- red-stage cleared: a red-stage check run blocked only by an off-limits file a known repair fixes (e.g. tsconfig.json lacking the React settings / DOM lib that the red test's type check needs, or an uncommitted server-written file) → off_limits_block (red or typecheck check) then off_limits_repair "... (red|typecheck check): cleared"; red passes without the red attempt counted as failed (attempt count equals the no-block run; no red rejection check_failed for that run).
- not cleared rolls back: a block where a repair applies and changes a file but the re-run is still blocked (construct one: e.g. tsconfig.json that the React-settings merge changes but which still has a second, unfixable error such as an invalid compilerOptions value) → off_limits_repair "not cleared"; afterwards the job worktree's tsconfig.json content and the job branch's commit list are identical to a run where no repair ran (assert file content and no "known repair" commit in git log of the job worktree/branch), and the job's later event kinds / final status match today's path.
- re-run points at a changeable file: a case where after the repair the remaining failure points at a task file → outcome cleared, the task goes on through the ordinary failure path (task_retry as today), no extra attempt beyond the ordinary one.
- Red first: write the tests, see them fail, then implement. Record red-run counts.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/knownRepairs.ts
- server/src/jobs/knownRepairs.test.ts (add tests only; existing expect lines unchanged)
- server/src/jobs/taskRedGreen.ts (only if the red re-run needs it; behaviour otherwise unchanged)
- server/src/http/jobsOffLimitsRepairRed.test.ts (new)

Constraints: existing expect lines unchanged (rules file); deterministic code; no prompt/schema/model-call change; short FR243 comments; no dependency.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsBlock.test.ts src/jobs/knownRepairs.test.ts src/jobs/offLimits.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsRedDispute.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (red-stage wiring, rollback mechanism, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
