TASK M63zzzzzn-T3   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK)

Read first: .harness/tasks/_M63zzzzzn-rules.txt (session rules, test groups).

Goal:
Collect the AC3 evidence for M63zzzzzn: run the focused test groups and typecheck, and check the git diff from Baseline. Change no source file.

Relevant Requirements:
AC229; M63zzzzzn-AC3: "Git diff of existing test files from Baseline changes no expect line (any change is a stop for the owner; setup-only edits listed in Evidence); prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded."

Steps (each its own foreground call):
1. cd server, run D1, D2, D3, R, TC from the rules file. Record the bun summary lines verbatim (" N pass", " N fail", "N expect() calls", "Ran N tests across M files") and exit status for each; for R also any score/count line printed by planReplay.test.ts and redReplay.test.ts.
2. From the repo root: `git diff --stat c4869e2c HEAD` and `git diff c4869e2c HEAD --name-only`.
3. `git diff c4869e2c HEAD -- 'server/**/*.test.ts'` restricted to files that existed at c4869e2c (`git diff --diff-filter=M c4869e2c HEAD --name-only -- '*.test.ts'`): record whether any line containing `expect` was removed or changed (expected: no modified test files at all).
4. `git diff c4869e2c HEAD --name-only` must contain no prompt or schema file (paths matching prompt, Prompt, schema, Schema): record the match list (expected empty).

Write everything verbatim to .harness/evidence/M63zzzzzn-T3-validation.log (that file is the only file you may create).

Files Allowed To Change:
- .harness/evidence/M63zzzzzn-T3-validation.log (new)

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-code-changed.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts
(plus D2, D3, R, TC as listed in the rules file)

Return:
- Summary (per group: pass/fail/expect counts, exit status; diff check results)
- Files changed
- Tests run
- Test result (PASS only if every group exits 0, no expect line changed, no prompt/schema file in the diff)
- Unresolved issues
