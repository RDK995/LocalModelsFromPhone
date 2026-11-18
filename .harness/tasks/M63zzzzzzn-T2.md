TASK (M63zzzzzzn T2, Cheap / haiku, reason_code BOUNDED_LOW_RISK: read-only checks and focused test runs with stated commands; no code change)

Goal:
Produce the AC3 evidence for milestone M63zzzzzzn in one log file, .harness/evidence/M63zzzzzzn-T2-ac3.log. Change no source or test file.

Acceptance Criteria (M63zzzzzzn-AC3, verbatim):
"Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, menu phrase, check name or cap changed, runGuard unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC250)."

Baseline: 8d3287698d4ad586b91f5e0c2ec80f287a6728b2. Compare against HEAD (committed work only: `git diff 8d328769 HEAD`).

Steps (record each command and its output/exit status in the log):
1. Existing test files' expect lines: `git diff --diff-filter=M 8d328769 HEAD -- '*.test.ts' '*.test.tsx' | grep -nE '^[-+].*expect'` — expected: only '+' lines (added tests), no '-' lines. Report any '-' line. Also `git diff --name-status 8d328769 HEAD -- '*.test.ts' '*.test.tsx'`.
2. `git diff --name-only 8d328769 HEAD -- server` — list every file (expected: server/src/jobs/jobs.ts, server/src/jobs/redRules.ts, server/src/jobs/redRules.test.ts, server/src/http/jobsRedAlreadyDoneSharedLock.test.ts). Then `git diff --stat 8d328769 HEAD -- server/src/jobs/taskGuards.ts .harness/e2e/known-good server/src/prompts '*prompt*' '*Prompt*' '*schema*' '*Schema*'` (expected empty). Then `git diff 8d328769 HEAD -- server/src/jobs/jobs.ts server/src/jobs/redRules.ts | grep -nE '^[-+].*(CAP|Cap|cap|MAX_|check: "|menu)'` and report any hit lines verbatim.
3. Fixtures of this run (2026-11-18T02-00-42-465Z-0kjla4): `git ls-files server/fixtures | grep 0kjla4` and `git status --porcelain server/fixtures | grep 0kjla4` — report the tracked list and whether any is untracked or modified.
4. `cd server && bun run typecheck` (exit status).
5. Focused groups, each run once in the FOREGROUND, recording pass/fail counts and exit status:
   a. cd server && bun test src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsRedPartlyDone.test.ts src/http/jobsJobWideFiles.test.ts
   b. cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsFailFirst.test.ts src/http/jobsSplitReset.test.ts src/jobs/taskGuards.test.ts
   c. cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
   d. cd server && bun test src/http/jobsRedAlreadyDoneSharedLock.test.ts src/jobs/redRules.test.ts
   e. cd server && bun test src/jobs/planReplay.test.ts
   f. cd server && bun test src/jobs/redReplay.test.ts
   If a listed file does not exist, report it and run the rest. If a test fails, report the test name and first error lines; do not fix anything.

Files Allowed To Change:
- .harness/evidence/M63zzzzzzn-T2-ac3.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzn-rules.txt and follow every line. This task changes no source/test file at all (read-only evidence task; no Red/Green).

Tests:
cd server && bun test src/http/jobsRedAlreadyDoneSharedLock.test.ts src/jobs/redRules.test.ts

Return:
- Summary (per step: result)
- Files changed
- Tests run (each group: command, pass/fail counts, exit status)
- Unresolved issues
