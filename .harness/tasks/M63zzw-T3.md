TASK  (M63zzw T3 — validation only, no implementation; verifier re-run; tier Cheap, reason_code BOUNDED_LOW_RISK: re-run of stated commands with a stated oracle)

Goal:
Re-establish M63zzw-AC4 evidence at current HEAD under the owner's 2026-11-08 reading: "no changed or removed expect line, typecheck passes, driver group passes, and the runner group has no failures beyond the 7 that fail at baseline 86aa82ca (same names)".

Relevant Requirements:
FR168 (3), AC167 (e) — .harness/requirements.md lines 2544-2566 and 3899-3906. Owner decision: .harness/milestones.md M63zzw section, "Owner decision:".

Acceptance Criteria:
- M63zzw-AC4 (owner reading):
  (a) `git diff 86aa82ca -- 'server/scripts/*.test.ts'` shows no changed or removed `expect` line in any file that existed at 86aa82ca (new files e2e-driver-leftover.test.ts, e2e-runner-leftover.test.ts are additions; the untracked server/scripts/e2e-runner-package.test.ts belongs to another session and is not part of this milestone — report it but do not count it).
  (b) `cd server && bun run typecheck` exits 0.
  (c) Driver group passes with 0 fail.
  (d) Runner group: every failing test is one of exactly these 7 baseline names, and every one of the new e2e-runner-leftover tests passes:
      e2e-runner.test.ts: M63zj-AC1/AC2/AC3 command-line test; M63zj-AC3 run-folder report test.
      e2e-runner-failures.test.ts: M63zk-AC1 stuck job; M63zk-AC1 stopped job; M63zk-AC2 stall; M63zk-AC2 refused route; plan guard M63zk-AC2.
  Report full test names of every failure verbatim and pass/fail counts.

Relevant Files:
- server/scripts/e2e-driver-leftover.test.ts, e2e-driver.test.ts, e2e-driver-core.test.ts
- server/scripts/e2e-runner-leftover.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts
- .harness/evidence/M63zzw-T2-baseline-verifier.log (the baseline failing names, for comparison)

Files Allowed To Change:
- none (validation only). Write the log to .harness/evidence/M63zzw-T3-verifier.log only if your role permits; otherwise return the output.

Constraints:
- Each command in the foreground, one call each, never backgrounded; timeout up to 10 minutes per call.
- Do not run the full server suite. Do not edit any file under server/.
- Never push, commit, switch branches, git stash / reset / checkout -- / restore / clean. No requests to 127.0.0.1:7789; do not touch launchctl or start the fix-loop driver.

Tests:
1. cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff 86aa82ca -- 'server/scripts/*.test.ts' | grep -nE '^-.*expect' ; echo "removed-expect-lines exit=$?"
2. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck
3. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts
4. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-leftover.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts
(Command 4 is expected to exit 1 with exactly the 7 named failures; that is the oracle, not a defect.)

Return:
- Each command, exit status, pass/fail counts
- Verbatim names of every failing test
- Whether the failing set equals the 7 baseline names exactly (YES/NO, with any extra or missing)
- Removed/changed expect lines found (list or NONE)
