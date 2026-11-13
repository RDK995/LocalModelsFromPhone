TASK M63zzzzzd-T2 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: a small report section built from a stated string format, mirroring an existing section and its test)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzd-rules.txt first and follow it exactly.
Another worker is concurrently editing server/src/jobs/jobs.ts, server/src/jobs/redRules.ts and server/src/http/*Dispute* tests: do not touch them.

Goal:
The e2e run report (server/scripts/e2e-runner.ts, function writeRunFolder ~line 488, report.md) must list every red-test dispute of the run's jobs. Mirror the existing "## Out-of-task warnings" section (built from `red_out_of_task_warning` events at ~495-498 and emitted at ~525 only when non-empty).
- Source: each job record's `events` entries with kind `red_test_dispute_decided`, in job order then event order. A record with no events array has none.
- Their `detail` strings have exactly this shape (produced by the server):
  `task <N>: the dispute of the locked test <PATH> was decided by <DECIDER> (<OUTCOME>: ...)` optionally followed by `: <reason>`
  where <DECIDER> is a rule id (e.g. `dispute-reads-outside`), `review model`, or `none`, and <OUTCOME> is the text inside the parenthesis before its first colon: `wrong`, `right`, `undecided` or `unreadable verdict`. Real examples:
    `task 1: the dispute of the locked test src/loud.test.ts was decided by none (undecided: the test stays locked)`
    `task 2: the dispute of the locked test src/a.test.ts was decided by dispute-reads-outside (wrong: the test is unlocked and a new red test is written for the same scenario): the test reads /tmp/x outside the project`
    `task 1: the dispute of the locked test src/loud.test.ts was decided by review model (right: the test stays locked): the test matches the scenario`
    `task 3: the dispute of the locked test src/b.test.ts was decided by review model (unreadable verdict: the test stays locked)`
- Output: a section `## Red-test disputes`, a blank line, then one line per dispute exactly `- <jobId>: task <N>, test <PATH>, decided by <DECIDER>, outcome <OUTCOME>`, then a blank line; placed after the out-of-task warnings section and before `## Jobs`; omitted entirely when there are no dispute events (so existing reports are unchanged). A detail that does not match the shape is listed as `- <jobId>: <detail>` (never dropped).
- Put the parsing in a small exported pure function in e2e-runner.ts (or its existing helper module if the warnings logic has one), e.g. `disputeLines(jobRecords)`.

Acceptance (new file server/scripts/e2e-runner-disputes.test.ts, modelled on server/scripts/e2e-runner-warnings.test.ts — same way of driving the runner and reading report.md):
- two jobs with dispute events (one rule-decided wrong, one review model right, plus one review model unreadable and one "none" undecided across them): the report lists exactly those lines, in job then event order, under `## Red-test disputes`, before `## Jobs`.
- no dispute events: no `## Red-test disputes` heading.
- a job record with no events array: no heading.
- an odd detail is listed raw.
- existing e2e-runner tests (group R) still pass unchanged.

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-disputes.test.ts (new)

Constraints: follow existing patterns; no new dependencies; do not weaken tests; never commit. Do not touch the untracked server/scripts/e2e-runner-package.test.ts.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call):
- R: bun test scripts/e2e-runner-warnings.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts
- TC: bun run typecheck

Return: Summary; Files changed; Tests run (each command with pass/fail/expect counts verbatim); Test result; Unresolved issues; RESULT: PASS | FAIL | BLOCKED | CONTINUE.
