TASK — M63zzzzzzze T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: regex change inside an existing multi-pass clean-up plus a runResearch-level test with scripted model and web tools; one owner-permitted assertion flip)

Goal:
Make FR37 cleanReport (server/src/generations/research.ts ~line 380) treat a `^`-marked source number written as a markdown link — `[^n^](url)` / `[^n](url)`, grouped `[^1, 3^](url)`, ranges `[^1-3^](url)` — exactly like `[^n^]`: the `(url)` part dropped, the mark kept as plain `[n]` for a page read in this run, removed otherwise, with no stray `^n^` or URL left. Today the FR264 pre-pass skips it with `(?!\()` and the FR37 link rule then keeps the link text `^1^`. Prove it end to end through runResearch.

Relevant Requirements:
- FR265: .harness/requirements.md line 5829. AC264: .harness/requirements.md line 7873. FR264 (pre-pass built in M63zzzzzzzd), FR37.

Acceptance Criteria:
- M63zzzzzzze-AC2: A runResearch run with a scripted model and web tools whose written report cites `[^2^](https://x)` for a page read in that run and `[^7^](https://y)` for one not read ends with `[2]` kept as plain `[2]` (URL dropped) and the `[^7^](https://y)` removed with no stray `^7^` or URL; cleanReport cases for `[^n](url)`, grouped `[^1, 3^](url)` and a range `[^1-3^](url)` keep only read numbers as plain `[n]`; new tests fail at Baseline (red seen).
- M63zzzzzzze-AC3 (server part): `[1](url)` and `[docs](url)` behave as today under the FR37 link rule (text kept, URL dropped); `2^10` and a `[^1^](url)` inside a code span or code block are left as they are; FR264 `[^n^]` / `[^n]` cases and today's `[n]`, `[n, m]` and range cases behave as before. No prompt or model setting change.
- M63zzzzzzze-AC4 (server part): new test cases only; server typecheck and focused tests pass with counts.

Relevant Files:
- server/src/generations/research.ts (cleanReport ~380-~440, FR264 pre-pass ~383-391; callers inside runResearch)
- server/src/generations/researchFootnoteCite.test.ts (FR264 tests incl. scripted runResearch case; add FR265 cases here; guard test ~42-45)
- server/src/generations/research.test.ts (existing patterns — do not edit)

Files Allowed To Change:
- server/src/generations/research.ts (cleanReport only, plus a small helper next to it if needed)
- server/src/generations/researchFootnoteCite.test.ts (add new cases; plus the ONE permitted flip below)

Constraints:
- Only the `^`-marked form changes; `[1](url)` and `[docs](url)` keep today's FR37 behaviour exactly.
- Owner test permission (2026-12-04, verbatim "Flip just those (Recommended)"): the single existing test "does not convert a markdown link [^1^](url)" in researchFootnoteCite.test.ts (~42-45) MAY be flipped to expect the FR265 result on the SAME inputs (`"See [^1^](#anchor) now."` with read(1) and with read()) — i.e. the mark becomes `[1]` when 1 was read and is removed otherwise, with the `(#anchor)` dropped, after cleanReport's normal space tidy-up. Keep the inputs unchanged. No other existing assertion in any file may be changed, removed or loosened; if another one breaks, STOP and report it under Unresolved issues.
- Code (fenced or inline backticks) must stay untouched, as the FR264 pre-pass already guarantees.
- Red first: write the new tests (and the flip), run them, report the failing count BEFORE changing production code.
- No new dependencies. Never `git stash`, never commit. Do not restart or contact the live server. The full server suite is too large for the shell; run only the files listed below, in the foreground.

Tests:
cd server && bun test src/generations/researchFootnoteCite.test.ts src/generations/research.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (include the red run's failing count)
- Test result (pass/fail counts and exit status)
- Unresolved issues
