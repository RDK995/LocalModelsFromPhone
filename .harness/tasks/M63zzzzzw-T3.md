TASK M63zzzzzw-T3  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new trigger for the existing protected-test send-back in the green ladder; route test)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzw-rules.txt (session rules; follow exactly).
Already done: T1 (454e946b) matcher-message repair; T2 typecheck gate in checkRedStage (rule typecheck-failed).

Goal:
FR239 (3) "Locked test fails the green typecheck: back to red at once". In the green finish (server/src/jobs/jobs.ts green checks
~4100-4180; see the FR200 (2) send-back at ~4110 and the FR205 (3) branch at ~3217), when a finish fails ONLY on the typecheck check
(lint, unit, scenarios did not fail — or follow how the existing code knows which check failed) and every failing typecheck output line
that names a file names only the protected (locked) red test file, use the existing protected-test send-back (FR201 (3) / FR205 (3),
the method documented at ~3269/~3281: test removed, lock dropped, stage red, no ladder attempt used) at once, with a plain reason that
the locked test has type errors of its own (new reason helper in redRules.ts in the style of the others, and, if send-back reasons are
registered as RED_RULES rows, a row for it). No retry, split or task question is used. Only once per task: a second such failure in
the same task keeps today's ladder (track it the way FR205 (3)'s once-per-task is tracked).

Red -> Green -> Refactor: write the route test first, see it fail, then implement.

Relevant Requirements: FR239 (3), (4); AC238. Milestone criterion M63zzzzzw-AC3.

Acceptance Criteria (new test file only):
- server/src/http/jobsRedGreenLockedTypecheck.test.ts, through the route (copy the harness of an existing send-back route test, e.g.
  src/http/jobsRedForcedSendBack.test.ts): a task's red test is accepted and locked; the green finish then fails only the typecheck
  check with output lines naming only the locked test file (stub the project's typecheck command as existing route tests stub checks)
  -> the test goes back to red at once: the protected test is removed/unlocked, the stage is red, the worker is told the plain reason,
  the task's attempt count is unchanged (no ladder attempt used), no task_question is created (assert none in events/job state as
  the forced-send-back test does). A second such green failure in the same task keeps today's ladder (attempt used / retry as today;
  no second send-back). Also: a green typecheck failure whose lines name another file (a task code file) as well keeps today's ladder.
- R1, R2, GR, TC pass, plus the new file and src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedMatcherMessage.test.ts. U1's only
  allowed failures are the 7 pre-existing ones in src/jobs/redTaskFileImport.test.ts. Existing tests' expect lines unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (green checks ~4100-4180, send-back ~3217-3300, task attempt / FR205 (3) state ~620-640)
- server/src/jobs/redRules.ts (reason helpers, RED_RULES)
- server/src/http/jobsRedForcedSendBack.test.ts, server/src/http/jobsRedGreen.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redRules.ts
- server/src/http/jobsRedGreenLockedTypecheck.test.ts (new)

Constraints:
- Follow existing patterns (comment naming FR239 (3)). Do not change unrelated behaviour, the attempt cap, or other send-back triggers.
  No dependencies, no prompt/schema change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGreenLockedTypecheck.test.ts
then R1, R2, GR, TC.

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
