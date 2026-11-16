TASK M63zzzzzza-C3 — cycle 1 finding F3 (IMPORTANT): baseline-check the in-suite failures the reviewer did not baseline-check

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run fixed commands at two refs and record output; no source edits.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzza-rules.txt and follow it exactly. Finding text: .harness/reviews/M63zzzzzza-cycle1.md, the third block (second "Severity: IMPORTANT", F3). Reviewer's log: .harness/evidence/M63zzzzzza-review.log (find the FAIL groups containing scripts/e2e-driver-practice.test.ts and src/jobs/redTaskFileImport.test.ts with grep -n 'FAIL group').

Goal:
For the failing files the reviewer did NOT check at Baseline — scripts/e2e-driver-practice.test.ts and the red* group's failing file(s) including src/jobs/redTaskFileImport.test.ts (take the exact failing file list from the FAIL group lines in the review log) — record whether each fails identically at Baseline e168c1f2 and at HEAD, run in isolation.

Method:
1. At HEAD from server/: one foreground `bun test <file>` per failing file (or one call with ≤ 8 of them). Record exit status, pass/fail counts and the failing test names.
2. `git worktree add /tmp/m63za-base-c3-e168c1f2 e168c1f2` (detached; allowed for this task only), `bun install` in its server/ (registry downloads allowed), run exactly the same commands there. Then `git worktree remove --force /tmp/m63za-base-c3-e168c1f2`.
3. Write .harness/evidence/M63zzzzzza-C3-baseline.log: for each file, commands, exit status, counts and failing test names at HEAD and at Baseline, and a one-line per-file verdict: "same at Baseline (pre-existing)" or "HEAD only" or "passes at both in isolation (in-suite only)".

Relevant Requirements: M63zzzzzza-AC4 (no regression), F3.

Acceptance Criteria:
- The log exists with every command, exit status, counts and per-file verdicts at both refs.
- Return lists the per-file verdicts.

Relevant Files:
- .harness/evidence/M63zzzzzza-review.log (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzzzza-C3-baseline.log (new)

Constraints:
- Edit no source or test file. If a test fails, do NOT fix anything: report it.
- The temp worktree is the only git mutation allowed and must be removed afterwards. No commit/stash/reset/switch in the main checkout.
- Every bun test call has an explicit file list, ≤ 8 files, foreground. Never background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-practice.test.ts src/jobs/redTaskFileImport.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
