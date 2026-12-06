TASK

Tier: Cheap (haiku) — routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "rename test titles and a header comment only; no assertion change"

Goal:
Fix test labels that name the wrong criteria (review cycle 1 Finding 2, OPTIONAL, .harness/reviews/M63zzzo-cycle1.md).

Relevant Requirements:
M63zzzo-AC3 = AC184 (c) (allowed install + red finish); M63zzzo-AC2 = AC184 (b) (task files dropped / checker fault).

Acceptance Criteria:
- server/src/http/jobsRedInstall.test.ts: in the header comment, "AC184 (b)" becomes "AC184 (c)"; in both `it(...)` titles, "M63zzzo-AC1" becomes "M63zzzo-AC3". Nothing else in the file changes.
- server/src/jobs/redTestShape.test.ts: the describe title "outOfTaskDecision (FR185 (3), AC184 (c))" becomes "outOfTaskDecision (FR185 (3), AC184 (b))". Nothing else changes.
- `git diff` of both files shows only those title/comment strings changed; no expect line touched.

Relevant Files / Files Allowed To Change:
- server/src/http/jobsRedInstall.test.ts
- server/src/jobs/redTestShape.test.ts

Constraints:
- Titles and comment only. Do not weaken tests. Foreground bun only, one process at a time. Never touch 127.0.0.1:7789. No git stash / reset --hard / checkout -- / restore / clean. Do not commit. Leave other files alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedInstall.test.ts src/jobs/redTestShape.test.ts && bun test src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
