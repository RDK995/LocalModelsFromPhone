TASK M63zzzzzc-T3b (fix cycle 1; continues T3's F1 criterion; tier Top, model opus, Escalated: tier — T3 at Mid (attempt 3) shipped the keying fix (commit after 3286575a) but did not write the same-file HTTP test, saying task 1's lock blocks task 2 on a shared path; the verifier's reading of the code did not support that reason)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzc-rules.txt first and follow it exactly.
Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzc-cycle1.md, IMPORTANT finding F1, last sentence of its Suggested correction: "Add a job-API test: a two-task job sharing one test file, where task 1 has an undecided dispute and task 2 still opens its own."

Goal: TEST ONLY. Add one new test() to server/src/http/jobsRedDispute.test.ts: a two-task job over the job routes with a stub model where BOTH tasks use the SAME test file path; task 1 has a dispute no rule decides (undecided) and then goes on/completes as the file's patterns allow; task 2, against its own locked red test in that same file, fails twice the same way and opens its OWN dispute. Assert from GET /v1/jobs/{id} two `red_test_dispute` events, one detail starting "task 1:" and one starting "task 2:", both naming the same test path. The keying fix is already in (redRules.ts disputeOpenedFor(events, taskNumber, testFile); jobs.ts disputeRedTest passes index + 1). If the test fails, report why with evidence; do not change production code.

Previous Attempt (T3, Mid, attempt 3): wrote "FR223: each task has its own dispute: task 1's does not stop task 2 from opening one" using two files (LOUD, QUIET), and claimed a shared-file run is impossible because task 1's red lock stays on the path. Verifier's code reading (not an experiment): job.protected_tests is only changed by unlockRedTest (jobs.ts ~3181, ~3896, ~3909) and the fix-round reset (~3309); in the red stage the editable set is [testFile] regardless of locks (~3597) and the protected-edit refusal is green-only (~3727); runGuard's protected-test restore runs in guardAndCommit (~4801) and the already-done branch, not on red-held; on red held lockRedTest (redRules.ts ~1002) replaces the existing entry for the path. So the claim is not established; possible remaining blockers not traced: redContentCheck with existingFiles from committedCodeFiles. Find out by running it. Keep the existing two-file test as it is.

Files Allowed To Change:
- server/src/http/jobsRedDispute.test.ts (one new test() block; existing blocks unchanged)

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, foreground):
- bun test src/http/jobsRedDispute.test.ts

Return: Summary; Files changed; Tests run (pass/fail/expect verbatim); Test result; Unresolved issues; RESULT: PASS | FAIL | BLOCKED | CONTINUE. If you show by running it that the shared-file run truly cannot happen in the server, return FAIL with that evidence (the exact refusal/event and where in the code) rather than a different test.
