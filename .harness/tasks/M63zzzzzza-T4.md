TASK M63zzzzzza-T4 — AC4 checks and the focused groups (no code change)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run fixed commands and record their output; no source edits.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly.

Goal:
Produce one evidence file .harness/evidence/M63zzzzzza-T4-checks.log holding, for each step below, the exact command, its exit status and its output (counts lines at least).

Steps:
1. Existing test assertions unchanged: `git diff e168c1f2 HEAD --numstat -- '*.test.ts'` and `git diff e168c1f2 HEAD -- '*.test.ts' | grep -E '^-[^-].*expect'` (expect no removed expect lines; list every test file changed and whether it is new at e168c1f2 via `git cat-file -e e168c1f2:<path>`).
2. No prompt or schema change: `git diff e168c1f2 HEAD --stat -- server/prompts prompts .harness/schemas server/src/**/prompts* kits` and `git diff e168c1f2 HEAD --name-only` (full list of changed files).
3. Typecheck: `cd server && bun run typecheck`.
4. The milestone Validation groups, each its own foreground call from server/:
   a. bun test src/jobs/screenKit.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayer.test.ts src/http/featureScreenKit.test.ts src/jobs/greetingKitsFixture.test.ts
   b. bun test src/http/featureJobs.test.ts src/http/featureJobsFullRun.test.ts src/http/featureJobsApprove.test.ts src/jobs/featureHandoff.test.ts src/http/projectsCreate.test.ts src/http/projectsCreatePython.test.ts
   c. bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts
5. Sweep of existing route tests that turn featureJobs on: `cd server && grep -l 'featureJobs: true' src/http/*.test.ts src/jobs/*.test.ts | sort` — record the list; then run every file in that list not already in step 4, in foreground groups of at most 8 files, each group its own call. Record per-group pass/fail counts.

Relevant Requirements: M63zzzzzza-AC4 (and the test runs backing AC1-AC3).

Acceptance Criteria:
- The log exists with every step's command, exit status and output.
- Return lists per step: exit status and counts; any failing test named with file and test name.

Files Allowed To Change:
- .harness/evidence/M63zzzzzza-T4-checks.log (new)

Constraints:
- Edit no source or test file. If any test fails, do NOT fix anything: report it.
- Never `bun test` without a file list. Never background. No `timeout` command exists on this Mac.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/screenKit.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayer.test.ts src/http/featureScreenKit.test.ts src/jobs/greetingKitsFixture.test.ts

Return:
- Summary
- Files changed
- Tests run (per step/group: command, exit status, pass/fail counts)
- Test result
- Unresolved issues
