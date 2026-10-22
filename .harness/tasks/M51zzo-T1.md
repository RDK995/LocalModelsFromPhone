TASK M51zzo-T1

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: small isolated pure function (trimFailureOutput) with stated input and output; two added keep-patterns plus new unit tests.

Goal:
Make trimFailureOutput (server/src/jobs/trimOutput.ts) keep ruff's current-format diagnostic: the rule line (`CODE message`, e.g. `E402 Module level import not at top of file`, `I001 [*] Import block is un-sorted or un-formatted`) and its location line (` --> src/kit/farewell.py:3:1`), alongside the existing kept lines. Other tools' trimming and the MAX_TRIMMED_CHARS cap stay exactly as they are.

Background:
- Today the FAILURE regex keeps a line only if it contains error/assert/expect/received/fail/etc., a TS `file(l,c):` diagnostic, or a line STARTING `path:line:col`. Ruff's current format is:
    E402 Module level import not at top of file
     --> src/kit/farewell.py:3:1
      |
    1 | ...
    Found 1 error.
  so only `Found 1 error.` survives (live evidence: .harness/evidence/M51zzi/try4/diagnosis.md).
- trimFailureOutput is used by both the task check path (taskChecks.ts) and the edit-time lint feedback (workerActions.ts runFileChecks), so this one change serves both.

Relevant Requirements:
- .harness/requirements.md FR69 (failure output trimmed to the failing assertion), FR68.

Acceptance Criteria (this task's share of M51zzo-AC1/AC2):
- trimFailureOutput on the ruff output above (and on a two-diagnostic variant, e.g. I001 [*] ... plus F401 ...) returns text containing each rule code, its message, and each ` --> path:line:col` line (leading whitespace may be kept or not, but `path:line:col` must appear intact).
- Suggested patterns (adjust if a test shows a problem): a rule line `^[A-Z]{1,4}\d{2,4}\s+\S` (ruff codes: E402, I001, F401, UP035, RUF100, PLR0913; also tolerate the `[*]` fixable marker), and a location line `^\s*-->\s*\S+:\d+:\d+`. Keep them narrow: do not keep source-snippet lines (`  |`, `1 | import os`, `help:` lines are optional).
- Every existing test in server/src/jobs/trimOutput.test.ts passes UNCHANGED (do not edit existing tests; add new ones in a new describe block, e.g. "trimFailureOutput keeps ruff rule and location (M51zzo)"). Add at least one new test that a typical non-lint output (e.g. a passing pytest/bun banner line like `tests/test_x.py ....  [100%]`) is still dropped.
- Update the file's header comment to mention the ruff rule/location lines.

Relevant Files:
- server/src/jobs/trimOutput.ts
- server/src/jobs/trimOutput.test.ts

Files Allowed To Change:
- server/src/jobs/trimOutput.ts
- server/src/jobs/trimOutput.test.ts (additions only)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken or edit existing tests.
- Red first: add the new tests, run them and see them fail, then change the code.
- Do not commit. Never git stash. Foreground only; do NOT run the full server suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/trimOutput.test.ts src/jobs/stepFileChecks.test.ts src/jobs/workerActions.test.ts src/jobs/taskChecks.test.ts && bun run typecheck

Return:
- Summary (including the Red you observed)
- Files changed
- Tests run
- Test result (pass/fail counts, exit status)
- Unresolved issues
