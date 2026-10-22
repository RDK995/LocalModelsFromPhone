TASK

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run the full server suite in foreground groups and record counts; no code change"

Goal:
Run the full server bun test suite as foreground file groups (never in the background), plus typecheck, and record per-group counts as evidence for M51zzm-AC5.

Relevant Requirements:
- AC76 / M51zzm-AC5: "End of batch (M51zzm alone): the full server `bun test` suite passes, run as foreground groups whose counts are recorded (never in the background), plus typecheck; the mobile suite passes if the milestone changed mobile files."

Acceptance Criteria:
- M51zzm-AC5: every server test file (all *.test.ts under server/, as `bun test` from server/ would find them) is in exactly one group; each group is run in the foreground with `cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 570 bun test <files...>` (each Bash call under the 10-minute cap; pick group sizes so each finishes well under 570 s - M51zzl used 17 groups listed in .harness/evidence/M51zzl/group-files-NN, reuse that split and add any test files created since, e.g. server/src/http/jobsSettledLabels.test.ts and jobsSettledLabelsReplay02.test.ts).
- Write the group file lists to .harness/evidence/M51zzm/group-files-NN and a summary .harness/evidence/M51zzm/full-suite.md with, per group: the command, exit status, pass/fail/skip counts, duration; plus the total, and `bun run typecheck` exit status.
- Confirm no file was missed: compare the union of groups against `find server -name '*.test.ts' -not -path '*/node_modules/*'` (adjusting for what bun test actually collects) and report the counts.
- Mobile: report whether `git diff --name-only 6cc6b11691ea2c6b0694ad53e03094f3bb9d1898 HEAD -- mobile/` is empty; if it is not, also run the mobile suite and record it.

Relevant Files:
- .harness/evidence/M51zzl/ (previous group lists and summary format)
- server/package.json

Files Allowed To Change:
- .harness/evidence/M51zzm/ (new files only)

Constraints:
- Never run anything in the background, never use run_in_background, never use nohup or &.
- Do not change any source or test file. If a test fails, record it exactly (name, output excerpt) and return FAIL; do not fix anything.
- No live Ollama, no server restart. Do not git commit, stash, reset or checkout.

Tests:
The grouped full-suite commands above, plus cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
