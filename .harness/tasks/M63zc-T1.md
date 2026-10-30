TASK M63zc-T1 — And gets its own purple theme role (stepAnd), with a contrast test

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "add one theme role with stated values, repoint one switch arm, extend four test data lists the owner OK'd, add a stated contrast test".

Goal:
Add a new colour role `stepAnd` to the app theme and make the And step word use it, so And is purple instead of the secondary grey. Given, When and Then are unchanged.

Relevant Requirements:
FR129 (And gets its own colour, a purple added to the theme: dark look #C4B5FD; a light-look purple of at least 4.5:1 contrast), AC127, AC128. Milestone M63zc-AC1 (And in the new purple theme role), M63zc-AC3, M63zc-AC4.

Acceptance Criteria:
- `Look` in mobile/src/ui/look.ts has a new role `stepAnd: string` with a one-line doc comment ("Colour of the And step word (FR129)."). `chatLook.stepAnd` = "#6D28D9". `codingLook(os).stepAnd` = "#C4B5FD" (both ios and android).
- `stepKeywordColour("And", look)` in mobile/src/ui/stepKeywords.ts returns `look.stepAnd`. Given -> look.accent, When -> look.warningText, Then -> look.danger stay exactly as they are.
- NEW test file mobile/src/ui/stepAndColour.test.ts (name tests with "M63zc-AC3" / "M63zc-AC1"): using `contrastRatio` from mobile/src/ui/contrast.ts, asserts contrastRatio(look.stepAnd, look.surface) >= 4.5 for chatLook, codingLook("ios") and codingLook("android"); asserts codingLook("ios").stepAnd === "#C4B5FD"; asserts stepKeywordColour("And", look) === look.stepAnd for chatLook and codingLook("ios"), and that it differs from look.textSecondary.
- Red first: write the new test, run it, see it fail, then implement.

Existing-test edits ALLOWED (and only these; list each one in your return by file, test name and the exact line(s) changed):
1. mobile/src/ui/lookDirectionD.test.ts, describe "Direction D values (M32-AC1, M32-AC2)": add `stepAnd: ["#6D28D9", "#C4B5FD"],` to the `TABLE` object (line 11 onwards; first value is the Ken-GPT/chat look, second the Ken Code look — confirm from the existing rows), and add "#6D28D9" and "#C4B5FD" to the `BOARD` array (line 52). Owner OK 2026-10-30 ("Yes, add it"): data lists only.
2. mobile/src/ui/look.test.ts, describe "chat look (M27c-AC1)": add `stepAnd: "#6D28D9"` to `FR59_CHAT` (line 31) and "stepAnd" to `ROLES_ADDED_AFTER_INVENTORY` (line 51). Owner OK 2026-10-30: data lists only.
3. mobile/src/ui/stepKeywords.test.ts, test "M63za-AC1: four different theme colours for <name>" (line ~42): change `expect(stepKeywordColour("And", look)).toBe(look.textSecondary);` to `.toBe(look.stepAnd)`. Allowed by AC128 (it pins And in the secondary grey, the layout FR129 replaces).
No assertion statement in files 1 and 2 may change; only the data lists. If ANY other existing test fails because of this change, do NOT edit it: stop and return BLOCKED naming the test and file.

Relevant Files:
- mobile/src/ui/look.ts (Look interface; chatLook ~line 60; codingLook ~line 111)
- mobile/src/ui/stepKeywords.ts
- mobile/src/ui/contrast.ts
- mobile/src/ui/lookDirectionD.test.ts, mobile/src/ui/look.test.ts, mobile/src/ui/stepKeywords.test.ts

Files Allowed To Change:
- mobile/src/ui/look.ts
- mobile/src/ui/stepKeywords.ts
- mobile/src/ui/stepAndColour.test.ts (new)
- mobile/src/ui/lookDirectionD.test.ts (data lists TABLE and BOARD only)
- mobile/src/ui/look.test.ts (data lists FR59_CHAT and ROLES_ADDED_AFTER_INVENTORY only)
- mobile/src/ui/stepKeywords.test.ts (the one And line only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do not change any other colour value or role. Do not touch anything under .harness/.
- Do not commit; do not use git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/stepAndColour.test.ts src/ui/stepKeywords.test.ts src/ui/lookDirectionD.test.ts src/ui/look.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, exact lines)
- Tests run
- Test result (with pass/fail counts and the red run's failure)
- Unresolved issues
