TASK M63zzzzzy-C2  (cycle 1 correction for F1, under the owner's 2026-11-16 decision "Expect the new refusal (Recommended)"; tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: the new expected values must be read off the real behaviour of the route test and asserted at least as specifically as before; test-only change)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).
EXCEPTION to the rules file, granted by the owner for this task only: you may change the `expect` lines of ONE test, named below.
Every other rule in that file still applies.

Goal
server/src/http/jobsRedPartlyDone.test.ts, test "M63zzzzzq-AC2 (b): ..." (it() at line 154, body to ~170) fails since ded842ef
(M63zzzzzw T2, FR239 (1)). Make its expect lines describe what really happens now: the red test sample TYPE_ERROR_TEST (lines
102-104) has its own TS2322, so the FR239 (1) red typecheck gate turns task 2's red stage down before the unit run, with
`typecheckFailedReason` (server/src/jobs/redRules.ts:431-433):
  "Red stage: the typecheck of src/loud2.test.ts failed (bunx tsc --noEmit). Fix the type errors in the test file src/loud2.test.ts."
The earlier diagnosis (C1, .harness/evidence/M63zzzzzy-C1-worker.log) saw: check_failed "task 2: Red stage: the typecheck of
src/loud2.test.ts failed (bunx tsc --noEmit). Fix the type errors in the test file src/loud2.test.ts." x3, task_retry,
task_retry_fresh, then stuck; no passed-at-once check_failed. Confirm this yourself by running the test (add temporary logging
if needed, then remove it).

Background (read, do not redo)
- Finding: cycle 1 review F1 (IMPORTANT), /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzzy-cycle1.md.
- Owner decision (milestones.md "## M63zzzzzy" ### Follow-ups, first bullet), word for word: "Expect the new refusal
  (Recommended)" - "Keep the same test, but have it expect what really happens now: the mistake is caught at the first check. The
  older rule is still covered by other tests in the same file." One-off OK to change only the expect lines (C1/C1b named lines
  158-159, 161, 163-169); the sample and the scenario stay as they are; no other test changes.
- Previous attempts on F1: C1 (Top, BLOCKED: needs expect-line change), C1b (Top, BLOCKED: sample-only fix impossible). Neither
  changed any file.

What to change, and what not to
- Allowed: the `expect(...)` statements inside that one it() body, and the small local helper lines that only feed those expects
  (e.g. the `const told = ...find(...)` / `const after = ...` lines), so they assert the typecheck turn-down. Use the exported
  `typecheckFailedReason` from ../jobs/redRules (adding it to the existing `import { firstFailingLine } from "../jobs/redRules"`
  line is allowed) or an exact string constant — your choice, but assert the exact text, not a loose substring.
- Do NOT change: TYPE_ERROR_TEST, its doc comment, the set-up turns (`attempt`, `setupTurns`, the `approved(...)` call), the plan,
  the it() title, the timeout, any other test in the file, any other file, any production code.
- The `waitUntil(...)` predicate on line 157 is not an expect line; leave it unless the test cannot settle without changing it (if
  so, change only that predicate's condition and say why).
- Must not weaken: the rewritten test must still fail if the turn-down were the old passed-at-once one or if the job went
  partly-done. Required assertions, at minimum:
  (1) task 2's red stage is turned down by check_failed with exactly `task 2: ${typecheckFailedReason(LOUD2, "bunx tsc --noEmit")}`
      (or the exact equivalent string), and no check_failed contains "passed before any code was written";
  (2) red_partly_done is empty (keep the existing line 160 expect as is);
  (3) after the job settles, task index 1's red stage record detail equals the typecheck reason (if the real detail differs, assert
      the real exact value and say what it is);
  (4) the worker's next attempt is told the typecheck reason (a worker request message contains it), and that message also names
      the test's own type error TS2322 if the real message carries the tsc output; if it does not carry it, assert what it does
      carry after the reason exactly and say so.
  If what really happens differs from the description above in any way (e.g. the job does not get stuck, or the reason differs),
  report it; if the difference suggests a production bug rather than the new FR239 behaviour, CHANGE NOTHING and return BLOCKED.

Red -> Green
Run `bun test src/http/jobsRedPartlyDone.test.ts` first and see exactly 1 fail (this test). Then change the expects and re-run.

Acceptance Criteria
- `bun test src/http/jobsRedPartlyDone.test.ts`: all pass, 0 fail.
- `git diff -- server/` touches only server/src/http/jobsRedPartlyDone.test.ts, only inside that it() body (plus the import line if
  you add typecheckFailedReason).
- Return lists every changed line, old and new, verbatim (the owner asked for each changed expect line, old and new, in Evidence).
- V1, GR, TC pass; the M63zzzzzw red tests below pass.

Files Allowed To Change
- server/src/http/jobsRedPartlyDone.test.ts (the 'M63zzzzzq-AC2 (b)' it() body; the redRules import line)
No other file.

Constraints: no production code change; no new dependencies; no prompt/schema change; never commit (orchestrator commits).

Tests (cd /Users/ryankenny/Projects/CodingHarnessv2/server, each its own foreground call, with a timeout):
- bun test src/http/jobsRedPartlyDone.test.ts
- V1 (rules file)
- bun test src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedEditCheck.test.ts
- GR, TC (rules file)

Return: Summary; Files changed with every changed line old -> new verbatim; Tests run (command, pass/fail counts, exit status);
Test result (PASS/FAIL/BLOCKED); Unresolved issues.
