TASK  (M63zb T3 — routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: bounded follow-on to T1; not easily verified on device, tests are static source checks)

Goal:
On the screens where a text box sits inside a scrolling area (setup, settings, job/[id], feature/[id]),
a MULTI-LINE text box that grows while the owner types keeps its newest typed line in view above
the keyboard (FR124 "and what is typed"). T1 (already in the working tree / committed) made the
ScrollViews use `automaticallyAdjustKeyboardInsets`, which scrolls the focused box into view only
when the keyboard appears or changes size — not when a multi-line box grows by a line.

Relevant Requirements:
- FR124 (.harness/requirements.md line 1407): "when the keyboard opens the screen moves so the box
  being typed into, and what is typed, stay in view above the keyboard."

Acceptance Criteria:
- M63zb-AC1: Mobile tests show that on every phone screen with a text box, when the keyboard opens
  the screen keeps the box being typed into, and what is typed, in view above the keyboard.

Known facts (verify yourself):
- Multi-line boxes inside ScrollViews (approx lines): mobile/src/app/job/[id].tsx ~565 and ~781,
  mobile/src/app/feature/[id].tsx ~412 and ~469. Re-check every `multiline` TextInput in
  setup.tsx, settings.tsx, job/[id].tsx, feature/[id].tsx.
- Mobile tests cannot render screens; follow the static-source pattern in
  mobile/src/app-routing/keyboardAboveBox.structure.test.ts (T1's new test). Pure logic may go in a
  small helper under mobile/src/ui/ with its own unit test.
- React Native 0.86 / Expo Go: no new native package. Acceptable mechanisms include: on the box's
  onContentSizeChange (while focused), scroll the ScrollView so the box's bottom stays above the
  keyboard (e.g. via a ref and scrollToEnd when the box is the last content, or measuring the box);
  or a capped box height (maxHeight) so the box scrolls internally to the caret while its bottom
  edge stays where the keyboard inset put it. Pick what is simplest and works on a real iPhone, and
  say why in Summary.

Relevant Files:
- mobile/src/app/setup.tsx, settings.tsx, job/[id].tsx, feature/[id].tsx
- mobile/src/app-routing/keyboardAboveBox.structure.test.ts

Files Allowed To Change:
- mobile/src/app/setup.tsx, mobile/src/app/settings.tsx, mobile/src/app/job/[id].tsx, mobile/src/app/feature/[id].tsx
- new files under mobile/src/ui/ (helper + its new test)
- NEW test file mobile/src/app-routing/keyboardGrowingBox.structure.test.ts
- mobile/src/app-routing/keyboardAboveBox.structure.test.ts (created in this milestone by T1; adding tests only — do not remove or loosen its assertions)

Constraints:
- Follow existing repository patterns; do not change the screens' look when the keyboard is closed beyond what the mechanism needs.
- No new dependencies.
- Do not weaken tests. Do NOT edit any other existing test file. If your change makes an existing
  test fail, stop and return BLOCKED naming the file, test name and assertion.
- Red -> Green -> Refactor: new test first, shown failing, then the fix, then tidy.

Tests:
cd mobile && bun test src/app-routing/keyboardHandling.test.ts src/app-routing/keyboardAboveBox.structure.test.ts src/app-routing/keyboardGrowingBox.structure.test.ts <any new mobile/src/ui test> && bun run typecheck

Return:
- Summary (mechanism and why it works on device)
- Files changed
- Tests run
- Test result
- Unresolved issues
