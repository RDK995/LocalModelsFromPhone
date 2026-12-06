TASK M51zzo-T1b

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one comment correction.

Goal:
Correct the header comment of server/src/jobs/trimOutput.ts. Task T1 added the bullet "a ruff rule line ... and its ` --> path:line:col` location line are kept (M51zzo); ruff's source snippet and `Found N error(s).` count are not;". The second half is wrong about the count line: `Found 1 error.` still matches the existing FAILURE pattern (`error`, case-insensitive), so it IS kept. Reword so the comment says ruff's source-snippet lines are dropped and its `Found N error(s).` line is kept (it matches the error keyword). Comment only; no code or test change.

Relevant Requirements:
- FR69.

Acceptance Criteria:
- The header comment accurately describes what is kept and dropped for ruff output.
- No code or test line changed (git diff shows comment lines only).

Relevant Files:
- server/src/jobs/trimOutput.ts

Files Allowed To Change:
- server/src/jobs/trimOutput.ts (header comment only)

Constraints:
- Do not commit. Never git stash. Do not run the full suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/trimOutput.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
