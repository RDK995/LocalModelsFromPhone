# M63zzze review, cycle 1: CHANGES REQUIRED

Validation (log: .harness/evidence/M63zzze-review.log): group 1 47 pass/0 fail; group 2 16 pass/1 FAIL; group 3 22/0; group 4 23/0; typecheck clean.

## Criteria
| id | result | evidence |
|---|---|---|
| M63zzze-AC1 | PASS | workerTurn.ts case "read"; workerActions.ts readRange; workerActions.test.ts new cases (group 1 green) |
| M63zzze-AC2 | PASS | jobsWorkerActions.test.ts entry removed, new FR175 test (green) |
| M63zzze-AC3 | PASS | jobs.ts split branch; jobsSplitFreshLadder.test.ts (green) |
| M63zzze-AC4 | FAIL | diff of existing expects is within scope, but the focused group 2 does not pass (finding 1) |

## Finding 1
Severity: BLOCKER

Problem: server/src/http/jobsSplitReset.test.ts, last test "M63zzp-AC1: a skipped split ..." fails on HEAD (named in milestone group 2). It passes on the Baseline (3c0079d6, checked in a clean worktree: 4 pass, 0 fail, 17s). On HEAD it fails every time: either timing out at 240000 ms (three runs, including alone through the group) or, with shortened waits, with events ending "step_definitions_rejected x4, checks_sent_back_untestable, proposal_rejected x3, stuck" and no task_split_skipped. Cause is not pinned, but the failure appears only with this diff; the likely route is the FR175 (2) fresh-ladder change (later sub-tasks in the earlier split tests in the same file now retry instead of asking, so the shared fake-model `replies` queue / leftover job work bleeds into the next test). Not proven.

Evidence: .harness/evidence/M63zzze-review.log (group 2); `bun test src/http/jobsSplitReset.test.ts` at HEAD vs Baseline.

Why it matters: a regression in an existing test caused by this milestone; AC4 requires the focused groups to pass, and AC4 forbids changing existing expects beyond the two named, so it cannot be waved through.

Suggested correction: find why earlier tests in jobsSplitReset.test.ts leave work running or consume replies under the fresh ladder (e.g. add the extra fake replies/await for sub-task 2 to settle, or make the test stop the earlier jobs). A change to made-up model answers only (fake reply queue) falls under the owner's class-level OK; any expect change is a FR137 stop for the owner.
