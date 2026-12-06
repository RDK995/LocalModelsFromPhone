TASK M51zzq-T5 — the locked-check rung skips attempts that reached no check; try 7 replays fire

Tier: Mid (sonnet). Routing: ORDINARY_IMPLEMENTATION — a narrow rule change in one production function plus its call site, new tests in the existing fixture style, and restoring two parked replay tests.

Goal:
Change the FR71/FR67 locked-check rung to the amended rule (requirements commit 7edd4c9) and prove it: the rung fires when the fresh retry (attempt 3) fails at the scenario check on an approved scenario and the LATEST EARLIER ATTEMPT THAT REACHED ANY CHECK failed the scenario check on the same scenario. Earlier attempts that reached no check (e.g. the worker ran out of turns, never finished) are skipped over. An earlier attempt that failed a different check (lint, typecheck, unit test) stops it firing (it is the latest attempt that reached a check, and it is not a scenario failure).

Relevant Requirements (read these ranges yourself):
- .harness/requirements.md AC77 lines 1449-1467; FR67 lines 606-674 ("A locked check that keeps failing goes back"); FR71 lines 713-725; Decisions entry "After M51zzq's try 7 replays: skip timed-out goes" lines 2351-2363.
- M51zzq-AC1 (.harness/milestones.md, M51zzq section): "... when a task's FR71 fresh retry fails at the task's scenario check on an approved scenario and the latest earlier attempt that reached any check failed the scenario check on the same scenario (attempts that reached no check, e.g. out of turns, are skipped over), the job sends its step definitions back before any split, including when the retry between them ended without reaching any check, and not when that retry failed a typecheck; ..."
- M51zzq-AC4: "... the send-back does not fire on a lint, typecheck or unit-test failure, or when the two attempts compared fail on different scenarios."
- M51zzq-AC5: "Offline replays of M51zzi try 7's job 02 and job 05 records (`.harness/evidence/M51zzi/try7/records/`) through the server API, with the fake model replying as recorded up to that point, show the send-back firing at task 1's fresh-retry failure instead of the split."

Background (current code):
- server/src/jobs/jobs.ts lines 253-257 `sameLockedScenario(retry, fresh, names)` requires attempt 2's failure (`retry`) to be a scenarios-check failure. Single call site at ~line 1993 in `climbLadder`: `const locked = n === 3 ? sameLockedScenario(prior, result, task.scenarios) : null;` where `prior` is only the previous attempt's failure (`ladder.failure` before overwrite). The ladder object is `{ attempts, split, asked, failure, chosen }` and is copied with `{ ...ladder }` onto split sub-tasks.
- `AttemptFailure.check` is `CheckName | null`; null means the attempt failed without reaching any check (e.g. out of turns / no finish). Confirm this from the code that builds AttemptFailure in workTask before relying on it; if some non-check failures that DID reach a check also use null, report it.
- The rung is still judged only at attempt 3's failure (n === 3), before the split. Do not change that.
- In both try 7 records, attempt 1 failed the scenario check, attempt 2 ran out of turns with no check, attempt 3 failed the scenario check on the same scenario (see .harness/milestones.md M51zzq "Resolved escalation" block for the event timestamps).

What to do:
1. Production: keep the earlier attempts' failures for the task (e.g. a list on the ladder state, or attempt 1's failure alongside `prior`) so that at n === 3 the comparison uses the latest earlier failure with `check !== null`. If that failure is not a scenarios-check failure, or there is none, no fire. Update sameLockedScenario's signature/doc comment accordingly. Keep the change minimal and inside jobs.ts.
2. Tests in server/src/http/jobsLockedCheckSendBack.test.ts (add only; existing tests there must pass unchanged):
   a. fires when attempt 1 fails the scenario check on scenario S, attempt 2 ends without reaching any check (out of turns: with the fixture's per-attempt turn cap, reply with edits/non-finish turns until the cap), attempt 3 fails the scenario check on S -> step_definitions_sent_back, no task_split before it; the writer request names S.
   b. does NOT fire when attempt 1 fails the scenario check on S, attempt 2 fails a typecheck, attempt 3 fails the scenario check on S -> no step_definitions_sent_back; the split (or split skipped) comes next. (The existing "retry failed a typecheck" test may already be this exact shape; if so, say so and add only what is missing — the requirement wording is "not when that retry failed a typecheck".)
   c. If cheap to add: does NOT fire when attempt 1 failed scenario S, attempt 2 reached no check, attempt 3 fails a different scenario T.
3. Replays: copy .harness/evidence/M51zzq/T3-parked-jobsLockedCheckReplay02.test.ts to server/src/http/jobsLockedCheckReplay02.test.ts and T3-parked-jobsLockedCheckReplay05.test.ts to server/src/http/jobsLockedCheckReplay05.test.ts. They were written against the old rule; their doc comments say attempt 2 failed the scenario check — correct comments and any assertion about attempt 2 to match the record (attempt 2 reached no check; attempts 1 and 3 failed the scenario check on the same scenario). Do NOT weaken the AC5 assertions: send-back event + one new locked_check_send_backs entry naming the scenario, no task_split and no split model call before it, the next model request is a step-definition request naming the scenario with a trimmed failure excerpt and the replaced step-definition file(s), job ended cleanly with no background work left.
4. The owner-approved edit in server/src/http/jobsLadder.test.ts (M45 ladder test: attempt 2 fails a typecheck so the rung does not fire, split/question/cap asserted as before) must still pass unchanged. Do not edit jobsLadder.test.ts.

If a test reveals production behaviour that does not meet the requirement and you cannot fix it inside jobs.ts within the rule above, keep the failing test out, give the evidence under Unresolved issues and return FAIL. Do not weaken assertions.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/http/jobsLockedCheckSendBack.test.ts, server/src/http/jobsLadder.test.ts (read)
- .harness/evidence/M51zzq/T3-parked-jobsLockedCheckReplay02.test.ts, T3-parked-jobsLockedCheckReplay05.test.ts
- .harness/evidence/M51zzi/try7/records/02-ts-greet-title.json, 05-py-greet-shout.json (read-only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsLockedCheckSendBack.test.ts (add tests only)
- server/src/http/jobsLockedCheckReplay02.test.ts (new)
- server/src/http/jobsLockedCheckReplay05.test.ts (new)
- .harness/evidence/M51zzq-T5-worker.log

Constraints:
- Follow existing patterns. No dependencies. Do not change any other production or test file. Do not touch anything under .harness/evidence/M51zzi/ or the parked files under .harness/evidence/M51zzq/.
- Never run the full server suite; never run anything in the background (no `&`, no run_in_background). No live Mac job, no server restart. No git stash. Commit nothing.
- Save the final output of the Tests command to .harness/evidence/M51zzq-T5-worker.log.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
