TASK M51zzo-T3

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run the full server suite in foreground groups and record counts; no code change.

Goal:
Run the full server bun test suite as foreground file groups (never in the background), plus typecheck, and record per-group counts as end-of-batch evidence (batch = M51zzn + M51zzo) for M51zzo-AC3.

Relevant Requirements:
- M51zzo-AC3: "End of batch (M51zzn + M51zzo): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), plus typecheck; the mobile suite passes if the batch changed mobile files."

Acceptance Criteria:
- M51zzo-AC3: every server test file (all *.test.ts under server/ excluding node_modules, as `bun test` from server/ would find them) is in exactly one group; each group is run in the foreground with
    cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 570 bun test <files...> > ../.harness/evidence/M51zzo/group-NN.log 2>&1
  (one Bash call per group, each under the 10-minute cap). Reuse M51zzm's 17 groups (.harness/evidence/M51zzm/group-files-00..16) and add every test file created since, at least server/src/http/jobsSplitNewTest.test.ts, server/src/http/jobsSplitReplay04.test.ts and server/src/http/jobsLintRuleShown.test.ts (put new files in a new group 17 if group 16 would get long; groups 00, 04, 05, 08 already take 150-200 s each).
- Write the group lists to .harness/evidence/M51zzo/group-files-NN and a summary .harness/evidence/M51zzo/full-suite.md in the same format as .harness/evidence/M51zzm/full-suite.md: HEAD sha, per group the files count, pass/fail/skip, exit status, seconds; totals; `bun run typecheck` exit status (log to typecheck.log).
- File reconciliation: the sorted union of the group lists equals `find . -name '*.test.ts' -not -path '*/node_modules/*'` run from server/ (report counts and that the diff is empty).
- Mobile: report whether `git diff --name-only 411a71891d98d065b7128fb002c77322c3fbe216 HEAD -- mobile/` is empty; if not, also run the mobile suite (see mobile/package.json) and record it.

Relevant Files:
- .harness/evidence/M51zzm/ (previous group lists and summary format)
- server/package.json

Files Allowed To Change:
- .harness/evidence/M51zzo/ (new files only)

Constraints:
- Never run anything in the background: no run_in_background, no nohup, no &.
- Do not change any source or test file. If a test fails, record it exactly (test name, output excerpt) and return FAIL; do not fix anything.
- No live Ollama, no server restart. Do not git commit, stash, reset or checkout.

Tests:
The grouped full-suite commands above, plus cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (per-group and total counts)
- Unresolved issues
