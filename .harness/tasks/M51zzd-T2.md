TASK M51zzd-T2

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run the named focused subsets, typecheck and the end-of-batch full suites, and save logs; no code change.

Goal:
Prove M51zzd-AC4 and M51zzd-AC5 by running the test commands below at HEAD 5eca816 (branch m51zzd-unpassable-step-params) and saving their raw output, counts and exit statuses under .harness/evidence/M51zzd/. Change no code.

Relevant Requirements:
- FR67, AC67 ("Existing tests in the touched areas still pass (focused subsets), and the full suite runs once at the end of the batch with every test passing").

Acceptance Criteria:
- M51zzd-AC4: Existing tests in the step-definition, red gate and proposal areas still pass in focused subsets run from server/ in the foreground (at least jobsRedGate*.test.ts, jobsStepDefinitionReview*.test.ts, src/jobs/redGate*.test.ts, src/jobs/scenarios.test.ts, scripts/m51-live-jobs.test.ts and scripts/review-bench.test.ts); `bun run typecheck` exits 0.
- M51zzd-AC5: End of batch (owner instruction 2026-10-18): the full server `bun test` runs once, in foreground groups each under the 10-minute shell limit (never backgrounded), with every test passing, and the full mobile test suite passes; the group commands, counts and exit statuses are saved under `.harness/evidence/M51zzd/`.

Relevant Files:
- Previous batch-end run to copy the method from: .harness/evidence/M51zzb/run2/ (full-suite-summary.md, server-suite-files.txt, server-group-NN.log, mobile-suite.log). Read its full-suite-summary.md first.
- `timeout`/`gtimeout` are not installed on this Mac; the wrapper used before is `perl -e 'alarm shift; exec @ARGV' 570 bun test <files>`.

Files Allowed To Change:
- .harness/evidence/M51zzd/ (new files only: focused-subsets.log, typecheck-server.log, typecheck-mobile.log, server-suite-files.txt, server-group-NN.log, mobile-suite.log, full-suite-summary.md)
Nothing else. Do not edit any source or test file. Do not commit. Do not use git stash.

Steps:
1. Focused subsets (AC4), from /Users/ryankenny/Projects/CodingHarnessv2/server, foreground, one command per Bash call each under 10 minutes (split into two calls if needed), expanding the globs with `ls`:
   `perl -e 'alarm shift; exec @ARGV' 570 bun test $(ls src/http/jobsRedGate*.test.ts src/http/jobsStepDefinitionReview*.test.ts src/jobs/redGate*.test.ts) src/jobs/scenarios.test.ts scripts/m51-live-jobs.test.ts scripts/review-bench.test.ts src/http/jobsStepParameterReplay01.test.ts src/jobs/stepParameters.test.ts src/jobs/stepDefinitions.test.ts; echo EXIT=$?`
   Save the command, full output and EXIT line to .harness/evidence/M51zzd/focused-subsets.log.
2. `cd server && bun run typecheck; echo EXIT=$?` -> typecheck-server.log. Also `cd mobile && bun run typecheck; echo EXIT=$?` -> typecheck-mobile.log.
3. Full server suite (AC5): list every test file bun would run from server/ (same way as M51zzb run2's server-suite-files.txt; check that method in its summary) into server-suite-files.txt. Run them in groups of at most 8 files, each group one foreground Bash call with the perl 570-second alarm wrapper and `; echo EXIT=$?`, saving each to server-group-NN.log. NEVER run in the background. If a group is killed by the alarm, split it smaller and re-run that group; record that.
4. Mobile: `cd mobile && perl -e 'alarm shift; exec @ARGV' 570 bun test; echo EXIT=$?` -> mobile-suite.log.
5. Write full-suite-summary.md: HEAD sha, each command verbatim, per-group pass/fail counts and exit status, total server pass/fail and file count (confirm every listed file was in exactly one group), mobile pass/fail and exit, typecheck exits, focused-subset counts and exit.

Tests:
The commands above.

Return:
- Summary with totals (server pass/fail across all groups, mobile pass/fail, focused pass/fail, typecheck exits)
- Any failing test, verbatim name and error (do NOT try to fix it)
- Files written
- Unresolved issues
