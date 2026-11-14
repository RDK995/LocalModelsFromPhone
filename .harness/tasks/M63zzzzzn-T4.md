TASK M63zzzzzn-T4   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION — unclear test failures after T1/T2)

Read first: .harness/tasks/_M63zzzzzn-rules.txt (session rules, test groups).

Goal:
Find out whether these failures are caused by this milestone's changes (commits 5da6b900 T1, d11b10b3 T2, baseline c4869e2c) and, if so, fix the cause in the driver source so the existing tests pass with their assertions unchanged:
- D1: scripts/e2e-driver.test.ts:257 `judgement steps > a session past its (short) time limit is killed and not finished` — `process.kill(pid, 0)` did not throw (child still alive).
- D3: six failures in scripts/e2e-driver-practice.test.ts `driver practice script`; first is `runs the five scenarios to their expected outcomes and files the evidence` (practice script exits 1 instead of 0).
Evidence of the failing run: .harness/evidence/M63zzzzzn-T3-validation.log.

How:
1. Re-run each failing file alone (foreground) to see whether it reproduces and get the full error output (for the practice script, find what it prints / why it exits 1).
2. Compare with the baseline: create a separate worktree OUTSIDE the repo, e.g. `git worktree add /tmp/m63n-base c4869e2c` (allowed; it does not touch the main tree), link or install its server deps as needed (e.g. symlink /tmp/m63n-base/server/node_modules -> the main server/node_modules), and run the same failing files there. Remove it afterwards with `git worktree remove --force /tmp/m63n-base`. If a failure also happens at baseline, it is pre-existing: record that and do not fix it.
3. For any failure that is new: fix the cause in server/scripts/e2e-driver.ts or server/scripts/e2e-driver-core.ts while keeping T1's and T2's behaviour (their tests scripts/e2e-driver-queue-retry.test.ts and scripts/e2e-driver-code-changed.test.ts must still pass). Likely suspects: the practice script (find it; it may run the driver with fake commands and now hit the new queue-check/jobs-folder check, the not-cleared retry, the code-changed hook, the --resume-from parse, or the shared spawnDriverCopy) — but diagnose, do not guess. If the right fix is in the practice script or a test setup (not an expect line), say so and STOP with BLOCKED rather than editing it, unless it is a setup-only change to a test file (then list it).
4. If the D1 failure is timing/load flakiness (passes alone, passes at baseline and after alone repeatedly — run it at most 3 times, separate calls), record that.

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-core.ts
- .harness/evidence/M63zzzzzn-T4-worker.log (new: your diagnosis and outputs)

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-code-changed.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (for each failure: reproduces? fails at baseline? cause; fix)
- Files changed
- Tests run (verbatim bun summary lines)
- Test result
- Unresolved issues
