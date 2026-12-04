TASK — M63zzzzzzze T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: regex change in an existing inline markdown parser plus render tests; one owner-permitted assertion flip)

Goal:
In the app's markdown (mobile/src/ui/markdown.ts), make a `^`-marked source number written as a markdown link — `[^1^](https://x)`, `[^1](https://x)`, grouped `[^1, 3^](https://x)` — parse exactly like `[1]` / `[1, 3]`: the same cite inline(s) (raw normalised as FR264 does, so no `^` shows) and the `(url)` part consumed and ignored (no link node, no URL text). MarkdownText then shows the FR31 source link when the number matches a saved source, otherwise plain `[n]` with no `^` and no link to the URL.

Relevant Requirements:
- FR265: .harness/requirements.md line 5829. AC264: .harness/requirements.md line 7873. FR264 (the `[^n^]` form, already built in M63zzzzzzzd), FR31.

Acceptance Criteria:
- M63zzzzzzze-AC1: The app's markdown treats `[^1^](https://x)`, `[^1](https://x)` and `[^1, 3^](https://x)` exactly as `[1]` / `[1, 3]`: parseMarkdown gives the same cite inlines (no link node to the URL), and the MarkdownText render shows the FR31 source link when the number matches a saved source and plain `[n]` text with no `^` and no link to the URL when it does not; new tests fail at Baseline (red seen).
- M63zzzzzzze-AC3 (app part): `[1](url)` and `[docs](url)` stay ordinary links; `2^10` and a `[^1^](url)` inside a code span or code block are left as they are; the FR264 `[^n^]` / `[^n]` cases and today's `[n]`, `[n, m]`, `【n】` cases behave as before.
- M63zzzzzzze-AC4 (app part): new test cases only; app typecheck and focused tests pass with counts.

Relevant Files:
- mobile/src/ui/markdown.ts (CITE_BRACKET ~line 34 has `(?!\()` look-ahead; parseInline uses it when char is "[")
- mobile/src/ui/MarkdownText.tsx (renders cite inlines; read only unless a change is truly needed)
- mobile/src/ui/markdownFootnoteCite.test.ts (FR264 tests; add FR265 cases here; guard test at ~65-69)
- mobile/src/ui/markdown.test.ts, mobile/src/ui/markdownText.test.ts (existing patterns — do not edit)

Files Allowed To Change:
- mobile/src/ui/markdown.ts
- mobile/src/ui/markdownFootnoteCite.test.ts (add new cases; plus the ONE permitted flip below)
- mobile/src/ui/MarkdownText.tsx (only if strictly needed)

Constraints:
- Only the `^`-marked form changes. `[1](url)` (no `^`) must still be a link, as today.
- Owner test permission (2026-12-04, verbatim "Flip just those (Recommended)"): the single existing test "markdown link [^1^](url) is not a citation" in markdownFootnoteCite.test.ts (~65-69) MAY be flipped to expect the FR265 result on the SAME input `[^1^](https://example.com)` (cite present, no link node). Keep the input unchanged. No other existing assertion in any file may be changed, removed or loosened; if another one breaks, STOP and report it under Unresolved issues.
- Red first: write the new tests (and the flip), run them, report the failing count BEFORE changing production code.
- No new dependencies. Never `git stash`, never commit. Do not touch the server or the live server.

Tests:
cd mobile && bun test src/ui/markdownFootnoteCite.test.ts src/ui/markdown.test.ts src/ui/markdownText.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (include the red run's failing count)
- Test result (pass/fail counts and exit status)
- Unresolved issues
