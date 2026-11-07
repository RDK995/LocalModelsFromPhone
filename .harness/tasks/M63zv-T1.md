TASK M63zv-T1 — the loop core sends an information-only problem update after a diagnosis and a fix update after a plan, and notes each in the round log; a failed send never stops the loop

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new behaviour in the loop state machine plus a round-log writer, settled by unit tests".

Goal:
FR142 (4)-(5) amend FR141 (4) (phone only at stops). Add to the driver core (server/scripts/e2e-driver-core.ts, pure, deps injected) and the round-log writer (server/scripts/e2e-round-log.ts):

Interface (later tasks depend on these exact names):
- `DiagnoseResult.update?: string` — plain sentences from the diagnosis session for the owner's phone (what went wrong, likely cause).
- `PlanFixResult.update?: string` — plain sentences from the plan-fix session (what will change, what it should solve).
- `DriverDeps.update?(text: string): Promise<{ ok: boolean; detail: string }>` — sends one information-only phone update. Optional: when absent, no update is sent and nothing is noted.
- `RoundLogSink.note?(runId: string, kind: "problem" | "fix", outcome: string): Promise<void>` — optional on the sink.
- `export type UpdateKind = "problem" | "fix"` if convenient.
- e2e-round-log.ts: `export function appendUpdateNote(path: string, runId: string, kind: "problem" | "fix", outcome: string): boolean` writing the line `- Phone update (<kind>): <oneLine(outcome)>` on that run's entry via the existing appendEntryLine (same pattern as appendStepNote). It must NOT start with `- Step:` or `- Result:` (the practice run parses those as steps).

Behaviour in runLoop:
- Problem update: after the diagnose attempt finishes and its diagnosis path is recorded (`roundLog.set(runId, { diagnosis })`), and BEFORE the no-fix / real-server-busy / round-limit stop checks, send the problem update. Text = the session's `diag.update` trimmed and clipped to at most 600 characters (reuse the file's clip helper); when it is missing or blank use a plain fallback such as `A test failed: <feature> (round <n>). The cause is written up in the round log.` (no question, no identifiers beyond the feature name already used in alerts).
- Fix update: after a plan with a milestone is recorded (`roundLog.set(runId, { milestone })`) and before buildAndReview, send the fix update. Text = `plan.update` trimmed/clipped, or a plain fallback such as `A fix for <feature> has been planned and is being built now. The same test runs again once it is done.` No fix update when the plan returned a stop.
- Sending: call `deps.update(text)` inside try/catch. Outcome noted with `roundLog.note(runId, kind, ...)`: `sent: <text>` when ok; `not sent: <detail or error message>` when ok is false or it threw. Also `deps.log(...)` one line when not sent. The note call is itself wrapped in try/catch (log on failure). Neither the send nor the note can throw out of runLoop, change the StopKind, pause, or count as a step attempt; the loop goes straight on.
- Updates do not go through `deps.alert` and do not change any existing stop alert text or the one-alert-at-stop behaviour.

Relevant Requirements:
FR142 (4), (5); Edge Case "A problem or fix update fails to send: noted in the round log; the loop carries on (FR142)"; AC140; FR141 (4). (.harness/requirements.md lines 1700-1724, 2801-2809, 3159.) Milestone criteria M63zv-AC1..AC3 (unit-level part).

Acceptance Criteria:
- New unit tests in server/scripts/e2e-driver-core.test.ts (fake steps, fake sink, fake update) show: (a) in a run-fail -> diagnose -> plan-fix -> build(DONE) -> restart -> pass... sequence, update is called exactly twice, first with the diagnosis's update text (kind problem), then with the plan's update text (kind fix), in that order relative to the steps (problem after diagnose and before plan-fix; fix after plan-fix and before build), and the loop reaches the same outcome it reaches without updates; (b) missing update text uses the fallback (non-empty, contains no "?"); (c) an update returning ok:false and one that throws are each noted as `not sent: ...` via sink.note, and the loop still reaches the same outcome; (d) a no-fix diagnosis still sends the problem update, then stops no-fix with its usual alert; (e) a plan that returns a stop sends no fix update; (f) with no `update` dep the loop behaves exactly as before.
- New unit test(s) in server/scripts/e2e-round-log.test.ts show appendUpdateNote writes `- Phone update (problem): ...` on the right run's entry and returns false for an unknown run.
- No existing test's assertions change (add tests beside them; you may add fields to fakes only if strictly needed for typing).
- Tests command passes with 0 failures; strict tsc command passes.

Relevant Files:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-round-log.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-core.ts
- server/scripts/e2e-driver-core.test.ts
- server/scripts/e2e-round-log.ts
- server/scripts/e2e-round-log.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red, green, refactor: write the failing tests first.
- Do NOT wire e2e-driver.ts, e2e-driver-sessions.ts or the practice fixtures — that is the next task.
- Never run a real `claude`; never contact 127.0.0.1:7789; never push, commit, stash, or touch main.
- Run tests in the foreground only, only the files below; never the full suite, never backgrounded.

Tests:
cd server && bun test scripts/e2e-driver-core.test.ts scripts/e2e-round-log.test.ts && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-round-log.ts scripts/e2e-round-log.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
