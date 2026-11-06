TASK M63zl-T3, attempt 4 (Escalated: tier Top, model opus). Original packet: .harness/tasks/M63zl-T3.md (read it and its Addendum; all its constraints still apply).

Previous Attempt (cumulative):
- Attempt 3 (Mid/sonnet), cut off at turn limit; continuation 1 finished. Files now in the working tree (uncommitted): server/scripts/e2e-dry-run.ts, e2e-round-log.ts, e2e-stub-model.ts, e2e-dry-run.test.ts, e2e-round-log.test.ts; .harness/e2e/routine.md edited (Dry run section, round-log format). Tests command passes (6 pass, tsc 0).
- Verifier FAIL (.harness/evidence/M63zl-T3-verifier.log):
  1. Label mismatch: routine.md round-log format (lines ~230-231) says "- Question 2 to owner (word for word): ..." and "- Owner's answer 2 (word for word): ...", but the helper writes "- Question 2 (word for word): " and "- Answer 2 (word for word): " (e2e-round-log.ts ~48-49, 79-80); the new tests (e2e-round-log.test.ts ~39-40, ~76; e2e-dry-run.test.ts ~59) encode the helper's spelling, so nothing catches it.
  2. The packet's "exits 1 with a plain message otherwise" path has no test.

What to do (keep it narrow; do not rewrite what works):
- Make the helper's labels match the routine's round-log format EXACTLY, for every field the format lists (check every label, not only these two), and change the routine nowhere except, if needed, its round-log format section. Make the new tests assert labels taken from the routine's format text (e.g. read routine.md's format block, or a literal copied from it) so a future mismatch fails.
- Add a test for the dry run's exit-1 path: e.g. extract and export the pass-then-fail decision as a pure function and unit-test it (returns failure message for pass/pass, fail/fail, fail/pass, missing run), and keep the script using it. Only the five new files may change, plus the routine's round-log format section.
- Red first: make the new/changed assertions fail against the current code, save to .harness/evidence/M63zl-T3-attempt4-red.log, then fix.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-round-log.test.ts scripts/e2e-dry-run.test.ts && bun run typecheck

Return: as the original packet's Return section; also list each label the helper writes against the routine's label.
