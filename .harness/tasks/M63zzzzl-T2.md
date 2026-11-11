TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — repetitive made-up model answer edits in existing tests, assertions unchanged, settled by the named tests.

Goal:
Make the existing tests below pass again after M63zzzzl T1 (commit dde28b9e) by editing ONLY their scripted (made-up) model replies, never an assertion.

Background (the behaviour change, already committed):
FR208 (/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md line 4025). In a red/green job, a red-stage worker `finish` that leaves the task's test file unchanged or missing used to end the attempt at once. Now the FIRST such finish in an attempt is sent back inside the same attempt (one `red_no_test_change` event, an error turn to the worker, the attempt goes on and consumes the next scripted reply); only a SECOND such finish in the same attempt ends the attempt exactly as before (same reason, check_failed, stage entry, ladder step). So an existing test that scripts ONE bare finish to spend/fail a red attempt now needs ONE more made-up finish reply right after it for that attempt (owner's standing class-level OK: made-up model answers only, assertions unchanged). See server/src/http/jobsRedNoTestChange.test.ts for the new behaviour.

Failing tests (from .harness/evidence/M63zzzzl-discovery.log):
- jobsRedGreen.test.ts: "red and green in the task loop (FR118) > M63p-AC2: a red stage that leaves the test file unchanged fails the attempt as no test change"
- jobsSplitReset.test.ts: "... > M63zzp-AC1: the first sub-task starts with no uncommitted changes and its red stage does not name the leftover files" and "... > M63zzp-AC1: the first sub-task is committed, and the original task's deleted red test does not trip the protected-test guard"
- jobsSplitFreshLadder.test.ts: "... > M63zzze-AC3: sub-task 1 carries the parent's failure; sub-task 2 starts clean and one failed attempt is a retry, not a question"
- jobsCheckOnlyTask.test.ts: two tests "... > M63zzzzc-AC3: its checks pass already, so it is done with no worker turn, no red stage and no commit" and "... > M63zzzzc-AC3: a check that fails on the starting commit sends the task through the single flow: a worker turn, no red stage" (these may fail only because an earlier test in the same file now consumes one fewer/more scripted reply from the shared queue)

Acceptance Criteria:
- Every test in the files below passes.
- The only edits are to scripted model replies (the `replies` queue / reply arrays / functions returning made-up model content) — typically inserting one extra `finish` reply after a red-stage bare finish that is meant to spend an attempt. No `expect(...)` line, test name, timeout, server option or non-reply helper is changed or removed. `git diff -U0 -- <file> | grep '^[-+].*expect'` must print nothing.
- If a test cannot be made to pass without changing an assertion, or its failure is NOT explained by a bare red-stage finish needing one more finish (that would point to a defect in T1), stop and report it under Unresolved Issues with the test name and the observed output, and return FAIL or BLOCKED for that file rather than editing assertions.
- Return a list of every edit: file:line, and the reply inserted/changed (one line each).

Relevant Files:
- server/src/http/jobsRedGreen.test.ts
- server/src/http/jobsSplitReset.test.ts
- server/src/http/jobsSplitFreshLadder.test.ts
- server/src/http/jobsCheckOnlyTask.test.ts
- server/src/http/jobsRedNoTestChange.test.ts (read only, reference)
- server/src/jobs/jobs.ts (read only; red finish branch near "red_no_test_change")

Files Allowed To Change:
- server/src/http/jobsRedGreen.test.ts
- server/src/http/jobsSplitReset.test.ts
- server/src/http/jobsSplitFreshLadder.test.ts
- server/src/http/jobsCheckOnlyTask.test.ts

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Do not change any production code.
- Do not introduce dependencies.
- Do not weaken tests.
- Run tests only in the foreground with the command below; never background; no polling loops; no full suite.
- Never git stash/reset/restore/clean/checkout -- <path>. Do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGreen.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsCheckOnlyTask.test.ts

Return:
- Summary
- Files changed
- Edit list (file:line, reply inserted)
- Tests run
- Test result
- Unresolved issues
