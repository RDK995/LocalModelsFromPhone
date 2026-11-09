TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — small isolated predicate change in two files with stated inputs/outputs and a test oracle.

Goal:
`isTestFile` (server/src/jobs/taskGuards.ts) accepts name.test.<ext> and name.spec.<ext> for every JavaScript/TypeScript extension the server already treats as source (ts, tsx, js, jsx, mjs, cjs), keeping the Python patterns (test_*.py, *_test.py). The JS/TS extension list is defined once and shared with `SOURCE_EXT` in server/src/jobs/taskPlan.ts so the two cannot drift. The validatePlan rejection hint for a non-test test_file also names "name.test.tsx" and still says "is not a test file".

Relevant Requirements:
FR171, AC170 in .harness/requirements.md (FR171 at ~line 2614, AC170 at ~line 3988).

Acceptance Criteria:
- AC1: isTestFile is true for src/components/X.test.tsx, a.spec.tsx, a.test.js, a.test.jsx, a.test.mjs, a.test.cjs and still for a.test.ts, a.spec.ts, test_a.py, a_test.py; false for src/components/X.tsx, a.ts, a.js. The JS/TS extension list is shared with SOURCE_EXT in taskPlan.ts (a test asserting this, e.g. that SOURCE_EXT matches every entry of the exported list, or an equivalent check, is welcome but the code sharing is required).
- AC2: validatePlan with `redGreen: true` accepts a task with test_file src/components/X.test.tsx and unit_test_command "bun test src/components/X.test.tsx" (no reason containing "not a test file"); a task with test_file src/components/X.tsx is still rejected with a reason containing "not a test file" and a hint naming ".test.tsx" (e.g. `Name a test file, such as "name.test.ts", "name.test.tsx" or "test_name.py".`).
- AC3: No existing test's expect/assert line is changed or removed. New tests go in a NEW file.

Relevant Files:
- server/src/jobs/taskGuards.ts (isTestFile ~line 47-50)
- server/src/jobs/taskPlan.ts (SOURCE_EXT ~line 102; "is not a test file" hint ~line 181; it already imports isTestFile from ./taskGuards)
- server/src/jobs/taskGuards.test.ts (~line 112-113, existing isTestFile assertions — read only)
- server/src/jobs/taskPlan.test.ts (~line 371, existing "not a test file" assertion; read it for how validatePlan is called with redGreen, worktreePath, etc. — read only)

Files Allowed To Change:
- server/src/jobs/taskGuards.ts
- server/src/jobs/taskPlan.ts
- server/src/jobs/taskGuardsTestFileExt.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. SOURCE_EXT must keep exactly its current members (py, ts, tsx, js, jsx, mjs, cjs). The rest of validatePlan is unchanged. No prompt text changes.
- Avoid a circular import: taskPlan.ts already imports from taskGuards.ts, so define and export the JS/TS extension list in taskGuards.ts (e.g. `export const JS_TS_EXTS = ["ts", "tsx", "js", "jsx", "mjs", "cjs"] as const;`) and build SOURCE_EXT in taskPlan.ts from it plus "py". taskGuards.ts must not import from taskPlan.ts.
- Do not introduce dependencies.
- Do not weaken tests; do not edit any existing test file.
- Red -> Green -> Refactor: write the new test file first and see it fail, then implement.
- Never git stash / reset / restore / clean / checkout -- ; do not commit (the orchestrator commits). Do not touch any other file, including untracked files already in the tree (e.g. server/scripts/e2e-runner-package.test.ts, .harness/evidence/...).
- Do not run the full test suite. Do not contact 127.0.0.1:7789.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskGuardsTestFileExt.test.ts src/jobs/taskGuards.test.ts src/jobs/taskPlan.test.ts src/jobs/taskFailFirst.test.ts src/jobs/allowList.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts)
- Unresolved issues
