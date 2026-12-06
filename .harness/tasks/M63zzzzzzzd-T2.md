TASK — M63zzzzzzzd T2 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: regex change inside an existing multi-pass clean-up plus a runResearch-level test with scripted model and web tools)

Goal:
Make FR37 cleanReport (server/src/generations/research.ts ~line 381) treat footnote-style source numbers `[^n^]` / `[^n]` — single, grouped `[^1, 3^]`, and ranges `[^1-3^]` / `[^1–3^]` — exactly like the `[n]` forms: kept as plain `[n]` (no `^`) for a page read in this run, removed otherwise. Prove it end to end through runResearch.

Relevant Requirements:
- FR264: .harness/requirements.md line 5825. AC263: .harness/requirements.md line 7868. FR37 cleanReport.

Acceptance Criteria:
- M63zzzzzzzd-AC2: A runResearch run with a scripted model and web tools whose written report cites `[^2^]` for a page read in that run and `[^7^]` for one not read ends with `[2]` kept as plain `[2]` and the `[^7^]` removed; cleanReport cases for `[^n]`, grouped `[^1, 3^]` and a range `[^1-3^]` keep only read numbers as plain `[n]`; new tests fail at Baseline (red seen).
- M63zzzzzzzd-AC3 (server part): in cleanReport, `2^10`, a `^` inside a code span or code block, and a markdown link `[^1^](url)` are left as they are (footnote conversion must not touch them); today's `[n]`, `[n, m]` and range cases behave as before.
- M63zzzzzzzd-AC4 (server part): new test file only; existing tests' assertions unchanged; server typecheck and focused tests pass with counts.

Relevant Files:
- server/src/generations/research.ts (cleanReport ~381-~420; callers ~1213, ~1217 inside runResearch)
- server/src/generations/research.test.ts (existing cleanReport and runResearch tests incl. "removes citations to grouped/ranged brackets..." ~554 and scripted-model runResearch tests — pattern only, do not edit)

Files Allowed To Change:
- server/src/generations/researchFootnoteCite.test.ts (new — all new cases here)
- server/src/generations/research.ts (cleanReport only, plus a small helper next to it if needed)

Constraints:
- Red first: write the tests, run them, and report the failing count BEFORE changing production code (red seen).
- For code spans/blocks: footnote conversion must not alter text inside backtick code; whatever cleanReport does today to plain `[n]` inside code is unchanged (do not add or remove behaviour there beyond the footnote case).
- Do not edit any existing test file or assertion; if one breaks, stop and report it under Unresolved issues.
- No prompt or model setting change. Do not restart or contact the live server. No new dependencies. Never `git stash`, never commit.
- Full server suite is too large for the shell; run only the files listed below.

Tests:
cd server && bun test src/generations/researchFootnoteCite.test.ts src/generations/research.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (include the red run's failing count)
- Test result (pass/fail counts and exit status)
- Unresolved issues
