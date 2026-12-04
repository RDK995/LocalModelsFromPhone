TASK — M63zzzzzzzd T1b (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: tests written from assertions this packet states; no production change)

Goal:
T1 changed mobile/src/ui/markdown.ts so footnote citations parse like `[n]`, but its new test file has no MarkdownText render-path cases. bun cannot render React Native, so this project asserts MarkdownText wiring on its source text (see mobile/src/ui/markdownText.test.ts header). Add the AC1 render-path cases to the existing new file mobile/src/ui/markdownFootnoteCite.test.ts.

Relevant Requirements:
- FR264 (.harness/requirements.md line 5825), AC263 (line 7868), FR31.

Acceptance Criteria:
- M63zzzzzzzd-AC1 (render part): the MarkdownText render shows the FR31 source link when the number matches a saved source and plain `[n]` text with no `^` when it does not.

Add a `describe("MarkdownText render path for footnote citations (FR264)")` block with:
1. A source-text check on mobile/src/ui/MarkdownText.tsx (read it with readFileSync as markdownText.test.ts does) that its `case "cite"` maps `node.numbers` through `presentCitation(n, ctx.sources)`, renders `<SourceLogo` for presented items of kind "source", and returns `node.raw` otherwise (both the non-source path and the no-iconCache/onOpenSource path).
2. For each of `"[^1^]"`, `"[^1]"`, `"[^1, 3^]"` and `"[^1^][^2^]"`: parseInline gives cite node(s) whose `numbers` passed to presentCitation with a sources list containing sources numbered 1, 2 and 3 (build it the way existing tests in mobile/src/ui/markdown.test.ts or the presentCitation tests do — find presentCitation's signature and source type in mobile/src/ui/markdown.ts or wherever it is exported) give kind "source" for every number with that source's url; and with an empty sources list give a non-"source" kind, while the node's `raw` equals the plain form (`"[1]"`, `"[1]"`, `"[1, 3]"`, and `"[1]"`/`"[2]"`) and contains no `^`.

Relevant Files:
- mobile/src/ui/markdownFootnoteCite.test.ts (created by T1; add a block, do not change its existing cases)
- mobile/src/ui/MarkdownText.tsx (~lines 55-73, cite case — read only)
- mobile/src/ui/markdownText.test.ts (source-text check pattern — read only)
- mobile/src/ui/markdown.ts (presentCitation, parseInline — read only)

Files Allowed To Change:
- mobile/src/ui/markdownFootnoteCite.test.ts

Constraints:
- Test file only; no production change. Do not edit or remove any existing test case. Never `git stash`, never commit.
- The new cases are expected to PASS now (T1's production change is in the working tree); report that.

Tests:
cd mobile && bun test src/ui/markdownFootnoteCite.test.ts src/ui/markdown.test.ts src/ui/markdownText.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
