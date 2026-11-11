TASK M63zzzze-T4

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run fixed check commands and diff greps, record counts; no code change".

Goal:
Produce the M63zzzze-AC5 (and AC4) evidence: run the checks below exactly, in the foreground, and write every command, its exit status and its pass/fail counts to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzze-T4-ac5.log. Change no code and no test.

Relevant Requirements:
- Criterion M63zzzze-AC5 and M63zzzze-AC4 in .harness/milestones.md (M63zzzze section); FR201 (4)-(5) in .harness/requirements.md ~3755-3798.
- Baseline commit: 2c55d813b01f30f54bd888ec3b399e6a41be5467.

Checks (run from /Users/ryankenny/Projects/CodingHarnessv2 unless stated; record each):
1. Existing test files unchanged in expectations: `git diff --diff-filter=MD 2c55d813 HEAD --name-only -- '*.test.ts' '*.test.tsx'` (list them; expected none), and `git diff 2c55d813 HEAD -- '*.test.ts' '*.test.tsx' | grep -E '^-[^-].*expect\('` (expected no output). Also `git diff 2c55d813 HEAD --name-status -- server/src/http/jobsRedScenariosClash.test.ts` (expected empty = unmodified; AC4).
2. Made-up model answers: `git diff 2c55d813 HEAD --name-status -- server/fixtures` - list every file; for each Modified (M) fixture show `git diff 2c55d813 HEAD --stat -- <file>`. Added (A) files are new fixtures; list them.
3. Prompts and schemas unchanged: `git diff 2c55d813 HEAD --name-only` - list all changed files, then flag any whose path contains "prompt" or "schema" (case-insensitive) (expected none).
4. From server/: `bun test src/jobs/planReplay.test.ts` and `bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` - record counts and any line saying an accepted id was lost or a red-replay result was wrong outside known-wrong.json (copy such lines verbatim; copy the replay summary lines verbatim).
5. From server/: group 1 `bun test src/jobs/redContent.test.ts src/jobs/redEndings.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redIsolation.test.ts src/jobs/redIsolationFixture.test.ts`.
6. From server/: `bun test src/http/jobsRedGreen.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedEndings.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsRedIsolationClash.test.ts src/http/jobsRedSendBack.test.ts`.
7. From server/: list `grep -l "protected_tests\|loop_guard\|task_split\|task_question" src/http/*.test.ts` (about 54 files), drop those already run in step 6, and run the rest in groups of at most 8 files per `bun test` command, in the listed order, each in the foreground (use a Bash timeout of 600000 ms per group). Record each group's file list and counts.
8. From server/: `bun run typecheck`.

If any test fails: re-run only that one file once alone and record both results; do not try to fix anything. Report the failure.

Files Allowed To Change:
- .harness/evidence/M63zzzze-T4-ac5.log (new) - nothing else.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Constraints:
- No code or test edits. No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Leave others' uncommitted/untracked files alone.
- Never push; never contact 127.0.0.1:7789; never use launchctl; never copy tokens anywhere.
- Foreground only, at most ~8 files per bun test run; never the full suite; never background; no sleep/poll loops.

Return:
- Summary (one line per check 1-8 with its result)
- Files changed
- Tests run (each command)
- Test result (pass/fail counts per run; total)
- Validation Artifact (the log path)
- Result: PASS only if checks 1-3 show no changed/removed expect line, no prompt/schema change, and every run in 4-8 exited 0; else FAIL with details.
- Unresolved issues
