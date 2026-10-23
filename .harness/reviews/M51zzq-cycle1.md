# M51zzq review, cycle 1 (full milestone scope)

Diff: `git diff 529160287d8c3fd6f469744d4c6508f21ea7c9cb HEAD` (HEAD 6e85295), branch m51zzq-locked-check-send-back.

Validation, run by the reviewer in the foreground (full log: `.harness/evidence/M51zzq-review.log`):
- `cd server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts src/http/jobsLadder.test.ts src/http/jobsMislabelSendBack.test.ts && bun run typecheck`: 33 pass, 0 fail (238.75s); tsc exit 0.
- `cd mobile && bun test src/ui/jobsScreen.test.ts src/app-routing/jobsScreens.structure.test.ts`: 77 pass, 0 fail.
- The full server suite was not run. The caller said not to: it takes about 16 minutes, longer than the shell limit, and it is M51zzr's end-of-batch job. So this review cannot catch regressions outside the focused files.

Architecture: all production changes are in `server/src/jobs/` (C16, D-M36-1) and in the phone's job screen, as an additive field on the existing job view. No drift.

The jobsLadder.test.ts edit (attempt 2 now fails a typecheck) matches the owner decision recorded in milestones.md ("Tweak its 2nd failure (Recommended)"). No assertion was changed.

## Acceptance criteria

Acceptance Criterion:
M51zzq-AC1: the send-back fires when the fresh retry and the latest earlier attempt that reached any check both fail the scenario check on the same scenario (attempts that reached no check are skipped, e.g. out of turns), before any split, and not when the retry failed a typecheck. The writer's request names the scenario and carries the trimmed output, the worker's last finish reason and the files being replaced.

Implementation Evidence:
server/src/jobs/jobs.ts: `sameLockedScenario` and `failedScenarioNames`; `Ladder.checked`, set only when `result.check !== null`; `climbLadder`, which checks the rung at `n === 3` before the split; `rewriteSection`; `lastFinish`/`workerReason` in the attempt's `failed()`.

Test Evidence:
jobsLockedCheckSendBack.test.ts: the main "AC1..AC3" test (request contents, no split or question, send-back after task_retry_fresh); "fires when attempt 2 ran out of turns before any check"; "does not fire when the retry failed a typecheck".

Result:
PASS

Acceptance Criterion:
M51zzq-AC2: the rewrite passes the full FR67 chain again with a fresh 4 attempts. The `.feature` files are unchanged, a rewrite that changes them is refused, the owner approves nothing again, and the new step files replace the old hashes.

Implementation Evidence:
jobs.ts `writeAndProveChecks(id, rewrite)`: `featureWritesIn` refuses replies that write a .feature file; the `featureHashes` check; the attempt counter is local, so the rewrite gets a fresh 4 attempts; the red gate runs after `resetJobBranchTo(worktree, base)`; `hashChecks` re-freezes the checks. Mislabel send-back is turned off during a rewrite.

Test Evidence:
Main test: the feature write is refused and uses an attempt; red_gate shows "attempt 1: passed" then "attempt 4: passed"; step_file_checks runs twice; the feature is byte-identical and its hash is equal; the step-file hash is the new file's; there is one proposal and one approval; `frozen_checks.commit~1 == base_commit`. Also the "step-definition review runs during the rewrite" test and the "TypeScript extra-parameter refusal applies during the rewrite" test.

Result:
PASS

Acceptance Criterion:
M51zzq-AC3: the branch returns to the starting commit (discarded task commits kept in the record); planning and the ladders start afresh while the job time budget keeps running; the phone shows the note and the job does not wait.

Implementation Evidence:
jobs.ts `sendBackLockedChecks` (`commitsSince`, `resetJobBranchTo`, `discarded_commits` recorded); `runJob(id, undefined, carry)` with `start`/`paused` carried over; worktree.ts helpers; jobStore.ts `LockedCheckSendBack`; mobile `lockedCheckSentBackNote` and `job-locked-check-note` in job/[id].tsx.

Test Evidence:
Main test (branch subjects after the start-over, discarded commit not on any branch, plan called twice, a single retry and fresh-retry pair after the restart, waiting_for null); "the job time budget is not reset by the start-over"; mobile jobsScreen.test.ts (4 lockedCheckSentBackNote tests) and jobsScreens.structure.test.ts.

Result:
PASS

Acceptance Criterion:
M51zzq-AC4: this send-back and the mislabel send-back share the cap of 2; once it is spent, the task goes to the split, the owner question and the cap. The send-back does not fire on lint, typecheck or unit-test failures, or when the attempts fail on different scenarios.

Implementation Evidence:
jobs.ts `sendBacksUsed`, used by both `climbLadder` and `sendBackMislabelled`; `sameLockedScenario` requires `check === "scenarios"` on both attempts and a shared scenario.

Test Evidence:
jobsLockedCheckSendBack.test.ts: "after 2 send-backs the cap is spent"; "the cap of 2 is shared"; lint@2, lint@3, unit@2, unit@3 and typecheck@3; typecheck@2; different scenarios; different scenarios with a skipped no-check attempt. jobsLadder.test.ts (M45) still passes.

Result:
PASS

Acceptance Criterion:
M51zzq-AC5: offline replays of try 7's job 02 and job 05 show the send-back firing at task 1's fresh-retry failure instead of the split.

Implementation Evidence:
As AC1.

Test Evidence:
jobsLockedCheckReplay02.test.ts and jobsLockedCheckReplay05.test.ts replay the recorded replies up to the split call, through the real red gate and real checks. In both, step_definitions_sent_back fires, there is no split and no split model call, and the rewrite request names the scenario and quotes the replaced step file (`let title` / `greet_func`). Both pass.

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
If a job restarts during a step-definition rewrite (after an interruption or server restart, or after the owner stops and later resumes it), the rewrite runs through `resumeRewrite`. That function rebuilds the "files being replaced" from `${last.discarded_commits[0].sha}^`. When the send-back came from task 1 (the job 02 and job 05 case) there are no discarded task commits, because `sendBackLockedChecks` filters out the frozen-checks commit (`.filter((c) => c.sha !== frozen.commit)`). So `from` is undefined and every replaced file is sent to the writer as "(its earlier content is not available after the restart)". The frozen-checks commit sha is not kept anywhere once `job.frozen_checks` is set to null, so the content cannot be recovered. This resume path (`startJob`'s `rewriting` branch plus `resumeRewrite`) has no test. The replay tests stop the job in exactly this state but never resume it.

Evidence:
server/src/jobs/jobs.ts:1234 (`const rewriting = ...`), 2074 (discarded commits exclude the frozen commit), 2113-2135 (`resumeRewrite`, 2119 `const from = last.discarded_commits[0]?.sha`, 2122 the placeholder). Resume is reached from jobs.ts:920 (`this.startJob(job, true)`).

Why it matters:
FR67 (amended) says the writer is given "the step-definition files being replaced". After a restart during a task-1 rewrite, the writer gets a placeholder instead of the broken file it is meant to fix. That is the same situation that caused try 7's 02/05 failures, so the rewrite is likely to make the same mistake again. The path changes job lifecycle (the milestone itself flags CONCURRENCY_LIFECYCLE) and is not exercised by any test.

Suggested correction:
Record the frozen-checks commit sha in the send-back record (for example `frozen_commit` on `LockedCheckSendBack`, or store the replaced files' content directly). In `resumeRewrite`, read the replaced files from that commit. Add one API-level test: trigger a task-1 send-back, stop the job during the rewrite, resume it, and assert that the resumed rewrite request contains the replaced step file's original content, then that the work starts over.

Severity:
OPTIONAL

Problem:
The send-back reason always reads "failed the same way on the retry and the fresh retry of task N". Under the amended rule, the earlier attempt can be attempt 1, with attempt 2 skipped (out of turns). That is the exact case in the job 02/05 replays, where the retry never reached a check. "The same way" is also not checked; only the same scenario is. The phone line is `${scenario}: ${reason}`, and the reason already names the scenario, so the name appears twice.

Evidence:
server/src/jobs/jobs.ts:2066; mobile/src/ui/jobsScreen.ts `lockedCheckSentBackNote`.

Why it matters:
The phone note shown to the owner describes the wrong attempts in the case this amendment was made for.

Suggested correction:
Reword it to something like `Scenario "X" kept failing on task N (attempts a and 3), so its step definitions were sent back to be rewritten.`, using the attempt numbers actually compared. Show just the reason on the phone, or the scenario followed by a shorter reason.
