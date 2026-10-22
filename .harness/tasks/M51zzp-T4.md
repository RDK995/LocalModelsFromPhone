TASK M51zzp-T4

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run the full server suite in foreground groups and record counts; no code change.

Goal:
Run the full server bun test suite as foreground file groups (never in the background), plus typecheck, and record per-group counts as end-of-batch evidence (batch = M51zzp) for M51zzp-AC4.

Relevant Requirements:
- M51zzp-AC4: "End of batch: the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), plus typecheck; the mobile suite passes if the batch changed mobile files."

Acceptance Criteria:
- M51zzp-AC4: every server test file (all *.test.ts under server/ excluding node_modules, as `bun test` from server/ would find them) is in exactly one group; each group is run in the foreground with
    cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 570 bun test <files...> > ../.harness/evidence/M51zzp/group-NN.log 2>&1
  (one Bash call per group, each under the 10-minute cap). Reuse M51zzo's groups (.harness/evidence/M51zzo/group-files-NN) and add every test file created since, at least server/src/http/jobsProposalRoundHistory.test.ts and server/src/http/jobsProposalReplayM51zzp.test.ts (new group if the last would get long).
- Write the group lists to .harness/evidence/M51zzp/group-files-NN and a summary .harness/evidence/M51zzp/full-suite.md in the same format as .harness/evidence/M51zzo/full-suite.md: HEAD sha, per group the files count, pass/fail/skip, exit status, seconds; totals; `bun run typecheck` exit status (log to typecheck.log).
- File reconciliation: the sorted union of the group lists equals `find . -name '*.test.ts' -not -path '*/node_modules/*'` run from server/ (report counts and that the diff is empty).
- Mobile: report whether `git diff --name-only c8cf08226248c8ae6352cf6a4917f688cb0d239f HEAD -- mobile/` is empty; if not, also run the mobile suite (see mobile/package.json) and record it.

Relevant Files:
- .harness/evidence/M51zzo/ (previous group lists and summary format)
- server/package.json

Files Allowed To Change:
- .harness/evidence/M51zzp/ (new files only)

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
