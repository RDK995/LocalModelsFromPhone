## Where it went wrong

The feature plan split the work into two jobs:

1. "Implement word count function" — write `src/word-count.ts`.
2. "Add tests for word count" — write `src/word-count.test.ts` for the same function.

Job 1 was built test-first (`task_rule: red_green`), so it already wrote `src/word-count.test.ts` (it is in job 1's `protected_tests`) along with the function. It was approved. The feature check run straight after job 1 (`feature.json` `check_runs[0]`, commit 595875c) says "4 of 4 feature checks pass", and that includes both of job 2's own planned checks ("verify word count test file exists" and "verify word count tests pass").

Job 2 then began from that commit, which already held everything it was meant to add. Every scenario it proposed passed the red gate before any work was done. That happened with all three proposals: proposal 1 ("test file exists", "tests pass", "count single word"), proposal 2 ("count words in empty string"), and proposal 3 ("count words with multiple whitespace"). The checks were sent back twice for mislabelled scenarios (the limit, `jobs/jobs.ts:2572`). The job became stuck at `red_gate` and the feature paused at job 2 of 2.

## Why

The fault is in the feature plan, not in the job's checks. Job 2 has no behaviour of its own to add. Every job already writes its own tests under the red/green rule, so a job that is "only tests for an earlier job's code" can never get a scenario that fails before the work. The red gate behaved correctly each time. Whatever the model picked, a "new" scenario was bound to pass already.

The planner model chose this split (it suggested "tests" as a separate job). Even so, the code is what lets the failure happen. Nothing in the plan checks turns down a job that only adds tests for an earlier job. And nothing at run time sees that the server's own check run had already found all of the next job's planned checks passing before that job started. The scenario reviewer also kept failing the "file exists" / "command succeeds" scenarios as tests of tooling, which is another sign the job had no behaviour left.

The owner's real server stayed idle during the run. This was not a stall.

## Proposed fix

Code fixes, in two layers:

1. **Feature plan check (main fix, `server/src/jobs/featurePlan.ts`, next to `harnessFolderRefusal`).** Add a refusal for a job whose title and request only ask to add or write tests (for example "add tests", "create a test file", "write tests", with no other thing to build) when an earlier job builds the code under test. The plain reason sent back: "job N only adds tests for job M's work; every job writes its own tests first, so fold these test cases into job M's request". The planner then retries, as it does for the existing harness-folder refusal. A test-only plan in which no earlier job builds anything can still pass.

2. **Run-time safety net (`server/src/jobs/featureJobs.ts` `moveOnFromApprovedJob` / red-gate stuck path in `server/src/jobs/jobs.ts`).** Take the case where the red gate finds that every scenario passes before the work, and the latest feature check run (`check_runs`) shows that all of this job's planned feature checks already pass. Don't send the checks back and end stuck. End the job as "already done by earlier work" and move the feature on to the next job, or to done. Today the check run after each job only records its result and is never consulted. This makes the server act on a fact it already holds, and it catches the same class of failure even when the plan wording slips past fix 1.

No prompt change is needed.
