TASK (M63zzzzzzh T3, Cheap / haiku, reason_code BOUNDED_LOW_RISK: read-only acceptance checks and focused test groups, settled by commands)

Goal:
Produce one evidence log proving M63zzzzzzh-AC3. No source or test file is changed by this task.

Relevant Requirements:
.harness/milestones.md section "## M63zzzzzzh", criterion M63zzzzzzh-AC3:
"Git diff of existing test files from Baseline changes no expect line; no prompt or reply schema changed and no menu phrase changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC244)."

Baseline: e1bc41b809052e76240725b7ffec9806551906e6 (planning commit). Compare Baseline..HEAD only (committed work), from /Users/ryankenny/Projects/CodingHarnessv2.

Checks to run and record (command, exit status, and the relevant output) in .harness/evidence/M63zzzzzzh-T3-checks.log:
1. Existing test files' expect lines: `git diff e1bc41b8 HEAD --name-status -- 'server/**/*.test.ts'` — list files; for every file with status M (modified, i.e. existing before Baseline), show `git diff e1bc41b8 HEAD -- <file> | grep -E '^[+-][^+-].*expect\('` and record that it is empty. New files (status A) are listed but are not "existing".
2. No prompt / reply schema change: `git diff e1bc41b8 HEAD --stat` and `git diff e1bc41b8 HEAD -- server/src | grep -nE '^[+-].*(prompt|PROMPT|schema|Schema)'` — record the output and say for each hit whether it is a prompt text / reply schema change or not (e.g. a test name or comment).
3. No menu phrase changed: `git diff e1bc41b8 HEAD -- server/src/jobs/checkMenu.ts | grep -E '^[+-].*phrase:'` must be empty.
4. Fixtures committed: `git ls-files server/fixtures/plan-replies/replies/ server/fixtures/red-tests/tests/ | grep 2026-11-16T21-14-38-295Z-6mfefd` must list the 5 plan-replay files (677426a0, 8122222b, c43466dd, c96e743e __plan-1, c43466dd__split-1) and the 5 red-test files (677426a0, 8122222b, c43466dd, c96e743e __t0-a1, c43466dd__t0-a4).
5. Focused groups (each its own foreground run, timeout 600000 ms, never backgrounded), record pass/fail counts and exit status of each:
   a. `cd server && bun test src/jobs/checkMenuStorage.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts`
   b. `cd server && bun test src/jobs/meansStop.test.ts src/http/jobsStopAnswer.test.ts src/http/jobsLadder.test.ts src/http/jobsThinkingOff.test.ts src/http/jobsModelReplies.test.ts src/http/featureStop.test.ts src/http/featurePause.test.ts src/http/jobsCheckMenu.test.ts`
   c. `cd server && bun test src/http/jobsLockedCheckSendBack.test.ts src/http/jobsRedForcedSendBack.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsOffLimitsBlock.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
   d. `cd server && bun run typecheck`
   To keep the log short, write only each run's summary lines (the "N pass", "N fail", "Ran N tests" lines, any "(fail)" lines) and the exit status, e.g. `... 2>&1 | grep -E '^ *[0-9]+ (pass|fail)|^Ran |\(fail\)'` while capturing the exit status of bun itself (use `set -o pipefail` or `${PIPESTATUS[0]}`).

Files Allowed To Change:
- .harness/evidence/M63zzzzzzh-T3-checks.log (new)

Constraints:
- Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzh-rules.txt and follow every line (no commits, foreground only, no polling loops, no stash/reset/checkout/restore/clean, GET only to 127.0.0.1:7789, never touch files you were not allowed).
- Do not fix anything. If a check fails, record it and return FAIL with the details.

Tests:
cd server && bun test src/jobs/checkMenuStorage.test.ts src/jobs/meansStop.test.ts src/http/jobsStopAnswer.test.ts && bun run typecheck

Return:
- Summary, Files changed, each check's result with counts, Unresolved issues, Result PASS/FAIL
