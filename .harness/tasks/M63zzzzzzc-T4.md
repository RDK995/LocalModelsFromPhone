TASK M63zzzzzzc-T4 — AC4 checks: existing assertions unchanged, replay/corpus pass, no prompt or schema change, typecheck and focused groups with counts (check-only)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run stated commands and report their exact results; no production code change; every check has a command oracle.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzc-rules.txt and follow it exactly.

Goal:
Produce the evidence for M63zzzzzzc-AC4 by running the checks below and writing their exact commands, exit statuses and pass/fail counts to one log file. Change NO source or test file. If any check fails, do NOT fix it: record it and return FAIL with the failing command and output excerpt.

Relevant Requirements:
AC242. Milestone criterion M63zzzzzzc-AC4 (verbatim):
"Existing test assertions unchanged (git diff of existing test files from Baseline changes no expect line, or each standing-rule update listed in Follow-ups); FR221 gate corpus, red replay and plan replay pass; no prompt or schema changed; server typecheck and the focused groups pass with counts recorded (AC242)."

Checks (run each, in order, from /Users/ryankenny/Projects/CodingHarnessv2 unless it says server/):
1. Files changed since Baseline: `git diff --name-status b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD -- server kits` — list them. Classify each test file (*.test.ts / *.test.tsx) as A (added) or M (modified).
2. Expect lines in existing tests: for every test file that existed at the Baseline (status M or D in check 1), run `git diff b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD -- <file> | grep -E '^[-+].*expect\('` and record the output. Expected: no such files, or empty output. Any removed/changed expect line is a FAIL to report verbatim (file, line, old/new).
3. No prompt or schema changed: `git diff --stat b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD -- server/src/prompts server/prompts 'server/src/**/*prompt*' 'server/src/**/*Prompt*' 'server/src/**/*schema*' 'server/src/**/*Schema*'` and also `git diff b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD -- server/src | grep -nE '^\+.*(system:|systemPrompt|prompt\s*[:=]|response_format|json_schema|z\.object)'` — record both outputs (expected empty; if not empty, quote the lines and say which file). Also confirm kits/ unchanged: `git diff --stat b005d5fd0b46a6af259b6c25499279d3fc4ee90f HEAD -- kits` (expected empty).
4. Focused groups, each a separate foreground call from server/ with timeout up to 10 minutes, never backgrounded:
   a. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/offLimits.test.ts src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/jobs/knownRepairs.test.ts src/jobs/redDispute.test.ts src/jobs/redDisputeVerdict.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedDisputeReview.test.ts`
   b. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsRedMatcherMessage.test.ts src/http/jobsRedTypecheckGate.test.ts src/http/jobsRedAlreadyDoneServerFiles.test.ts src/http/jobsDomTestPreload.test.ts`
   c. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts src/http/jobsTsconfigDomSafetyNet.test.ts src/http/jobsRedGreen.test.ts src/http/jobsGuards.test.ts src/http/jobsLoopGuards.test.ts`
   d. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts` (FR221 gate corpus, red replay, plan replay)
   e. `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck`
   If a listed test file does not exist, record "missing: <path>" and run the group without it (do not substitute another file). For each: record the exact command, exit status, and the "N pass / M fail" summary line bun prints (and the number of files ran).

Write all of the above to the log file below: for each check, the command, exit status, and the output (for groups, the last ~15 lines including the pass/fail summary; for any failure, the full failure text).

Files Allowed To Change:
- .harness/evidence/M63zzzzzzc-T4-validation.log (new)

Constraints:
- No other file may change. Do not edit or add tests or source. Do not weaken anything.
- Never run `bun test` without a file list. Never background. No polling loops.

Tests:
The five commands in check 4 (a-e), as written.

Return:
- Summary: one line per check 1-4e with result (PASS/FAIL) and counts
- Files changed (should be only the log)
- Tests run (with pass/fail counts per group)
- Test result (PASS only if every check passed)
- Unresolved issues
