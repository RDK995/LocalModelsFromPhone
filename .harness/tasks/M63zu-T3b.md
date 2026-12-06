TASK M63zu-T3b — the practice fake claude answers the new sign-in check prompt

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one fixture branch with a stated input and output; settled by the practice test".

Goal:
T3 (uncommitted in the working tree on this branch; do not change it) made `start` run a very short sign-in check session first, with the prompt "Reply with the single word ok. Use no tools." (see sessionPrompt("check") in server/scripts/e2e-driver-sessions.ts). The practice fixture's fake claude exits 1 with "practice: unknown step" for that prompt, so `start` refuses to launch and 7 tests in server/scripts/e2e-driver-practice.test.ts fail. Make the fixture answer the check prompt as signed in.

Relevant Requirements:
FR142 (2); AC140 (.harness/requirements.md). Milestone M63zu-AC3.

Acceptance Criteria:
- In server/scripts/fixtures/e2e-driver-practice/claude, the check prompt is recognised (e.g. in stepOf, match "Reply with the single word ok") before the "unknown step" path; that branch prints `{"type":"result","is_error":false,"result":"ok"}` and exits 0.
- The check branch writes nothing to practice-claude.log or any other practice record, so existing judgement counts and step-order expectations are unchanged.
- No existing behaviour of the fixture for other prompts changes. No test file changes.
- The Tests command below passes with 0 failures and typecheck is clean.

Relevant Files:
- server/scripts/fixtures/e2e-driver-practice/claude
- server/scripts/e2e-driver-practice.test.ts (read only)
- server/scripts/e2e-driver-sessions.ts (read only, for the exact check prompt)

Files Allowed To Change:
- server/scripts/fixtures/e2e-driver-practice/claude

Constraints:
- Keep the fixture's existing style and its executable bit. No new dependencies.
- Do not weaken tests; change no test file. Do not modify T3's uncommitted changes.
- Never run a real `claude`; never contact 127.0.0.1:7789; never push, commit, stash or touch main.
- Foreground only; these files only; no full suite. If a practice run leaves a background e2e-driver process, kill it and say so.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
