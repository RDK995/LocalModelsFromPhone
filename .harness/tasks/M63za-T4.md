TASK M63za-T4 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: move the card's padding/border inside its press and give the corner arrow a 44pt tap target; one screen file plus one style helper; structure/pure-test oracle)

Goal:
On the Features tab (mobile/src/app/jobs.tsx) a tap ANYWHERE on a closed feature card opens its feature screen - including the card's padding ring and border, not only its inner rows. Today (after M63za-T3, commit 53c00804) the outer View carries cardStyle (mobile/src/ui/featureCards.ts ~160: borderWidth 1, padding 12) and the open-feature TouchableOpacity (testID feature-card-${card.id}) sits inside it, so a ~13pt ring around the closed card does nothing. Also the corner arrow (testID feature-card-arrow-${card.id}, styled arrowBoxStyle(look)) must stay easy to hit: give it a tap target of at least 44pt (minHeight/minWidth 44 in arrowBoxStyle, or hitSlop on the arrow so box + slop >= 44 in each direction), keeping its visible box small.

Relevant Requirements:
FR123 (.harness/requirements.md:1397-1408), AC125 (:2395-2402).

Acceptance Criteria:
- M63za-AC3: Mobile tests on the Features tab show a tap anywhere on a feature card opens its feature screen, there is no Open feature button and no "Tap to show/hide its jobs" line, the card's state words are not a button, a boxed arrow in the card's corner shows and hides its job list, and the feature screen's state line is a button that opens the pop-up (FR123, AC125).

Design (follow it):
- Make the open-feature press cover the whole closed card: e.g. the TouchableOpacity testID feature-card-${card.id} takes the card's border and padding (the closed card's visual box) so nothing of the closed card lies outside it; the open part (jobs box with job rows and planned toggle, shown only when openCards.has(card.id)) stays outside the open-feature press and keeps its own presses exactly as today (FR109). Keep the card looking the same: same border, radius, padding, background, spacing when closed and open. Keep every testID.
- Corner arrow: stays inside the title row, inside the card press; its own press toggles the job list and must not open the feature.

Relevant Files:
- mobile/src/app/jobs.tsx (feature card ~287-380)
- mobile/src/ui/featureCards.ts (cardStyle ~160, arrowBoxStyle)
- Tests to keep passing (do not edit): mobile/src/ui/featureCardOneTap.test.ts, mobile/src/app-routing/featureCardOneTap.structure.test.ts, mobile/src/ui/featureCards.test.ts, mobile/src/ui/featureCardsLook.test.ts, mobile/src/app-routing/featureCards.structure.test.ts, mobile/src/app-routing/featureCardsLook.structure.test.ts, mobile/src/app-routing/featureProgressPopup.structure.test.ts, mobile/src/ui/jobsOneProjectCards.test.ts

Files Allowed To Change:
- mobile/src/app/jobs.tsx, mobile/src/ui/featureCards.ts
- mobile/src/ui/featureCardWholeTap.test.ts (new), mobile/src/app-routing/featureCardWholeTap.structure.test.ts (new)
- .harness/evidence/M63za-T4-red.log, .harness/evidence/M63za-T4-worker.log

Constraints:
- New tests (name them "M63za-AC3: ..."): (1) structure (read jobs.tsx source): the closed card's border/padding style (cardStyle or its replacement) is applied on or inside the feature-card-${card.id} TouchableOpacity, not on a View that wraps it, so the press covers the whole closed card; the open part is still outside that press; (2) pure: the arrow's tap target is >= 44 in both directions (from arrowBoxStyle minHeight/minWidth, or the hitSlop constant you export and use) for chatLook and codingLook("ios").
- Existing tests: none expected to change. If any existing test fails, do NOT edit it: stop and return BLOCKED naming the file, test name, failing assertion and why.
- Build it red, green, refactor: write the new tests first, save the failing run to .harness/evidence/M63za-T4-red.log (`2>&1 | tee`), implement, tidy, save the green run to .harness/evidence/M63za-T4-worker.log.
- Run tests in the foreground only. Do not run the full mobile suite or typecheck.
- Follow existing patterns. No new dependencies. Do not weaken tests. Do not touch server/ or shared/. Do not touch untracked reports/ and research_notes/. Do not git stash, commit, or push.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/ui/featureCardWholeTap.test.ts src/app-routing/featureCardWholeTap.structure.test.ts src/ui/featureCardOneTap.test.ts src/app-routing/featureCardOneTap.structure.test.ts src/ui/featureCards.test.ts src/ui/featureCardsLook.test.ts src/app-routing/featureCards.structure.test.ts src/app-routing/featureCardsLook.structure.test.ts src/app-routing/featureProgressPopup.structure.test.ts src/ui/jobsOneProjectCards.test.ts

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, before/after) - expected none
- Tests run (and red-run log path)
- Test result (pass/fail counts)
- Unresolved issues

Previous Attempt (cumulative):
- Attempt 1 (Cheap, haiku) - FAILED on the packet's Design: it moved cardStyle (border, radius, background, padding) onto the feature-card press and left the wrapping View with only marginBottom, so when a card is OPEN its outline wraps only the closed part and the jobs box sits outside the card's border. The packet requires the same look closed AND open. Its other parts are good and may be kept as they are in the working tree (uncommitted): ARROW_BOX_MIN/ARROW_HIT_SLOP/CARD_GAP exports, arrow hitSlop, the two new test files' arrow tests.
- Required design for attempt 2: the wrapping View (marginBottom CARD_GAP) carries the card's border, radius, background and overflow but NO padding; the feature-card-${card.id} TouchableOpacity carries the card's padding (12) so it fills the whole inside of the border when closed; the open part (jobs box, shown only when openCards.has(card.id)) stays outside the press, inside the same bordered View, and gets the card's horizontal and bottom padding (12) itself, so the open card looks as it did at 53c00804. Split cardStyle into e.g. cardFrameStyle(look) (border/radius/background) and cardInnerPadding / cardPressStyle, or similar - keep featureCards.test.ts / featureCardsLook.test.ts passing unedited (if they assert cardStyle's exact fields, keep cardStyle exported unchanged and add the new helpers alongside).
- Update the new structure test accordingly: the border/background style is on the View wrapping the press, the padding style is on the press itself, and NO element between that View and the press carries padding (so the press covers the whole closed card inside the 1pt border); the open part is after the press closes and inside the bordered View.
