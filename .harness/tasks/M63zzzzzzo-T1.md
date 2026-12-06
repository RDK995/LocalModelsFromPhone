TASK (M63zzzzzzo T1, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a new menu entry plus its step definition and a new cucumber-run test built from the existing pattern; ordinary implementation, not mechanical because the step definition's pass/fail semantics must be written and proven)

Read first: .harness/tasks/_M63zzzzzzo-rules.txt (standing constraints; breaking one is a failed attempt).

Goal:
Add the TypeScript menu step `Then the page has no element {string} with the attribute {string}` (blanks: tag, attribute) as the LAST entry of TYPESCRIPT_MENU in server/src/jobs/checkMenu.ts, define it once in server/check-menu/typescript/ken-menu.steps.ts, and prove its behaviour by running it through cucumber in a new test file.

Relevant Requirements:
FR252 (1) and (3) — .harness/requirements.md lines 5450-5491 (read them). AC251 — lines 7463-7468.
Diagnosis of the real failure: .harness/evidence/e2e/2026-11-18T03-41-08-382Z-zwi331/diagnosis.md

Acceptance Criteria (verbatim from the milestone):
- M63zzzzzzo-AC1: New absence step: TYPESCRIPT_MENU has `Then the page has no element {string} with the attribute {string}` after the first 14 entries, defined once in ken-menu.steps.ts; run through cucumber it passes on a page whose "input" has no placeholder, and fails with a plain message on an input that has a placeholder (found values shown) and on a page with no "input" (AC251, FR252 (1), (3)).

Required design (decided; do not choose a different form):
- In server/src/jobs/checkMenu.ts append, after the last current TYPESCRIPT_MENU entry ("the element {string} has the text {string}", ~line 287) and before the closing `];`, exactly:
  {
    keyword: "Then",
    phrase: "the page has no element {string} with the attribute {string}",
    meaning: "The rendered or read page has at least one element with this tag, and none of them has this attribute (whatever its value).",
    example: 'the page has no element "input" with the attribute "placeholder"',
    blanks: ["tag", "attribute"],
  },
  Export a constant for the phrase next to BOOLEAN_ATTR_PHRASE (~line 688): `export const ABSENT_ATTR_PHRASE = "the page has no element {string} with the attribute {string}";` (T2 uses it). Do not change any other entry, the Python menu, or BOOLEAN_ATTR_PHRASE.
- In server/check-menu/typescript/ken-menu.steps.ts add, directly after the existing `Then("the page has an element {string} with the attribute {string} set to {string}", ...)` block (which must stay byte-for-byte unchanged):
  Then("the page has no element {string} with the attribute {string}", step, (tag: string, attribute: string) => {
    const stepText = `the page has no element "${tag}" with the attribute "${attribute}"`;
    const html = pageNow(stepText);
    const elements = elementsOf(html, tag);
    assert.ok(elements.length > 0, `${stepText}: the page has no "${tag}" element`);
    const name = attribute.toLowerCase();
    const values = elements.map((e) => attributesOf(e.attributes).get(name));
    assert.ok(values.every((v) => v === undefined), `${stepText}: a "${tag}" element has it (found: ${JSON.stringify(values)})`);
  });
  with a one-line comment `// FR252 (1): no element with this tag carries the attribute, whatever its value; works for any attribute name.`
- New test file server/src/jobs/checkMenuAbsentAttr.test.ts, built on the pattern of server/src/jobs/checkMenuBooleanAttr.test.ts (createProject fixture, menuStepFileContent("typescript") written to MENU_STEP_FILE, react/react-dom symlinks, a cucumber() helper spawning `bun --bun node_modules/.bin/cucumber-js features/job.feature`). Fixture components: an input WITHOUT placeholder (e.g. `<main><input type="text" /></main>`), an input WITH placeholder (`placeholder="Type here"`), and a page with no input (e.g. `<main><p>Hi</p></main>`). Tests:
  (a) TYPESCRIPT_MENU has the phrase exactly once, at an index >= 14, keyword "Then", blanks ["tag","attribute"]; ABSENT_ATTR_PHRASE equals it; menuStepFileContent("typescript") contains `Then("the page has no element {string} with the attribute {string}"` exactly once.
  (b) cucumber: passes on the no-placeholder input for "placeholder" and for "PLACEHOLDER" (attribute name lower-cased) -> output contains "2 scenarios (2 passed)", exit 0.
  (c) cucumber: fails on the with-placeholder input (output contains `a "input" element has it (found: ["Type here"])`) and on the no-input page (output contains `the page has no "input" element`) -> "2 scenarios (2 failed)", exit non-zero, and each step text appears in the output.
  Red first: write (a)-(c), run, see them fail (no step / undefined), then implement.

Relevant Files:
- server/src/jobs/checkMenu.ts (TYPESCRIPT_MENU ~28-288; BOOLEAN_ATTR_PHRASE ~688)
- server/check-menu/typescript/ken-menu.steps.ts (~296-329 attribute step; elementsOf ~248, attributesOf ~260)
- server/src/jobs/checkMenuBooleanAttr.test.ts (pattern only; do not edit)
- server/src/jobs/checkMenu.test.ts (do not edit; it must still pass: first 14 entries, one definition per phrase, examples match only their own phrase)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/check-menu/typescript/ken-menu.steps.ts
- server/src/jobs/checkMenuAbsentAttr.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies unless required.
- Do not weaken tests. No existing expect line changes.
- See .harness/tasks/_M63zzzzzzo-rules.txt.

Tests:
cd server && bun test src/jobs/checkMenuAbsentAttr.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuClassAttr.test.ts
(also, once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
