TASK M63zv-T2 — the driver wires the problem/fix updates: sessions write a plain phone_update, the driver reads it, sends it through the existing alert channel, and notes the outcome in the round log

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wiring across driver, session prompts and practice fixture; settled by driver/session tests".

Goal:
Task T1 (committed on this branch) added to server/scripts/e2e-driver-core.ts: `DiagnoseResult.update?: string`, `PlanFixResult.update?: string`, `DriverDeps.update?(text): Promise<{ ok: boolean; detail: string }>`, `RoundLogSink.note?(runId, kind: "problem" | "fix", outcome)`; and to server/scripts/e2e-round-log.ts `appendUpdateNote(path, runId, kind, outcome)`. Wire them into the real driver:

1. server/scripts/e2e-driver-sessions.ts — diagnose prompt: diagnosis.json gains a `"phone_update"` string: two to four plain sentences for the owner's phone on what went wrong and the likely cause; no file names, identifiers, acronyms or questions; it asks nothing. Plan-fix prompt: when a milestone is planned, fix-plan.json is `{"milestone": "<id>", "phone_update": "<two to four plain sentences: what will change and what it should solve; no file names, identifiers, acronyms or questions>"}` (keep the stop form unchanged). Find where fix-plan.json's milestone form is described in the plan-fix prompt (around lines 182-215) and extend it; keep every other line of the prompts unchanged.
2. server/scripts/e2e-driver.ts — `diagnose`: read `j.phone_update`; when it is a non-empty string, return it as `update` (trimmed); a missing/invalid phone_update must NOT make the step unfinished. `planFix`: same for the milestone form. Pass `update` into runLoop's deps: send via the same `sendAlert(text, alertTo ? { toFile: alertTo } : {})` call sendOwner uses, log `update sent / not sent via <channel>: <detail>` like sendOwner does, and return `{ ok: r.ok, detail: r.detail }`. Extend makeRoundLogSink (around lines 112-116) with `note(runId, kind, outcome)` calling appendUpdateNote on the round log path.
3. server/scripts/fixtures/e2e-driver-practice/claude — the fake diagnose session writes `"phone_update"` into diagnosis.json (e.g. "Practice: the test stopped at a step that did not finish. The likely cause is a planted practice failure.") and the fake plan-fix session writes `"phone_update"` into fix-plan.json with a milestone (e.g. "Practice: a small change will be made so that step finishes. It should make the test pass when it runs again."). Keep the fixture's style and executable bit; change nothing else in its behaviour (judgement counts, logs).

Relevant Requirements:
FR142 (4), (5); Edge Case "A problem or fix update fails to send: noted in the round log; the loop carries on"; AC140. (.harness/requirements.md 1700-1724, 2801-2809, 3159.) Milestone M63zv-AC1..AC3.

Acceptance Criteria:
- New tests in server/scripts/e2e-driver-sessions.test.ts: the diagnose prompt asks for phone_update in diagnosis.json; the plan-fix prompt asks for phone_update with a milestone; both say no questions.
- New tests in server/scripts/e2e-driver.test.ts (using the file's existing fake-claude/test patterns): diagnose returns `update` from diagnosis.json's phone_update; without phone_update it still finishes with `update` undefined; planFix likewise for fix-plan.json.
- The existing practice test file still passes unchanged.
- No existing test's assertions change.
- Tests command passes with 0 failures; strict tsc passes.

Relevant Files:
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts
- server/scripts/fixtures/e2e-driver-practice/claude
- server/scripts/e2e-driver-core.ts, server/scripts/e2e-round-log.ts, server/scripts/e2e-alert.ts (read only)

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts
- server/scripts/fixtures/e2e-driver-practice/claude

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Red, green, refactor.
- No password, key or token anywhere. Never run a real `claude`; never contact 127.0.0.1:7789; never push, commit, stash, or touch main.
- Foreground only; only the files in Tests; never the full suite. If a test leaves a background e2e-driver process, kill it and say so.
- Known pre-existing flake: e2e-driver.test.ts 'a session past its (short) time limit is killed and not finished' may fail once with ENOENT on sleep-pids; rerun once before treating it as a failure, and report it.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.ts scripts/e2e-round-log.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
