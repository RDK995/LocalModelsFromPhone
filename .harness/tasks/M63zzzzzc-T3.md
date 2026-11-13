TASK M63zzzzzc-T3 (fix cycle 1; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: change the key of an existing once-per-task check and add one HTTP test plus one trivial text fix; stated oracle, no lifecycle reordering)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzc-rules.txt first and follow it exactly.
Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzc-cycle1.md — this task corrects the IMPORTANT finding (F1) and the first OPTIONAL finding (F2, doubled full stop). Read both findings there. Another worker is concurrently editing ONLY server/src/jobs/redDispute.ts and server/src/jobs/redDispute.test.ts (finding F3); do not touch those two files and do not run redDispute.test.ts.

Goal:
F1: FR223 promises each task at most one dispute. Today server/src/jobs/jobs.ts `disputeRedTest` calls `disputeOpenedFor(job.events, red.path)` (server/src/jobs/redRules.ts), which matches any earlier `red_test_dispute` event for that test path, whichever task opened it, so a later task that shares the test file (e.g. src/App.test.tsx) never gets its own dispute. Key the limit on the task AND the path, still from the job's persisted events (so a resumed run opens no second one).
Decision (orchestrator, record it in the disputeRedTest docstring): the key is the 1-based task number plus the test path, matched against the dispute-same-failure row's detail, which starts `task ${taskNumber}: green attempts ...against the locked test ${testFile}: ` (sameFailureReason in redRules.ts). Consequence for split sub-tasks (jobs.ts splitTask splices sub-tasks in at the parent's index; FR175 (2) only the first sub-task inherits the parent's ladder): the first sub-task keeps the parent's number and so inherits the parent's dispute; later sub-tasks are their own tasks and can open their own. Do not change the row text or the event detail format.
F2: `disputeFeedback` in redRules.ts produces "...can never pass.. Write a new red test...". Strip one trailing "." from `reason` inside disputeFeedback (so a reason without a full stop is unchanged). Leave the row reason builders alone.

Acceptance:
- disputeOpenedFor takes the task number (1-based) as well as the path and returns true only for a `red_test_dispute` event of that task and that path. Update its one caller in jobs.ts.
- New test() in server/src/http/jobsRedDispute.test.ts, driving a job over the job routes with a stub model as the file's existing tests do: a two-task job where both tasks use the same test file; task 1 gets a dispute no rule decides (undecided) and task 1 then completes or goes on as the file's patterns allow; task 2, against its own locked test in that same file, fails twice the same way and opens its OWN dispute. Assert via GET /v1/jobs/{id} events that there are two `red_test_dispute` events, one starting "task 1:" and one starting "task 2:". If a full two-task stubbed run is impractical, say why in Unresolved issues and instead cover it with the closest HTTP-level test you can, plus a unit test of disputeOpenedFor in server/src/jobs/redRules.test.ts (new test() blocks only) showing: task 1 event for path P -> true for (1, P), false for (2, P), false for (1, Q).
- Existing tests in jobsRedDispute.test.ts may be updated only where they assert the doubled-full-stop feedback text (that file is new in this milestone); say which.
- No test file that existed at 677416ca gets an existing expect line added to, removed or edited.

Files Allowed To Change:
- server/src/jobs/jobs.ts (disputeRedTest and its docstring only)
- server/src/jobs/redRules.ts (disputeOpenedFor and disputeFeedback only)
- server/src/http/jobsRedDispute.test.ts
- server/src/jobs/redRules.test.ts (new test() blocks only)

Constraints: follow existing patterns; no new dependencies; do not weaken tests; never commit.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- bun test src/http/jobsRedDispute.test.ts src/jobs/redRules.test.ts
- bun test src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsSplitReset.test.ts
- bun test src/jobs/gateCorpus.test.ts src/jobs/redReplay.test.ts
- bun run typecheck

Return: Summary; Files changed; Tests run (each command with pass/fail/expect counts verbatim); Test result; Unresolved issues; RESULT: PASS | FAIL | BLOCKED | CONTINUE.
