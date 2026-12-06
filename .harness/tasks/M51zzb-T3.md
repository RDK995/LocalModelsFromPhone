TASK — M51zzb T3: find out why two server script tests fail in the end-of-batch full suite, and fix the cause

Routing: tier Top, model opus, reason_code AMBIGUOUS, detail: unclear bug — two tests outside the batch's focused subsets fail on 82fb1eb; cause and which side (code or the test's expectation) is right under the amended FR67/FR68 is unknown.

Goal:
The end-of-batch full server suite (.harness/evidence/M51zzb/full-suite-summary.md, run on 82fb1eb) had 1411 pass / 2 fail; both fail again run alone:
1. server/scripts/m51-live-jobs.test.ts, "M51 live-jobs driver > rejects a proposal whose quoted expected value is a file path, with a note, then approves the real one": expected "rejected" (test ~:225), received "approved". Log: .harness/evidence/M51zzb/server-rerun-m51-live-jobs.test.log
2. server/scripts/review-bench.test.ts, "held-out fixtures > good variants pass lint/typecheck untouched and the red gate; bad variants reach the reviews they are meant for": expected >= 1, received 0 at bad/h01-py-shout (~60 s). Log: .harness/evidence/M51zzb/server-rerun-review-bench.test.log
Find which commit made each one fail and why, then make both pass by fixing the real cause.

Relevant Requirements:
FR67 (amended 2026-10-20, mislabel send-back), FR68 (amended 2026-10-20, 3 plan attempts), FR78, FR66; AC65 ("Existing tests in the touched areas still pass"). Batch commits: M51zz (branch m51zz-three-plan-attempts, DONE 45832e2), M51zza (DONE 8e4dab9, baseline 45832e2), M51zzb T1 (82fb1eb, phone + shared/api.ts type only).

Acceptance Criteria:
- For each failing test, the log names the first commit at which it fails (bisect using a temporary `git worktree add` under the scratchpad /private/tmp/claude-501/-Users-ryankenny-Projects-CodingHarnessv2/ec8c8091-4d5d-41e4-b4f4-aa1401d3cb02/scratchpad, removed afterwards with `git worktree remove`; run `bun install` there if needed) and the cause in one or two sentences.
- Both tests pass, run alone and together, with the fix at the real cause. Changing a test's expectation is allowed ONLY if the test asserts behaviour the amended FR67/FR68 deliberately changed (quote the requirement sentence); otherwise fix the code. If the fix would change behaviour the requirements define, or the right answer is unclear, STOP and return BLOCKED with the evidence instead of guessing.
- The M51zz/M51zza focused tests still pass: src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsSendBack.test.ts, plus any test file covering code you change; server typecheck passes.

Relevant Files:
- server/scripts/m51-live-jobs.ts, server/scripts/m51-live-jobs.test.ts
- server/scripts/review-bench.ts (or equivalent), server/scripts/review-bench.test.ts and its fixtures
- server/src/jobs/jobs.ts, server/src/jobs/redGate*.ts, server/src/jobs/scenarios.ts

Files Allowed To Change:
- server/scripts/** (code; a test file only under the rule above)
- server/src/jobs/** (production code only, not tests)
- .harness/evidence/M51zzb/T3-diagnosis.log (new)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green: the two failing runs are the red; record them again before changing anything.
- Every bun test command in the FOREGROUND, wrapped `perl -e 'alarm shift; exec @ARGV' <secs> bun test <files>` (`timeout` is not installed); never the full suite, never background, never poll.
- No live action, no service restart, no model calls (these tests use scripted fakes; if one needs a live model, say so and stop). No commit; no git stash; remove any worktree you add.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 500 bun test scripts/m51-live-jobs.test.ts scripts/review-bench.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 500 bun test src/http/jobsMislabelReplay02.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsSendBack.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 300 bun run typecheck

Return:
- Summary (cause of each failure, first failing commit)
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result
- Red evidence
- Unresolved issues
