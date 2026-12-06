TASK M63zzq-T1b (tier Cheap, haiku, BOUNDED_LOW_RISK: two-step fix in one fixed file plus one stated test case)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzq-HARD-RULES.txt first.

Goal:
In the fixed menu step file, the Thens 'the file {string} contains {string}' and 'the file {string} does not contain {string}' call readFileSync after only an existsSync check. When the path is a directory, readFileSync throws EISDIR, which is an error, not an assertion. Make both Thens fail through node:assert (with a message naming the step, its values and that the path is a directory, not a file) when the path exists but is not a regular file (use statSync(...).isFile()). Add a test case proving it.

Relevant Requirements:
FR163 (1): "a Then step fails only through node:assert with a message naming the step, its values and what was found" (/Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 2373-2389).

Acceptance Criteria:
- M63zzq-AC1 (part): each first-menu Then fails by assertion at the Then — here: with the path being a directory (e.g. "src"), both 'the file "src" contains "x"' and 'the file "src" does not contain "x"' fail at the Then with an AssertionError (not EISDIR / not an error status), shown through runRedGate over the kit project exactly as the existing tests in checkMenu.test.ts do.
- The existing tests in server/src/jobs/checkMenu.test.ts keep passing; no existing expect line in that file changed (add a new test or new scenarios; do not edit existing assertions).
- The fixed file still passes the kit lint/typecheck tests already in checkMenu.test.ts.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/check-menu/typescript/ken-menu.steps.ts (143 lines; read in full)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/checkMenu.test.ts (270 lines; read in full; copy its pattern for how assertion failures at a Then are detected)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenu.test.ts (append a new test only; existing tests and their expect lines unchanged)

Constraints:
- Imports in the fixed file stay node: modules and @cucumber/cucumber only. No new dependencies. Do not commit. Do not touch .harness/.
- Red -> Green: add the test first and show it fails (error, not assertion), then fix.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenu.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL)
- Red evidence
- Unresolved issues
