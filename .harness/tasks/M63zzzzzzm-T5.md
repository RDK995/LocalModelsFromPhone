TASK (M63zzzzzzm T5, Cheap / haiku, reason_code BOUNDED_LOW_RISK: read-only checks and focused test runs with stated commands; no code change)

Goal:
Produce the AC5 evidence for milestone M63zzzzzzm in one log file, .harness/evidence/M63zzzzzzm-T5-ac5.log. Change no source or test file.

Acceptance Criteria (M63zzzzzzm-AC5, verbatim):
"Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase or SCREEN_KIT_CONTEXT_LINE changed and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC249)."

Baseline: e4305cc47ce21f6bcc557885ebc7d3e8ea47ddf5. Compare against HEAD (committed work only; use `git diff e4305cc4 HEAD`).

Steps (record each command and its output/exit status in the log):
1. Existing test files' expect lines: `git diff --diff-filter=M e4305cc4 HEAD -- '*.test.ts' '*.test.tsx' | grep -nE '^[-+].*expect'` — expected: no lines. Also list `git diff --name-status e4305cc4 HEAD -- '*.test.ts' '*.test.tsx'`.
2. Prompts/schemas/menu/context line: `git diff --name-only e4305cc4 HEAD` — list every file. Then `git diff e4305cc4 HEAD -- server/src/jobs/screenKitLay.ts | grep -n SCREEN_KIT_CONTEXT_LINE` (expected none) and `git diff --stat e4305cc4 HEAD -- server/src/prompts server/src/jobs/prompts* '*prompt*' '*Prompt*' '*schema*' '*Schema*' .harness/e2e/known-good` (expected empty; if a matching path changed, show its diff lines that are not test files and report them).
3. Fixtures of this run (2026-11-18T00-05-00-666Z-hcpi0u): `git ls-files server/fixtures | grep hcpi0u` and `git status --porcelain server/fixtures | grep hcpi0u` — report whether any hcpi0u fixture exists and whether all are tracked (none untracked). If none exist at all, say so (do not create any).
4. `cd server && bun run typecheck` (exit status).
5. Focused groups, each run once in the foreground, recording pass/fail counts and exit status:
   a. cd server && bun test src/jobs/domTestPreload.test.ts src/jobs/jestDomMatchers.test.ts src/jobs/screenKitLay.test.ts src/jobs/screenKitLayTsconfig.test.ts src/jobs/screenKitContext.test.ts src/jobs/screenKitPackages.test.ts
   b. cd server && bun test src/http/jobsDomTestPreload.test.ts src/http/featureScreenKit.test.ts src/http/featureScreenKitTsconfig.test.ts src/http/jobsScreenKitPackages.test.ts src/http/jobsScreenKitFallback.test.ts
   c. cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
   d. cd server && bun test src/jobs/rtlCleanupPreload.test.ts src/jobs/rtlCleanupFixture.test.ts src/jobs/screenKitLayRtlCleanup.test.ts src/jobs/taskChecksWholeSuite.test.ts src/jobs/taskChecks.test.ts
   e. cd server && bun test src/http/jobsRtlCleanupPreload.test.ts src/http/jobsGreenWholeSuite.test.ts src/http/jobsGreenWholeSuiteOwnFile.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsJestDomMatchers.test.ts
   f. cd server && bun test src/jobs/planReplay.test.ts
   g. cd server && bun test src/jobs/redReplay.test.ts
   If a listed file does not exist, report it and run the rest. If a test fails, report the test name and first error lines; do not fix anything.

Files Allowed To Change:
- .harness/evidence/M63zzzzzzm-T5-ac5.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzm-rules.txt and follow every line. This task changes no source/test file at all (no Red/Green needed: it is a read-only evidence task).

Tests:
cd server && bun test src/http/jobsRtlCleanupPreload.test.ts src/http/jobsGreenWholeSuite.test.ts src/http/jobsGreenWholeSuiteOwnFile.test.ts src/jobs/rtlCleanupPreload.test.ts src/jobs/rtlCleanupFixture.test.ts src/jobs/screenKitLayRtlCleanup.test.ts && bun run typecheck

Return:
- Result (PASS/FAIL/BLOCKED), a table of each step 1-5 with its outcome and counts, Files changed, Unresolved issues
