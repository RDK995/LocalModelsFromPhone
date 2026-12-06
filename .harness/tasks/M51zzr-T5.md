TASK — M51zzr T5 (Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: apply an owner-approved, already-diagnosed set of edits to four existing test files and confirm they pass; the edits change test fixtures that drive the real job engine, so being wrong is not trivially detected)

Goal:
Apply the owner-approved candidate test edits (i)-(iv) to four existing test files so that the five old tests that
conflict with the agreed FR67/AC77/AC78 rules pass again, each still checking what it was written to check. No
production code changes.

Relevant Requirements:
- M51zzr-AC3 (.harness/milestones.md, M51zzr section): the end-of-batch full server suite passes.
- Owner OK (2026-10-23, verbatim choice "Yes, change them (Recommended)") for exactly these existing-test edits,
  recorded against AC62's list of allowed existing-test edits and AC78 (see M51zzr "Owner decision" in
  .harness/milestones.md):
  (i)   server/scripts/m51-live-jobs.test.ts: add a worker edit that introduces a type error (src/greet.ts
        `const n: number = name;`) and use it as task 1's 3rd reply and task 2's (in place of `finish` / `brk`), and as
        the 3rd reply in the "no scripted answer" test, so attempt 2 fails a typecheck and the AC77 send-back rung does
        not fire (FR67's different-check rule).
  (ii)  server/src/http/jobsModelReplies.test.ts (M51g-AC1): let the fake accept a function reply (as
        jobsLadder.test.ts already does) and make attempt 2 write a type error then finish.
  (iii) server/src/http/jobsThinkingOff.test.ts (M51r-AC1/AC2): attempt 3's second turn becomes an edit with a type
        error (read, typeErrEdit, finish); attempt 2 unchanged; the 12-request count and w[6]/w[7] assertions
        unchanged.
  (iv)  server/src/http/jobsRedGatePython.test.ts (M51c-AC1): FAREWELL_STEPS updated to the new Python example
        (PYTHON_EXAMPLE in server/src/jobs/stepDefinitions.ts); assertions unchanged.
- Background: .harness/evidence/M51zzr/T4-diagnosis.md (why each test fails; all OLD_TEST_CONFLICTS_WITH_AGREED_RULE).

Acceptance Criteria:
- The exact candidate diff is in .harness/evidence/M51zzr/T5-candidate.patch (extracted verbatim from the T4 worker
  log; `git apply --check` passes on HEAD). Apply it with `git apply .harness/evidence/M51zzr/T5-candidate.patch`
  (do not commit). If it does not apply, reproduce the same edits by hand.
- Check (iv): FAREWELL_STEPS in jobsRedGatePython.test.ts must be byte-identical to the current PYTHON_EXAMPLE in
  server/src/jobs/stepDefinitions.ts (compare them programmatically and report the result).
- No assertion (`expect(...)` line) is removed, loosened or changed in any of the four files; only fixture/reply data,
  the fake's ability to take a function reply in jobsModelReplies.test.ts, and FAREWELL_STEPS change. Report
  `git diff --stat` and confirm no `expect(` line appears as a `-` line in `git diff`.
- The Tests command below exits 0 with 0 failures (T4 saw 47 pass / 0 fail in a scratch worktree).

Relevant Files:
- server/scripts/m51-live-jobs.test.ts
- server/src/http/jobsModelReplies.test.ts
- server/src/http/jobsThinkingOff.test.ts
- server/src/http/jobsRedGatePython.test.ts
- server/src/jobs/stepDefinitions.ts (read only)
- server/src/http/jobsLadder.test.ts (read only, pattern for function replies)

Files Allowed To Change:
- server/scripts/m51-live-jobs.test.ts
- server/src/http/jobsModelReplies.test.ts
- server/src/http/jobsThinkingOff.test.ts
- server/src/http/jobsRedGatePython.test.ts

Constraints:
- No production code change. No other test file changes. Do not weaken tests.
- No live action (do not contact 127.0.0.1:7789 or the Mac's running server), no server restart.
- Run tests in the FOREGROUND only (Bash timeout 600000, wrap in `perl -e 'alarm shift; exec @ARGV' 570 ...`); never
  run_in_background, never `&`, never poll.
- Do not touch .harness/evidence/M51zzi/. Never git stash, commit, reset, or checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && perl -e 'alarm shift; exec @ARGV' 570 bun test scripts/m51-live-jobs.test.ts src/http/jobsModelReplies.test.ts src/http/jobsThinkingOff.test.ts src/http/jobsRedGatePython.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, exit statuses)
- FAREWELL_STEPS vs PYTHON_EXAMPLE comparison result
- Unresolved issues
- Result: PASS or FAIL
