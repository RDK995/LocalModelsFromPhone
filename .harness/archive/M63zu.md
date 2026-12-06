## M63zu — Each Claude session the driver starts uses the owner's existing sign-in with no secret saved, start checks the sign-in first, and a signed-out or out-of-usage step stops the loop at once with a plain phone alert

Status: DONE

### Outcome

FR142 (1)-(3) (AC140, sign-in part). Split at planning from FR142/AC140 on MULTIPLE_OUTCOMES (signed-in sessions; problem/fix updates) plus IMPLEMENTATION_PLUS_LIVE_PROOF; this part is the sign-in fix, M63zv the updates. Cause from M63zt's first start (evidence .harness/evidence/M63zt/start.md): both build sessions returned 'Not logged in' in 2 s; the session environment built in server/scripts/e2e-driver-sessions.ts (~lines 262-265) passes only GIT_TERMINAL_PROMPT, PATH, HOME. Which extra settings the sign-in needs is found by testing at task planning (FR142, made by Claude). Owner 2026-11-07: option 1, existing sign-in only, nothing secret written to any file, log, round log or commit. If the sign-in cannot be reached without saving a secret, this milestone is BLOCKED and the owner asked; it does not fall back to a saved token. Signals: IMPLEMENTATION_PLUS_LIVE_PROOF (one very short real signed-in session only; seam checked: not split further). One subsystem C9 (server/scripts/e2e-driver-sessions.ts, e2e-driver-core.ts, e2e-driver.ts and their tests; about 2-3 production files; 3-4 worker tasks). Built red, green, refactor; focused tests and server typecheck only (owner 2026-10-18). After M63zv, M63zt starts the driver for real again (FR142 (6)).

Owns: FR142. Traces to: FR142, AC140, FR141, FR137.

### Architecture

C9

### As-Built

.harness/as-built/M63zu.md — RECORDED: C9 observed, 7/10 files attributed (3 untracked owner entries unmapped), 3 edges; 1 claim mismatch (C9 Location names ops/ but files are under server/scripts/, matched via D-M63zs-1)

### Acceptance Criteria

- [x] **M63zu-AC1**: One real, very short Claude session started by the driver the same way it starts a step (same command builder, same environment) answers signed in; its result is recorded (AC140, FR142 (1)).
- [x] **M63zu-AC2**: Tests of the driver's session settings show it adds to GIT_TERMINAL_PROMPT, PATH and HOME only named sign-in settings, never the whole environment; a scan of the driver's files, logs, round log and this milestone's commits finds no password, key or token (AC140, FR142 (1)).
- [x] **M63zu-AC3**: Through the driver's `start` command with a fake not-signed-in check session: the loop does not start, no step runs, the terminal prints the plain message to sign in to Claude again, and the phone alert says the same (AC140, FR142 (2)).
- [x] **M63zu-AC4**: Through the driver with fake step sessions: a step answering not signed in, and a step answering that the usage limit is reached, each stop the loop at once with no second try, with the matching plain alert ("sign in to Claude again", or "out of usage" with the reset time when the session gave one); a usage-limit stop does not resume by itself (AC140, FR142 (3)).
- [x] **M63zu-AC5**: Nothing is pushed, main is untouched, and the owner's real server (127.0.0.1:7789) gets GET requests only; server typecheck and the milestone's focused tests pass with counts recorded (AC140, FR141 (2)).

### Baseline

8a2a3b11eddc0a72753afd1b7f14f4e177c8c09a on m63zu-driver-sign-in (branched from m63zt-driver-start; tree clean apart from the owner's untracked reports/ and research_notes/ files, left alone and not committed)

### Evidence

Phase 1 (implementation). Probe at planning (2026-11-07, orchestrator, one-word prompt, --max-turns 1): `env -i GIT_TERMINAL_PROMPT=0 PATH HOME claude -p` answers not signed in; the same plus USER answers `ok` (is_error false). So the one named sign-in setting is USER (no secret). Size/shape: 5 criteria, shape OK (AC1 via the driver's `check` command, AC3 via `start`); signals: IMPLEMENTATION_PLUS_LIVE_PROOF only (seam checked at planning, not split). Archiving: milestones.md 3484 lines, but the only settled full-detail entry is M63zs (most recently settled) and M64 is BLOCKED, so nothing archivable.
Tasks planned: T1 session env adds USER (Cheap, BOUNDED_LOW_RISK, .harness/tasks/M63zu-T1.md); T2 step session signed-out / out-of-usage stop (Mid, ORDINARY_IMPLEMENTATION, .harness/tasks/M63zu-T2.md); T3 start sign-in check + `check` command (Mid, ORDINARY_IMPLEMENTATION, .harness/tasks/M63zu-T3.md); T4 live check, secret scan, safety (Mid, NOT_LOW_RISK, .harness/tasks/M63zu-T4.md).
- T1 — session env adds USER   Cheap attempt 1 BLOCKED (existing exact-key-set test at e2e-driver-sessions.test.ts ~137 failed 4 cases; packet forbade editing it) -> orchestrator decision: that test encodes FR141's old env clause which FR142 (1) amends and M63zu-AC2 requires shown, so its title and exact expected list may change to add USER (still exact toEqual) -> Cheap attempt 2, PASS. Red (attempt 1): file failed to load, export SESSION_SIGN_IN_ENV missing. Verifier: `cd server && bun test scripts/e2e-driver-sessions.test.ts && bun run typecheck` exit 0, 65 pass 0 fail, tsc clean; Tests Weakened NO (authorised edit only); no secret or env value in files (.harness/evidence/M63zu-T1-verifier.log, worker .harness/evidence/M63zu-T1-worker.log).
- T2 — signed-out / out-of-usage step stop   Mid attempt 3 FAIL (verifier: tests green 133/0 but no test for the "limit reached"+"reset" branch or for diagnose/plan-fix/review hardStop; and the classifier ignored is_error, so a successful session quoting the phrases would stop the loop) -> packet amended with a false-positive guard and those tests -> Top attempt 4 (Escalated: tier), PASS. Red (a4): 3 guard tests failed (.harness/evidence/M63zu-T2-worker-a4.log). Verifier: packet Tests command exit 0, 143 pass 0 fail, tsc clean; Tests Weakened NO (0 deleted test lines); every criterion mapped to a named test (.harness/evidence/M63zu-T2-verifier-a4.log; attempt 3 .harness/evidence/M63zu-T2-verifier.log).
Continuation 1 (implementation):
- T3 — start sign-in check + `check` command   Mid attempt 3: implementation met its criteria but the packet Tests failed 7 practice tests because the practice fake claude (not in Files Allowed To Change) did not answer the check prompt — packet scope defect (orchestrator), fixture split out as T3b; T3+T3b verified together: packet Tests exit 0, 148 pass 0 fail, tsc clean, Tests Weakened NO (.harness/evidence/M63zu-T3-verifier.log; worker .harness/evidence/M63zu-T3-worker.log). Commit d91f78ff.
- T3b — practice fixture answers the check prompt   Cheap attempt 1, PASS (red 5 fail -> green; joint verifier above; .harness/evidence/M63zu-T3b-worker.log). Commit cbcbaa6f.
- T3c — tests for signInCheck out-of-usage / failed branches and the commands.log line (no env, no prompt text)   Cheap attempt 1, PASS. Verifier run 1 exit 1 on a pre-existing timing flake outside the diff, run 2 exit 0, 116 pass 0 fail, tsc clean; the 6 new tests passed both runs; mutation checks in .harness/evidence/M63zu-T3c-worker.log (.harness/evidence/M63zu-T3c-verifier.log). Commit 97b537b7.
- T4 — live proof   Mid attempt 3, PASS. One real `check` run 2026-11-07T13:01:43Z printed `signed in`, exit 0; logged line `claude -p <prompt: 44 chars> --max-turns 1 --name e2e-check-session` (no environment); check.log is_error false, result ok. Env keys for check and build: GIT_TERMINAL_PROMPT,HOME,PATH,USER. Secret scan: only test literals (e2e-driver-sessions.test.ts:157,172), packet text and the record's own pattern list; no real value. main 04bb92b7, origin/main 5f1657d5, `git branch -r --contains HEAD` empty, push/7789 counts 0 in commands.log; no request to 127.0.0.1:7789. Verifier re-ran scan, safety and tests: 154 pass 0 fail, tsc clean; git-log hit count is 6 lines, not 7 as written (count only) (.harness/evidence/M63zu/live-check.md, .harness/evidence/M63zu-T4-verifier.log). Commit 21f4b2b1.
Per criterion: AC1 live-check.md s1 + check-state/; AC2 sessions env tests (T1, T3) + live-check.md s2-3; AC3 e2e-driver.test.ts signed-out `start` test (T3); AC4 T2 tests; AC5 live-check.md s4-5 + T4 verifier.
Archiving: milestones.md ~3500 lines, nothing archivable (only settled full-detail entry is M63zs, most recently settled; M64 BLOCKED).
### Validation

- Reviewer runs once (owner rule: focused tests plus server typecheck, foreground, no full suite): `cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck`. Last verifier run: exit 0, 154 pass 0 fail, tsc clean (.harness/evidence/M63zu-T4-verifier.log). Do not re-run the real `check` (one live run only, .harness/evidence/M63zu/live-check.md).

### Review

Cycle 1 (2026-11-07): PASS, tier Top (opus, HIGHEST_TASK_TOP: T2 accepted at Top), diff 8a2a3b11..dc340d7e, no report (PASS), log .harness/evidence/M63zu-review.log. AC1-AC5 PASS; findings 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL (flaky short-timeout tests, recorded under Follow-ups). Reviewer validation: 4 focused files 153 pass 1 fail (known flaky timing test outside the diff, 3/3 pass alone); typecheck exit 0.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-07 from FR142/AC140 (owner: option 1). 5 criteria; shape OK (AC1 a real session through the driver's own command builder, AC3 through `start`).
- Pre-existing timing flake: e2e-driver.test.ts 'a session past its (short) time limit is killed and not finished' (ENOENT on sleep-pids) failed once in T3c verification, passed on rerun; outside this diff.
- `--state-dir` relative to server/ resolves against the repo root (T4's run landed one level up; copied in, stray removed). Consider documenting it or resolving against the working directory.
- A failed sign-in check in `start` also prints an 'alert sent / not sent via ...' line after the message (T3 addition beyond the packet).
- Review cycle 1 OPTIONAL: the old 300 ms time-limit test (e2e-driver.test.ts ~211-219) and the new 500 ms 'signInCheck past a short timeout' test read the fake's sleep-pids file before it may exist; wait for the file before the limit fires (limit >= 2000 ms) or tolerate its absence. Not implemented here.
