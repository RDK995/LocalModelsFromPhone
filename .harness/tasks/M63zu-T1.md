TASK M63zu-T1 — session environment adds the named sign-in setting USER, nothing else

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two-line change in one function with exact test assertions stated".

Goal:
Each headless Claude session the e2e driver starts gets USER (the only extra setting Claude's sign-in needs) on top of GIT_TERMINAL_PROMPT, PATH and HOME, through a named list, and never the whole environment.

Background (established by the orchestrator, 2026-11-07, by probe): `env -i GIT_TERMINAL_PROMPT=0 PATH=... HOME=... claude -p ...` answers "Not logged in"; adding `USER=$USER` makes the same command answer signed in (Claude Code on macOS finds the owner's existing login in the login Keychain by user name). Nothing secret is involved: USER is the account name only.

Relevant Requirements:
FR142 (1) in .harness/requirements.md (around lines 1700-1724): pass only the extra settings the sign-in needs, not the whole environment; no password, key or token written anywhere.

Acceptance Criteria:
- server/scripts/e2e-driver-sessions.ts exports `SESSION_SIGN_IN_ENV: readonly string[]` (frozen) equal to ["USER"], with a one-line comment saying why (Claude's sign-in finds the existing login by user name; no secret is passed).
- `sessionCommand` env = { GIT_TERMINAL_PROMPT: "0", PATH (if set), HOME (as today), USER } where USER = process.env.USER, falling back to os.userInfo().username when unset. Built by looping over SESSION_SIGN_IN_ENV for names present in process.env (USER keeps the userInfo fallback).
- The file header comment (around line 31, "Environment: only PATH and HOME are passed through ...") is updated to name USER too.
- Orchestrator decision (2026-11-07, after attempt 1): the existing test "passes only PATH and HOME through, with git terminal prompts off" (server/scripts/e2e-driver-sessions.test.ts ~line 137) encodes FR141's old environment clause, which FR142 (1) (agreed by the owner) explicitly amends, and M63zu-AC2 requires the settings test to show exactly the named addition. You MAY change exactly that one test: its title to "passes only PATH, HOME and the named sign-in setting USER through, with git terminal prompts off" and its expected list to ["GIT_TERMINAL_PROMPT", "HOME", "PATH", "USER"] (still an exact-set toEqual; the GIT_TERMINAL_PROMPT line unchanged). No other existing expect line may change.
- New tests in server/scripts/e2e-driver-sessions.test.ts (added beside the existing ones):
  1. with process.env.FAKE_SECRET_TOKEN="x", ANTHROPIC_API_KEY="y", CLAUDE_CODE_OAUTH_TOKEN="z" set for the test (restore after), `Object.keys(sessionCommand(...).env).sort()` equals ["GIT_TERMINAL_PROMPT","HOME","PATH","USER"] (PATH present in the test env);
  2. env.USER equals process.env.USER when set, and equals os.userInfo().username when process.env.USER is deleted for the test (restore after);
  3. SESSION_SIGN_IN_ENV equals ["USER"].
- Red first: write the tests, see them fail, then change the code.

Relevant Files:
- server/scripts/e2e-driver-sessions.ts (sessionCommand at ~lines 236-266)
- server/scripts/e2e-driver-sessions.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts

Constraints:
- Follow existing repository patterns (bun test, TypeScript).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken tests; no existing expect line may change.
- Never write any password, key or token value to any file; do not print the environment.
- Run tests in the foreground only, never in the background. No full suite.
- Do not run any real `claude` session.

Tests:
cd server && bun test scripts/e2e-driver-sessions.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 1 (Cheap, haiku): implemented SESSION_SIGN_IN_ENV, the USER fallback, the header comment and the three new tests (that work is still in the working tree, uncommitted; keep it if it meets this packet, re-check it rather than trusting this note). Result BLOCKED: the existing exact-key-set test at ~line 137 failed in 4 cases (diagnose, plan-fix, build, review) because the packet forbade editing it. Now authorised above; make only that edit, then run the Tests command and return PASS only if it exits 0.
