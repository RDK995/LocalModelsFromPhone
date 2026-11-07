TASK M63zu-T3 — `start` runs one very short signed-in check session first; a `check` command runs it alone

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new check step through the existing command builder plus start gating and a CLI command".

Goal:
Before the loop starts, `bun run scripts/e2e-driver.ts start ...` runs one very short Claude check session built by the driver's own command builder with the same environment as every step. If it is not signed in (or out of usage), the loop does not start: no detached `run`, no driver.pid, no step; the terminal prints the plain message and the phone alert says the same; exit status non-zero. A new `check` command runs only this check session and prints its result, so the sign-in can be proven live without starting the loop.

Relevant Requirements:
FR142 (2) (.harness/requirements.md ~lines 1700-1724); AC140.

Context from earlier tasks (already committed on this branch):
- T1: sessionCommand's env is GIT_TERMINAL_PROMPT, PATH, HOME plus SESSION_SIGN_IN_ENV (["USER"]).
- T2: classifySessionAnswer(output) in e2e-driver-sessions.ts -> ok | signed-out | out-of-usage(resetAt?); core StopKinds "signed-out"/"out-of-usage" with alertText containing "sign in to Claude again" / "out of usage".

Acceptance Criteria:
- e2e-driver-sessions.ts: SessionStep gains "check". sessionPrompt("check", ctx) is a tiny prompt (e.g. reply with the single word ok; use no tools). sessionCommand("check", ...) uses the same builder path and same env as other steps, adds `--max-turns 1`, name `e2e-check-<runId or "session">`. SESSION_TIME_LIMITS_MS.check = 120000. expectedOutputs("check") = []. No existing step's command changes.
- e2e-driver.ts exports `signInCheck(opts: { claudeBin?: string; repoRoot: string; stateDir: string; timeoutMs?: number }): Promise<{ ok: true } | { ok: false; kind: "signed-out" | "out-of-usage" | "failed"; resetAt?: string; message: string }>` that spawns sessionCommand("check") with its cmd/args/cwd/env, waits (time limit), classifies the output with classifySessionAnswer. A run that exits 0 and classifies ok is ok; signed-out/out-of-usage map to their kinds with message = alertText of that kind; anything else (non-zero exit, timeout, could not start) -> kind "failed" with a short plain message. The command line written to commands.log must not include the environment (log like the existing session logLine).
- `start`: after the "already running" check and before spawning `run`, calls signInCheck (with --claude-bin and --repo-root honoured). If not ok: print the message to the terminal, send the same text as the alert (honouring --alert-to-file exactly as `run` does via sendAlert), write no driver.pid, spawn nothing, return 1.
- New `check` command in the handlers map and usage text: runs signInCheck, prints `signed in` and exits 0 when ok, else prints the message and exits 1. Sends no alert. Document it in the header comment.
- Tests (red first), added beside existing ones in server/scripts/e2e-driver.test.ts ("start, status, stop" describe) and e2e-driver-sessions.test.ts; no existing expect line changed. Existing `start` tests using fakeClaude("exit 0") still pass only if a fake that prints nothing and exits 0 counts as ok — it does (exit 0 + classify ok); keep it that way.
  - `start` with a fake claude printing `{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}` and exiting 1, plus --alert-to-file: exit status 1, stdout holds "sign in to Claude again", alert file holds the same text, no driver.pid in the state dir, no steps/ build log written, the fake was called exactly once.
  - `start` with a fake signed-in check (prints a success JSON with result "ok", exit 0): driver starts as today (existing behaviour), and the fake's first call received `--max-turns 1` and the check prompt.
  - `check` with the signed-out fake: exit 1, prints the message; with the ok fake: exit 0, prints "signed in".
  - sessions test: sessionCommand("check") env keys equal those of sessionCommand("build") for the same context; args contain "--max-turns" "1".

Relevant Files:
- server/scripts/e2e-driver.ts (start ~line 442, run ~469 for how sendAlert/--alert-to-file are used, handlers ~596, createSteps.runChild ~169 for spawn pattern)
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-alert.ts (read only)
- server/scripts/e2e-driver.test.ts, server/scripts/e2e-driver-sessions.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-sessions.test.ts
- server/scripts/e2e-driver-core.ts (only if a type needs exporting)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests; no existing expect line may change.
- Never write a password, key or token anywhere; never print or log the environment.
- Never run a real `claude` session (tests use --claude-bin fakes); never contact 127.0.0.1:7789; never push; never touch main.
- Run tests in the foreground only, these files only; no full suite.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Note added after T2 (orchestrator): T2 committed classifySessionAnswer(output, opts?: { exitCode?: number | null }) — a hard stop only when JSON is_error is true, the exit code is non-zero/null, or the output is not JSON. signInCheck must pass `{ exitCode }` so a successful check that merely quotes the phrases is not misread.

Note after T3 Mid attempt 3 (orchestrator): the implementation met the criteria but the Tests command's practice test failed 7 cases because the practice fixture (server/scripts/fixtures/e2e-driver-practice/claude) does not answer the new check prompt and was not in Files Allowed To Change — a packet scope defect, not an implementation failure. Split out as T3b (.harness/tasks/M63zu-T3b.md); T3 and T3b are verified together against this Tests command.
