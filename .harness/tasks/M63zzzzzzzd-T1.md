TASK — M63zzzzzzzd T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: inline-parser regex change with several edge cases — code spans, links, adjacency — that must not disturb existing citation behaviour)

Goal:
In the app's markdown (mobile/src/ui/markdown.ts), make footnote-style source numbers `[^1^]`, `[^1]`, adjacent `[^1^][^2^]` (each its own citation) and grouped `[^1, 3^]` parse exactly as `[1]` / `[1, 3]` do today (same cite inlines), so MarkdownText shows the FR31 source link when the number matches a saved source and plain `[n]` text (no `^`) when it does not. Display-time only.

Relevant Requirements:
- FR264: .harness/requirements.md line 5825. AC263: .harness/requirements.md line 7868.
- FR31 numbered citations (existing behaviour of CITE_BRACKET / CITE_LENTICULAR).

Acceptance Criteria:
- M63zzzzzzzd-AC1: The app's markdown treats `[^1^]`, `[^1]`, `[^1^][^2^]` (each its own citation) and `[^1, 3^]` exactly as `[1]` / `[1, 3]`: parseMarkdown gives the same cite inlines, and the MarkdownText render shows the FR31 source link when the number matches a saved source and plain `[n]` text with no `^` when it does not; new tests fail at Baseline (red seen).
- M63zzzzzzzd-AC3 (app part): `2^10`, a `^` inside a code span or code block, and a markdown link `[^1^](url)` are left as they are; today's `[n]`, `[n, m]` and `【n】` cases behave as before.
- M63zzzzzzzd-AC4 (app part): new test file only; existing tests' assertions unchanged; app typecheck and focused tests pass with counts.

Relevant Files:
- mobile/src/ui/markdown.ts (CITE_BRACKET ~line 33; parseInline ~line 204 picks CITE_BRACKET when char is "[")
- mobile/src/ui/MarkdownText.tsx (renders cite inlines; how unmatched numbers render)
- mobile/src/ui/markdown.test.ts (describe "numbered citations (FR31, M10c4-T5)" ~line 494 — pattern only, do not edit)
- mobile/src/ui/markdownText.test.ts (render test pattern — do not edit)

Files Allowed To Change:
- mobile/src/ui/markdownFootnoteCite.test.ts (new — all new cases here, both parseMarkdown and MarkdownText render cases)
- mobile/src/ui/markdown.ts
- mobile/src/ui/MarkdownText.tsx (only if the render of an unmatched number would otherwise show `^`)

Constraints:
- Red first: write the tests, run them, and report the failing count BEFORE changing production code (red seen).
- Tests must compare footnote forms against the equivalent `[n]` form (e.g. parseMarkdown("a[^1^]") deep-equals the structure of parseMarkdown("a[1]")).
- Do not edit any existing test file or assertion. If an existing test breaks, stop and report it under Unresolved issues instead of changing it.
- No prompt, model, server or shared/ change. No new dependencies. Never `git stash`, never commit.

Tests:
cd mobile && bun test src/ui/markdownFootnoteCite.test.ts src/ui/markdown.test.ts src/ui/markdownText.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (include the red run's failing count)
- Test result (pass/fail counts and exit status)
- Unresolved issues
