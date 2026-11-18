TASK (M63zzzzzzo T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a bounded branch added to the FR187 block of the pure checkMenuProposal function plus a reworded meaning string and a new pure test file; not mechanical because the rewrite/turn-down rules have several cases to get right)

Read first: .harness/tasks/_M63zzzzzzo-rules.txt (standing constraints; breaking one is a failed attempt).

Goal:
In checkMenuProposal's FR187 block (server/src/jobs/checkMenu.ts ~795-815 at HEAD 0feba74e), for the attribute step on an attribute that is neither on BOOLEAN_ATTRIBUTES nor word-valued: rewrite value "false" (any case) to the new absence step (ABSENT_ATTR_PHRASE, added by T1) with the same tag and attribute, and turn down value "true" (any case) with a reason. Reword the existing attribute entry's meaning. Prove it in a new test file.

Relevant Requirements:
FR252 (2) and (3) — .harness/requirements.md lines 5450-5491 (read them). AC251 — lines 7463-7468.

Acceptance Criteria (verbatim from the milestone):
- M63zzzzzzo-AC2: Proposal fix before review: checkMenuProposal rewrites this run's step (`input` / `placeholder` / "false", also "FALSE") to the new absence step with the same tag and attribute; `placeholder` "true" is turned down with a reason naming what to write instead; `aria-expanded`, `data-state`, `contenteditable`, `draggable` and `spellcheck` set to "false" or "true" pass through unchanged; yes-or-no attributes keep today's handling; the reworded menu meaning keeps its exact-value and "class" sentences (AC251, FR252 (2), (3)).

Decision already taken in T1 (committed 0feba74e): `export const ABSENT_ATTR_PHRASE = "the page has no element {string} with the attribute {string}";` in checkMenu.ts, and the matching TYPESCRIPT_MENU entry (last entry, blanks ["tag","attribute"]) and step definition exist.

Required design (decided; do not choose a different form):
- Add a helper near BOOLEAN_ATTRIBUTES: `const wordValued = (attr: string): boolean => attr.startsWith("aria-") || attr.startsWith("data-") || ["contenteditable", "draggable", "spellcheck"].includes(attr);` (attr already lower-cased).
- In the FR187 map, replace only the line `if (!BOOLEAN_ATTRIBUTES.includes(attr)) return st;` with:
    if (!BOOLEAN_ATTRIBUTES.includes(attr)) {
      // FR252 (2): an ordinary attribute has no "true"/"false" meaning; "false" means it is not there, "true" is turned down.
      if (wordValued(attr)) return st;
      const word = st.args[2]!.toLowerCase();
      const absentOffered = offered.menu.includes(ABSENT_ATTR_PHRASE);
      if (word === "false" && absentOffered) return { ...st, phrase: ABSENT_ATTR_PHRASE, args: [st.args[0]!, st.args[1]!] };
      if (word === "true") {
        boolRefusal ??= `Scenario "${sc.name}", step "${kw} ${st.phrase}": "${st.args[2]}" is not a value of "${st.args[1]}", which is not a yes-or-no attribute; set it to the value the attribute should have${absentOffered ? `, or use "Then ${ABSENT_ATTR_PHRASE}" to check that no "${st.args[0]}" element has it` : ""}.`;
      }
      return st;
    }
  Everything else in the block (the yes-or-no branch, its refusal, ordering before the blank rules) stays exactly as it is. The input proposal must not be mutated. The rewritten step is a Then step and stays in the then group; after rewriting, the later blank-rule loop checks it against the new entry's blanks (tag, attribute), so it must pass those rules for "input"/"placeholder".
- Reword ONLY the `meaning` of the existing entry with phrase "the page has an element {string} with the attribute {string} set to {string}" (~line 165) to exactly:
  'Some element with this tag has the attribute set to exactly this value. For a yes-or-no (boolean) attribute such as "disabled" or "checked", use "true" to mean some element with this tag has it and "false" to mean none has it; for any other attribute "true" and "false" are only those words, and to check that no element with this tag has the attribute use "the page has no element {string} with the attribute {string}". For "class", the same class names in any order count.'
  (It must still contain the substrings "Some element with this tag has the attribute set to exactly this value.", ' For "class", the same class names in any order count.', '"true"' and '"false"' — existing tests check these.) Its phrase, blanks, example and keyword do not change.
- New test file server/src/jobs/checkMenuAbsentAttrProposal.test.ts, modelled on server/src/jobs/checkMenuBooleanAttrProposal.test.ts (same opts/commands shape; a proposal builder with a Then step on the attribute phrase). Use this run's scenario: name "Verify input does not have a placeholder attribute", step `Then the page has an element "input" with the attribute "placeholder" set to "false"` (scenario text in .harness/evidence/e2e/2026-11-18T03-41-08-382Z-zwi331/ — find the feature/plan file there for the real given/when steps if easy; otherwise a given "the project folder has a package.json" and when 'I open the component in "src/App.tsx"' is fine). Tests:
  (a) "false" and "FALSE" on input/placeholder -> ok; the step becomes `{ phrase: ABSENT_ATTR_PHRASE, args: ["input", "placeholder"] }`, still in the then group at the same position.
  (b) "true" and "TRUE" on input/placeholder -> not ok; reason starts with `Scenario "<name>", step "Then the page has an element {string} with the attribute {string} set to {string}"`, contains `"placeholder"` and contains ABSENT_ATTR_PHRASE.
  (c) aria-expanded, data-state, contenteditable, draggable, spellcheck each with "false" and "true" -> ok, phrase and args unchanged.
  (d) yes-or-no unchanged: "disabled" "false" -> "false", "disabled" "TRUE" -> "true" on the attribute phrase.
  (e) an ordinary non-boolean value ("type" "text") unchanged.
  (f) when the menu offered does not include ABSENT_ATTR_PHRASE (opts.menu = TYPESCRIPT_MENU.filter((e) => e.phrase !== ABSENT_ATTR_PHRASE)), "false" on placeholder is left unchanged (ok, same phrase and args) — note opts.menu !== TYPESCRIPT_MENU then, which is fine.
  (g) the input proposal is not mutated.
  (h) the reworded meaning contains the exact-value sentence, the class sentence, '"true"', '"false"', and ABSENT_ATTR_PHRASE.
  Red first: write the tests, run them, see the new-behaviour ones fail, then implement.

Relevant Files:
- server/src/jobs/checkMenu.ts (meaning ~165; BOOLEAN_ATTRIBUTES/ABSENT_ATTR_PHRASE ~690-700; checkMenuProposal FR187 block ~795-815)
- server/src/jobs/checkMenuBooleanAttrProposal.test.ts (pattern; do not edit; must still pass unchanged)
- server/src/jobs/checkMenuClassAttr.test.ts (do not edit; checks two meaning sentences)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/checkMenuAbsentAttrProposal.test.ts (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies unless required.
- Do not weaken tests. No existing expect line changes.
- See .harness/tasks/_M63zzzzzzo-rules.txt.

Tests:
cd server && bun test src/jobs/checkMenuAbsentAttrProposal.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts src/jobs/checkMenuClassAttr.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts
(also, once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
