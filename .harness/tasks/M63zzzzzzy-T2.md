TASK  M63zzzzzzy-T2  (tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION — small rule change plus an HTTP-level job test using the existing jobsImpossibleCheck harness pattern)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzy-rules.txt first; every line applies.

Goal:
impossibleCheckOf (server/src/jobs/lockedFailure.ts) also treats a scenarios failure whose message says `the page has no element matching "X"` as an impossible check when X is not a real CSS selector by the shared rule from T1, so such a locked check stops the job after its first attempt through FR259 (3)'s existing route.

Relevant Requirements:
FR261 (2) and (3) in .harness/requirements.md (grep -n 'FR261'); FR259 (3); AC260. Background: .harness/evidence/e2e/2026-11-20T22-50-04-409Z-1ba3r7/diagnosis.md ("Proposed fix" point 2).

Decision from T1 (committed 0acf71d2): the shared rule is `nonCssSelectorReason(value: string): string | undefined` and `isCssSelector(value: string): boolean` in server/src/jobs/cssSelector.ts (imports only happy-dom; no cycle). Use it; do not duplicate the rule.

Acceptance Criteria:
- M63zzzzzzy-AC2: impossibleCheckOf(output) keeps its current behaviour for IMPOSSIBLE_CHECK_FRAGMENTS, and ALSO returns the parsed failure (lockedFailureOf's {step, message}) when failure.message contains `the page has no element matching "X"` (the same message from any menu step naming a selector — the menu steps live in server/check-menu/typescript/ken-menu.steps.ts; grep there for the exact wording(s)) and X fails isCssSelector. Note the real output nests it: the failing step is a Then step and its message reads `... the page could not be read or rendered (I click "button:contains('Delete')": the page has no element matching "button:contains('Delete')")`. Extract X correctly when X contains single quotes and parentheses (X ends at the closing double quote). A valid X such as "#x" still returns null (the existing test jobsImpossibleCheck.test.ts:145 must keep passing unchanged). Do not change IMPOSSIBLE_CHECK_FRAGMENTS' existing entries or jobs.ts; the existing route at server/src/jobs/jobs.ts ~3390 already calls impossibleCheckOf.
- M63zzzzzzy-AC3 (the impossible-check half): a NEW test file server/src/http/jobsImpossibleSelector.test.ts that:
  1. asserts impossibleCheckOf is non-null for this run's REAL failure output, taken from the run folder's job log .harness/evidence/e2e/2026-11-20T22-50-04-409Z-1ba3r7/jobs/95e1145b-47c2-4710-83e6-ca1cb43e9679.json (find the scenarios-check output field holding `the page has no element matching "button:contains('Delete')"`; read it from that file at test time via a path relative to import.meta.dir, OR copy the needed output string verbatim into the test as a constant with a comment naming its source — prefer reading the file if it is tracked by git (check `git ls-files`); if it is untracked, use the verbatim constant), and that the returned step/message name the selector;
  2. asserts null for the same output shape with "#x" (and e.g. "li:nth-child(2) button");
  3. (job route) following the harness in server/src/http/jobsImpossibleCheck.test.ts (runOne / serverWith / newJob / waitUntil, the M63zzzzzzw-T3 describe block), a job whose locked check's scenarios output reports `the page has no element matching "button:contains('Delete')"` ends `stuck` after ONE worker attempt with a task_locked_check_impossible event and no retry, split or task question — mirror the existing M63zzzzzzw-T3 test for an IMPOSSIBLE_CHECK_FRAGMENTS message as closely as possible (read how that test makes the scenarios check fail with a given message, and reuse the same approach). If reproducing the route in a new file needs helpers that only exist inside the existing test file, copy them into the new file (do not edit or export from the existing test file).

Relevant Files:
- server/src/jobs/lockedFailure.ts
- server/src/jobs/cssSelector.ts (read only)
- server/src/http/jobsImpossibleCheck.test.ts (read only; pattern; do NOT edit)
- server/check-menu/typescript/ken-menu.steps.ts (read only; message wording)
- server/src/jobs/jobs.ts ~3380-3400 (read only)

Files Allowed To Change:
- server/src/jobs/lockedFailure.ts
- server/src/http/jobsImpossibleSelector.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Another worker is concurrently adding server/src/jobs/checkMenuCssSelectorSyntax.test.ts — ignore that file; do not touch it.

Tests:
cd server && bun test src/http/jobsImpossibleSelector.test.ts src/http/jobsImpossibleCheck.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts)
- Test result
- Unresolved issues
