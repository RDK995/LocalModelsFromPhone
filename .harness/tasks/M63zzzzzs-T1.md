TASK M63zzzzzs-T1   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK - one comparison branch in one step, one meaning sentence, one new test with stated cases)

Read first: .harness/tasks/_M63zzzzzs-rules.txt (session rules, test groups).

Goal:
FR235 (1)+(2): the TypeScript check-menu step `the page has an element {string} with the attribute {string} set to {string}` compares the "class" attribute as a set of class names (any order, repeats and extra spaces ignored; a missing or extra name fails). Every other attribute keeps its exact match. Built red -> green -> refactor.

Relevant Requirements:
FR235 and AC234 in .harness/requirements.md (grep -n 'FR235' / 'AC234'; read the full bullets). Milestone M63zzzzzs ### Outcome and ### Acceptance Criteria in .harness/milestones.md (grep -n '^## M63zzzzzs').

Exact behaviour:
1. server/check-menu/typescript/ken-menu.steps.ts, the attribute step (~297-316): after the FR187 BOOLEAN_ATTRIBUTES branch and before the final exact-match assert, when `name === "class"`: split `text` and each element's value (undefined -> no match) on /\s+/, dropping empty strings; pass when some element's SET of class names equals the expected SET (same set size and every expected name present). Failure: the same assert message form as today: `${stepText}: no "${tag}" element has it (found: ${JSON.stringify(values)})`. Then return. All other attributes: unchanged `values.some((v) => v === text)`.
2. server/src/jobs/checkMenu.ts (~165) meaning of that entry: append one sentence saying that for "class" the same class names in any order count (for example: ` For "class", the same class names in any order count.`). The existing sentences, the phrase, the blanks and the example stay byte-identical. Grep the repo (server/, excluding node_modules) for the old meaning text to make sure no other copy must match; if one must, report it rather than guessing.
3. New test server/src/jobs/checkMenuClassAttr.test.ts, driving cucumber on the step file exactly as server/src/jobs/checkMenuPage.test.ts does (copy its harness approach; read-only for that file). Cases:
   - page with `<div class="flex min-h-screen items-center justify-center">` passes `Then the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"` (run 2026-11-15T09-18-52-186Z-se8wof's shape);
   - passes `"  justify-center  flex min-h-screen items-center "` (extra spaces);
   - fails `"min-h-screen flex items-center"` (one missing);
   - fails `"min-h-screen flex items-center justify-center p-4"` (one added);
   - an `input` with `type="text"` (or similar) set to a reordered or near value (e.g. `"text "` or ` text` / another value) still fails: exact match for non-class attributes; and set to the exact value passes;
   - a boolean attribute case still behaves per FR187 (e.g. `disabled` "true" passes when present);
   - the checkMenu.ts entry's meaning (import from checkMenu.ts as other tests do) contains the any-order wording and still contains its old first sentence.
   Show the class-order case failing before the step change (red evidence: failing test names).
4. The Python menu (server/check-menu/python/ken_menu_steps.py or wherever it is) has no attribute step: do not touch it.

Relevant Files:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenu.ts (~165)
- server/src/jobs/checkMenuPage.test.ts, server/src/jobs/checkMenuBooleanAttr.test.ts (patterns; read only)

Files Allowed To Change:
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuClassAttr.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Existing test files are not edited at all. All session rules apply.
- No other prompt, schema or menu entry changed.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuClassAttr.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPlainPage.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (new tests failing before the change: failing test names)
- Setup-only edits to existing tests (should be none)
- Interpretations made
- Unresolved issues
