# M63zu T4 live check record

## 1. Live check (run once)
- Command (from server/): `bun run scripts/e2e-driver.ts check --state-dir ../.harness/evidence/M63zu/check-state`
- Note: the driver resolves --state-dir against the repo root, so the first run wrote to a folder one level above the repo (/Users/ryankenny/Projects/.harness/...). That folder held only this run's output; it was copied into this folder (check-state/) and the stray copy removed. The check was NOT re-run.
- UTC time: 2026-11-07T13:01:43Z
- Exit status: 0
- Printed line: `signed in`
- commands.log line (check-state/commands.log): `2026-11-07T13:01:43.219Z	30642	check	/Users/ryankenny/.local/bin/claude -p <prompt: 44 chars> --max-turns 1 --name e2e-check-session` (no environment in it)
- Step log check-state/steps/check.log: one JSON line, "result":"ok" (stop_reason end_turn).

## 2. Same builder proof (env key names only, no values)
- check env keys: GIT_TERMINAL_PROMPT,HOME,PATH,USER
- build env keys: GIT_TERMINAL_PROMPT,HOME,PATH,USER
- check args with prompt as length: -p "<prompt: 44 chars>" --output-format json --permission-mode bypassPermissions --permission-prompts none --disallowedTools <deny list> --settings {permissions.deny same list} --name e2e-check-r1 --max-turns 1

## 3. Secret scan (pattern: sk-ant-|ANTHROPIC_API_KEY=|CLAUDE_CODE_OAUTH_TOKEN|oauth_token|access_token|refresh_token|Bearer [A-Za-z0-9]|password=)
- A. `grep -rIEn <pat> server/scripts/e2e-driver*.ts`: 2 hits, both pattern literals in tests (LABEL: test code): e2e-driver-sessions.test.ts:157 (variable-name list), :172 (test sets fake value "z" to prove it is not passed on).
- B. `.harness/evidence/M63zu/`: 0 hits (scanned before this file was written).
- C. `.harness/evidence/e2e/driver/`: 0 hits.
- D. `.harness/evidence/e2e/round-log.md`: 0 hits.
- E. `git log -p 8a2a3b11..HEAD`: 7 hits, all labelled: lines 1513, 1695 (task packet text describing the test), 1559, 1574 (the same test literals, fake values x/y/z), 1862, 1874 (task packet text of this task listing the pattern / forbidding the variable). No real-looking value anywhere.
- Result: no real secret found.

## 4. Safety
- main = 04bb92b7be06984856c1dd1c34b52e2533f656e3 (expected)
- origin/main = 5f1657d579205643a4da01c76e97eff7531edb8c (expected)
- HEAD = 97b537b73acc384b64f31415dd6850c970182cb0
- `git branch -r --contains HEAD`: empty (expected)
- `git log --oneline 8a2a3b11..HEAD`: 97b537b7, cbcbaa6f, d91f78ff, 219786ce, 21a536dc, ac85dea6, 1a2aac07 (7 commits, all M63zu)
- check-state/commands.log: `push` count 0, `7789` count 0
- No request of any kind was made to 127.0.0.1:7789 in this task. Nothing was pushed, committed or stashed.

## 5. Focused validation
- `cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts` -> exit 0; 154 pass, 0 fail (4 files, 30.87s). Log: tests-run1.log. The known flaky test did not fail, so no rerun.
- `cd server && bun run typecheck` -> exit 0 (tsc --noEmit clean). Log: typecheck.log.

Verdict: PASS
