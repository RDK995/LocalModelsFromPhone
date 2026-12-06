TASK M63za-T3 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: restructures the feature card's touch targets on the Jobs screen and updates existing tests under a recorded owner permission; structure-test oracle)

Goal:
On the Features tab (mobile/src/app/jobs.tsx) a tap anywhere on a feature card opens its feature screen (`/feature/${card.id}`). The **Open feature ›** button and the "Tap to show its jobs" / "Tap to hide its jobs" line go. The card's state words are plain text, not a button (they no longer open the pop-up from the Jobs screen). A small arrow in the card's corner, drawn inside a visible box (bordered) so it reads as a button, shows and hides the card's job list, which otherwise behaves exactly as today (FR109: same job rows, same row presses, same planned-row toggle). On the feature screen (mobile/src/app/feature/[id].tsx) the state line stays a button that opens the pop-up - unchanged, only tested.

Relevant Requirements:
FR123 (.harness/requirements.md:1397-1408), FR109, AC125 (:2395-2402), AC126 (:2403-2409).

Acceptance Criteria:
- M63za-AC3: Mobile tests on the Features tab show a tap anywhere on a feature card opens its feature screen, there is no Open feature button and no "Tap to show/hide its jobs" line, the card's state words are not a button, a boxed arrow in the card's corner shows and hides its job list, and the feature screen's state line is a button that opens the pop-up (FR123, AC125).

Design (follow it):
- jobs.tsx card (~287-391): the card's outer TouchableOpacity (today testID feature-card-toggle-${card.id}, toggling openCards) becomes the open-feature press: onPress={() => router.push(`/feature/${card.id}`)}, accessibilityRole="button", accessibilityLabel "Open feature", new testID `feature-card-${card.id}`. Inside it, in the title row's corner where cardArrow sits today (~302), a separate small TouchableOpacity with testID `feature-card-arrow-${card.id}`, accessibilityRole="button", accessibilityLabel "Show jobs"/"Hide jobs", accessibilityState={{ expanded: open }}, onPress={() => setOpenCards((o) => toggleOpenCard(o, card.id))}, containing the cardArrow(open) Text, styled by a new exported helper in mobile/src/ui/featureCards.ts e.g. `arrowBoxStyle(look)` with a visible border (borderWidth >= 1, borderColor from an existing Look token such as look.accent or look.border, small padding and borderRadius). The inner press must not also open the feature (React Native gives the press to the innermost touchable).
- The state words (~324-336): remove the TouchableOpacity (feature-card-state-button-${id}) so `<Text testID={`feature-card-state-${card.id}`}>{card.stateWords}</Text>` is plain text with its current style.
- Remove the hint Text (~350-351, feature-card-hint-${id}) and the Open feature button (~384-391, feature-card-open-${id}). Remove cardHint, openFeatureButtonStyle and openFeatureButtonTextStyle from featureCards.ts if nothing else uses them, and their imports.
- The Jobs screen no longer opens the feature pop-up: remove popupFeatureId state, the openFeaturePopup call there, and the `<FeatureProgressPopup .../>` mount (~548) and its import (~35) from jobs.tsx. Do not change FeatureProgressPopupView.tsx (another task owns it) or mobile/src/app/feature/[id].tsx.
- The open part (jobs box, job rows, planned-row toggle ~353-383) is unchanged and still shows only when openCards.has(card.id).

Existing tests (AC126 owner OK 2026-10-30 "Yes, update them (Recommended)"): you MAY update an existing test ONLY where it pins the behaviour this task replaces - a card tap opening and closing the card (including its "Tap to show/hide its jobs" hint words), the Open feature button, and tappable card state. Expected in scope: mobile/src/ui/featureCards.test.ts (toggleOpenCard tests: keep them, toggleOpenCard stays for the arrow), mobile/src/ui/featureCardsLook.test.ts "M63e-AC1: hint words for closed (3 jobs, 1 job) and open" and "M63e-AC2: Open feature button is bordered with teal text", mobile/src/app-routing/featureCards.structure.test.ts "M63c-AC2: the header toggle calls toggleOpenCard" and "M63c-AC3: Open feature button pushes the feature screen", mobile/src/app-routing/featureCardsLook.structure.test.ts "M63e-AC1: the whole closed card is one button that wraps everything down to the hint", "M63e-AC1: inside the toggle: title, arrow, request, bar, status row, hint (FR111: no project)", "M63e-AC2: Open feature button comes after the jobs box ...", mobile/src/app-routing/featureProgressPopup.structure.test.ts "are their own button and the card press is unchanged" (and only the Jobs-card part of any other test there; its feature-screen state-button assertions must stay). For each edit: change only the assertions that pin the replaced behaviour, replace them with the FR123 behaviour where sensible, keep every other assertion as it is, and list file, test name, and before/after in your return. If an existing test fails for ANY other reason, or a needed edit is outside this list (for example mobile/src/ui/jobsOneProjectCards.test.ts asserting the hint), do NOT edit it: stop and return BLOCKED naming the file, test name, failing assertion and why.

Relevant Files:
- mobile/src/app/jobs.tsx (~35, ~115, ~287-391, ~548)
- mobile/src/ui/featureCards.ts (~40-46 toggleOpenCard, ~139-147 cardArrow/cardHint, ~199-215 open-feature styles)
- mobile/src/app/feature/[id].tsx (~198-205 state button, read only)
- the existing tests listed above, and mobile/src/ui/jobsOneProjectCards.test.ts

Files Allowed To Change:
- mobile/src/app/jobs.tsx, mobile/src/ui/featureCards.ts
- mobile/src/ui/featureCards.test.ts, mobile/src/ui/featureCardsLook.test.ts, mobile/src/app-routing/featureCards.structure.test.ts, mobile/src/app-routing/featureCardsLook.structure.test.ts, mobile/src/app-routing/featureProgressPopup.structure.test.ts (only as permitted above)
- mobile/src/ui/featureCardOneTap.test.ts (new), mobile/src/app-routing/featureCardOneTap.structure.test.ts (new)
- .harness/evidence/M63za-T3-red.log, .harness/evidence/M63za-T3-worker.log

Constraints:
- Other tasks run at the same time in this working tree on OTHER files (mobile/src/app/feature/[id].tsx, mobile/src/app/job/[id].tsx, mobile/src/ui/FeatureProgressPopupView.tsx, new step-keyword and popup test files). Do not touch them, and ignore them in git status.
- New tests (name them "M63za-AC3: ..."): (1) pure: arrowBoxStyle(look) has borderWidth >= 1 and a borderColor that is an existing Look token value, for chatLook and codingLook("ios"); cardArrow still "▸" closed / "▾" open; toggleOpenCard opens then closes; (2) structure (read jobs.tsx source): the card's outer press pushes `/feature/${card.id}` and does not call toggleOpenCard; the arrow press (feature-card-arrow-) calls toggleOpenCard, is styled with arrowBoxStyle, and sits inside the card's title row; no "Open feature", no cardHint / "Tap to", no feature-card-state-button, no openFeaturePopup and no FeatureProgressPopup in jobs.tsx; feature-card-state Text is not inside a TouchableOpacity of its own; the job list still renders only when openCards.has(card.id) with job rows unchanged; and in mobile/src/app/feature/[id].tsx the feature-state-button TouchableOpacity calls openFeaturePopup and wraps testID feature-state.
- Build it red, green, refactor: write the new tests first, save the failing run to .harness/evidence/M63za-T3-red.log (`2>&1 | tee`), implement and make the permitted existing-test edits, tidy, save the green run to .harness/evidence/M63za-T3-worker.log.
- Run tests in the foreground only. Do not run the full mobile suite or typecheck.
- Follow existing patterns. No new dependencies. Do not weaken tests beyond the permitted replaced-behaviour edits. Do not touch server/ or shared/. Do not touch untracked reports/ and research_notes/. Do not git stash, commit, or push.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/ui/featureCardOneTap.test.ts src/app-routing/featureCardOneTap.structure.test.ts src/ui/featureCards.test.ts src/ui/featureCardsLook.test.ts src/app-routing/featureCards.structure.test.ts src/app-routing/featureCardsLook.structure.test.ts src/app-routing/featureProgressPopup.structure.test.ts src/ui/jobsOneProjectCards.test.ts

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, before/after)
- Tests run (and red-run log path)
- Test result (pass/fail counts)
- Unresolved issues
