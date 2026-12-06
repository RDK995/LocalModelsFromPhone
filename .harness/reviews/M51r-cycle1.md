# M51r review, cycle 1: CHANGES REQUIRED

| Criterion | Result | Evidence |
|---|---|---|
| M51r-AC1 thinking off on every job call | PASS | jobs.ts: every OllamaChatRequest sets think:false (plan 1274, split 1452, task question 1511, worker 1633, step-def review 2188, scenario review 2230, proposal 2272, questions 2355); jobsThinkingOff.test.ts asserts all recorded requests think===false across all call kinds |
| M51r-AC2 rung 2 fresh from last commit | PASS | jobs.ts ladder n===2 calls resetJobWorktree + task_retry_fresh; jobsThinkingOff.test.ts checks message roles, absence of earlier messages and edits |
| M51r-AC3 coder model loads via FR3, stays loaded | PASS (not re-run in isolation; passed in full-suite log) | jobsCoderModel.test.ts |
| M51r-AC4 `bun test && bun run typecheck` exits 0 | FAIL | see finding 1 |

## Finding 1
Severity:
BLOCKER

Problem:
server/src/http/jobsCutOff.test.ts "M51h-AC1: thinking-on worker turns are sent num_predict 8192, thinking-off ones 4096" fails (line 138: `expect(on.length).toBeGreaterThan(0)` received 0). The milestone removed thinking-on worker turns and JOB_THINK_NUM_PREDICT, so this M51h test is stale; the task verifiers ran only focused files and never ran it.

Evidence:
server/src/http/jobsCutOff.test.ts:134-142; full-suite log .harness/evidence/M51r-review.log (the "(fail)" line).

Why it matters:
AC4 requires the full suite to exit 0. It does not.

Suggested correction:
Rewrite that test for the new behaviour: all worker requests are think:false with num_predict 4096 (drop the `on` assertions and rename the test). Then rerun the whole suite and check for any other stale thinking-on assertions (grep tests for `think).toBe(true)` and `8192`). Update the M51h comment/text in jobModel.ts and anything else that still refers to thinking-on turns.
