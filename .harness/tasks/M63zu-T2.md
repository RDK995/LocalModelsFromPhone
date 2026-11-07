TASK M63zu-T2 — a step session that answers "not signed in" or "usage limit reached" stops the loop at once with the plain alert

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new classifier plus two stop kinds threaded through createSteps and runLoop".

Goal:
When any judgement step's Claude session (diagnose, plan-fix, build, review) reports it is not signed in, or that the Claude plan's usage limit is reached, the driver's loop stops at once — no second try — and the alert says in plain words "sign in to Claude again", or "out of usage" with the reset time when the session gave one. A usage-limit stop never resumes by itself.

Relevant Requirements:
FR142 (3) and Edge Cases (.harness/requirements.md ~lines 1700-1724 and ~3150-3158); AC140.

Acceptance Criteria:
- server/scripts/e2e-driver-sessions.ts exports `classifySessionAnswer(output: string): { kind: "ok" } | { kind: "signed-out" } | { kind: "out-of-usage"; resetAt?: string }`. Works on the raw session output (normally Claude's `--output-format json` object, whose `result` string carries the message; also plain text). Signed-out when the text matches, case-insensitive, any of: "Not logged in", "Please run /login", "Invalid API key", "OAuth token has expired", "authentication_error". Out-of-usage when it matches "usage limit reached", "hit your limit", or "limit reached" together with "resets"/"reset". resetAt: from "...limit reached|<unix seconds>" give the ISO-8601 time; from "resets <text>" give the text up to the end of the sentence/line (e.g. "resets 5pm (Europe/London)" -> "5pm (Europe/London)"); otherwise absent. Signed-out wins if both match. Anything else is "ok".
- server/scripts/e2e-driver-core.ts: StopKind gains "signed-out" and "out-of-usage"; alertText for them:
  - signed-out: plain words that the loop stopped because Claude on the Mac is not signed in, and asking the owner to sign in to Claude again then tell the driver to start again. Must contain the exact phrase "sign in to Claude again".
  - out-of-usage: plain words that the loop stopped because the Claude plan is out of usage, it will not restart by itself, with " It resets <resetAt>." when known; must contain the exact phrase "out of usage".
  AlertDetail gains `resetAt?: string`.
- StepResult gains `hardStop?: { kind: "signed-out" | "out-of-usage"; resetAt?: string }` (do NOT reuse PlanFixResult's existing `stop` field). In runLoop's `attempt`, after the round-log step entry, a result with hardStop throws a StopSignal of that kind immediately (no second attempt), with the step name and resetAt in the detail; the loop then ends through the existing finish path (round log ended, one alert sent).
- server/scripts/e2e-driver.ts createSteps: `session()` classifies the session's output (r.output) before the exit-code check and returns the hard stop to the step functions so every judgement step (diagnose, planFix, build, review) returns `{ finished: false, reason, hardStop }`. Keep session()'s other behaviour unchanged.
- Tests (red first), added beside existing ones, no existing expect line changed:
  - sessions test: classifySessionAnswer for a JSON `{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}` -> signed-out; `{"is_error":true,"result":"Claude AI usage limit reached|1762531200"}` -> out-of-usage with resetAt "2025-11-07T16:00:00.000Z"; "You've hit your limit · resets 5pm (Europe/London)" -> out-of-usage resetAt "5pm (Europe/London)"; a normal success JSON -> ok; "usage limit reached" with no time -> out-of-usage, resetAt undefined.
  - core test: with fake steps where build returns hardStop signed-out on its first call, runLoop ends kind "signed-out", build was called exactly once, alertText contains "sign in to Claude again", alert sent once; same for out-of-usage with resetAt "5pm" -> alert contains "out of usage" and "5pm".
  - driver test (server/scripts/e2e-driver.test.ts, through the real `run` command path the existing "run: stops and errors reach the owner" tests use, with `--claude-bin` a fake claude script and `--alert-to-file`): a fake session that prints `{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}` and exits 1 -> the run ends after ONE session call (count calls in a file), outcome kind signed-out, the alert file holds "sign in to Claude again"; a fake that prints a usage-limit answer with "resets 5pm" -> one call, kind out-of-usage, alert holds "out of usage" and "5pm", and the driver process has exited (no waiting/resume). Use the existing helpers (fakeClaude, baseOpts, runDriver) and choose the start point the existing tests use to reach a judgement session.
- Check server/scripts/e2e-driver-practice.ts / its test still compile and pass (the StopKind union is exhaustive in switches).

Relevant Files:
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-core.ts, server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-sessions.test.ts, e2e-driver-core.test.ts, e2e-driver.test.ts, e2e-driver-practice.ts, e2e-driver-practice.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-sessions.test.ts
- server/scripts/e2e-driver-core.test.ts
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-practice.ts (only if the new StopKinds need handling there)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests; no existing expect line may change.
- Never write a password, key or token anywhere; do not print or log the environment.
- Never run a real `claude` session; never contact 127.0.0.1:7789; never push; never touch main.
- Run tests in the foreground only (never background), these files only; no full suite.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
