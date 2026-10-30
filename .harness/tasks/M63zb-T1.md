TASK  (M63zb T1 — routing: tier Top, model opus, reason_code NO_TEST_ORACLE, detail: unclear live bug — all 7 text-box screens already wrap in KeyboardAvoidingView yet the job screen's box was hidden live; root cause must be diagnosed and the only tests possible are static source checks)

Goal:
On every phone screen that has a text box, when the keyboard opens the screen moves so the
box being typed into, and what is typed, stay in view above the keyboard (FR124). Seen failing
live on the job screen: .harness/evidence/M64/owner-session-2026-10-30/job-keyboard-0715-test-frontend-4.png
(look at it). Diagnose why the existing handling does not work and fix it on all screens.

Relevant Requirements:
- FR124 (.harness/requirements.md line 1407): "On every phone screen with a box to type in, when
  the keyboard opens the screen moves so the box being typed into, and what is typed, stay in
  view above the keyboard."
- AC125 keyboard part: "text boxes stay above the keyboard on every screen that has one".

Acceptance Criteria:
- M63zb-AC1: Mobile tests show that on every phone screen with a text box, when the keyboard
  opens the screen keeps the box being typed into, and what is typed, in view above the keyboard.

Known facts (from reconnaissance, verify yourself):
- Screens with TextInput (only mobile/src/app/*.tsx): settings.tsx (102), projects.tsx (160),
  jobs.tsx (448, 493), setup.tsx (73), job/[id].tsx (432, 551, 767), feature/[id].tsx (245, 402, 459),
  chat.tsx (568). Re-check this list from source; any other screen with a TextInput is in scope.
- Every one of them already has <KeyboardAvoidingView ... keyboardVerticalOffset={headerHeight}>
  (chat.tsx uses offset 0 with a comment at ~369 explaining why) around a ScrollView/list with
  keyboardShouldPersistTaps="handled". Yet on job/[id].tsx the box was hidden under the keyboard live.
  Likely suspects to check (not conclusions): the KAV `behavior` per platform; the box sitting low in a
  long ScrollView with nothing scrolling the focused field into view (e.g. iOS ScrollView
  `automaticallyAdjustKeyboardInsets`, or scroll-to-focused-input on focus); KAV not being the
  flex:1 outer container; a nested ScrollView; multiline boxes growing below the fold.
- No shared screen wrapper exists. If the fix is the same on every screen, a small shared helper
  (e.g. in mobile/src/ui/) that every screen uses is welcome; keep each screen's look unchanged.
- Mobile tests cannot render screens (bun cannot parse react-native/expo-router sources). Existing
  screen tests read the source statically: see mobile/src/app-routing/keyboardHandling.test.ts and
  the *.structure.test.ts files in mobile/src/app-routing/. Pure helpers in mobile/src/ui/ can be
  unit-tested directly.

Relevant Files:
- mobile/src/app/{chat,setup,settings,projects,jobs}.tsx, mobile/src/app/job/[id].tsx, mobile/src/app/feature/[id].tsx
- mobile/src/app-routing/keyboardHandling.test.ts (existing pattern)
- mobile/src/app/_layout.tsx (comments at ~57-59 about KeyboardAvoidingView)

Files Allowed To Change:
- the seven screen files above (and any other mobile/src/app screen with a TextInput)
- new files under mobile/src/ui/ (a shared keyboard-safe helper/component) and its new test
- NEW test file(s) under mobile/src/app-routing/ (e.g. keyboardAboveBox.structure.test.ts)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour or screen look.
- Do not introduce dependencies (no new npm packages) unless strictly required; if you believe one is required, return BLOCKED and say why instead.
- Do not weaken tests. Do NOT edit any existing test file (including keyboardHandling.test.ts and
  every *.structure.test.ts). If your change makes an existing test fail, stop and return BLOCKED
  naming the file, test name and assertion — the owner must approve any existing-test edit.
- Red -> Green -> Refactor: write the new test(s) first and show them failing for the reason the
  live bug happens, then fix, then tidy.
- The new tests must cover all seven screens (each screen named) and assert the mechanism that
  keeps the focused box and its text above the keyboard — not merely that a KeyboardAvoidingView exists
  (that is already true and did not prevent the bug).
- In Summary, state the root cause you found and why the fix addresses it on a real iPhone (Expo Go).

Tests:
cd mobile && bun test src/app-routing/keyboardHandling.test.ts <your new test files> && bun run typecheck

Return:
- Summary (root cause + fix)
- Files changed
- Tests run
- Test result
- Unresolved issues
