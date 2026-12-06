TASK M63zu-T4 — live proof: one real very short signed-in check session through the driver's `check` command; secret scan; safety checks

Routing: tier Mid, model sonnet, reason_code NOT_LOW_RISK, detail "touches the owner's real Claude sign-in and live machine; must not write secrets or touch the real server beyond GET".

Goal:
Record evidence that (a) one real, very short Claude session started by the driver's own command builder and environment answers signed in, (b) no password, key or token is in the driver's files, logs, round log or this milestone's commits, (c) nothing was pushed, main is untouched, and the owner's real server got GET requests only.

Relevant Requirements:
FR142 (1), AC140, FR141 (2); milestone M63zu AC1, AC2 (scan part), AC5 (.harness/milestones.md, section "## M63zu").

Acceptance Criteria (write everything to .harness/evidence/M63zu/live-check.md, creating the folder):
1. Live check: from server/, run ONCE `bun run scripts/e2e-driver.ts check --state-dir <scratch state dir under .harness/evidence/M63zu/check-state>` (add `--repo-root` only if the command requires it; use the default claude binary). Record the exact command, the UTC time, the exit status and the printed line (expected `signed in`, exit 0). Record the step log / commands.log line it wrote (the logged command line must not contain the environment). Run it once; if it fails, record the output and stop — do NOT retry, do NOT set any token or API key, do NOT run `claude /login` or `claude setup-token`.
2. Same builder proof: record the output of a one-off `bun -e` that imports sessionCommand from scripts/e2e-driver-sessions.ts and prints ONLY the sorted key names of the env for "check" and for "build" (with a minimal context) and the args of "check" with the prompt replaced by its length — never print env values.
3. Secret scan: run `grep -rIEn` for patterns `sk-ant-|ANTHROPIC_API_KEY=|CLAUDE_CODE_OAUTH_TOKEN|oauth_token|access_token|refresh_token|Bearer [A-Za-z0-9]|password=` over: server/scripts/e2e-driver*.ts, .harness/evidence/M63zu/, .harness/evidence/e2e/driver/ (if present), the round log file(s) under .harness/evidence/e2e/ named round-log*, and over `git log -p <baseline>..HEAD` where baseline = 8a2a3b11eddc0a72753afd1b7f14f4e177c8c09a. Record each command, its hit count and every hit line (a hit that is a pattern literal inside source code or tests, e.g. a test setting a fake variable name, is listed and labelled as such; any real-looking value is a FAIL — report it, do not copy the value, write only file:line).
4. Safety: record `git rev-parse main`, `git rev-parse origin/main` (expected main 04bb92b7be06984856c1dd1c34b52e2533f656e3, origin/main 5f1657d579205643a4da01c76e97eff7531edb8c — record what you see), `git branch -r --contains HEAD` (expected empty), `git log --oneline 8a2a3b11..HEAD`, and grep counts of `push` and `7789` in the check state dir's commands.log. Do not contact 127.0.0.1:7789 at all in this task (nothing is needed from it); state that in the record.
5. Focused validation: run `cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts` and `bun run typecheck` in the foreground; record pass/fail counts and exit statuses.
- End the record with one line `Verdict: PASS` only if 1 printed `signed in` with exit 0, 3 found no real secret, 4 matched expectations, and 5 passed; else `Verdict: FAIL` with the reason.

Relevant Files:
- server/scripts/e2e-driver.ts (`check` command), server/scripts/e2e-driver-sessions.ts

Files Allowed To Change:
- .harness/evidence/M63zu/** (new files only)

Constraints:
- No code changes. Never write or print any password, key, token or environment value. Never set ANTHROPIC_API_KEY or CLAUDE_CODE_OAUTH_TOKEN. Never run `claude /login` or `setup-token`.
- Exactly one real check run. Do not start the driver loop (`start` or `run`). Never push; never touch main; no request of any kind to 127.0.0.1:7789.
- Foreground commands only.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
