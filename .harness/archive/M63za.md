## M63za — On the phone Given, When, Then and And show in theme colours, the feature pop-up shows only its live part, and one tap on a feature card opens the feature

Status: DONE

### Outcome

FR121, FR122 and FR123 on the phone (AC125 colours, pop-up and card part). Everywhere the phone shows a check's steps (plan approval, feature screen, a job's checks, its scenario approval), the step words Given, When, Then and And are each drawn in their own colour from the app's existing theme colours; the rest of each line and the check's name are unchanged. FR117's feature pop-up shows only its lower part - the words a feature-model call is writing live, a running feature job's FR94 live words, and between calls the plain-words line - with no commentary list and no divider; the feature record on the Mac still keeps every entry; a job's own pop-up (FR93, FR118) is unchanged. On the Features tab a tap anywhere on a feature card opens its feature screen; the **Open feature ›** button and the "Tap to hide its jobs" / "Tap to show its jobs" line go; the card's state words are plain text, not a button; the feature screen's state line stays a button that opens the pop-up; a small arrow in the card's corner, drawn inside a visible box so it reads as a button, shows and hides the card's job list, which otherwise behaves as FR109 says. Existing tests (AC126): an existing test may be updated only where it pins the behaviour this batch replaces (owner OK 2026-10-30 "Yes, update them (Recommended)", recorded in AC126) - here: the feature pop-up's commentary list; a card tap opening and closing the card, the Open feature button and tappable card state - and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); server and mobile typecheck and the full suites run once, at the end of the batch (AC126, M63zb). Phone only (C1). Signals: MULTIPLE_OUTCOMES (colours, pop-up and card are separately visible) - one signal, seam check done: kept together because each is a small look-only change on the same feature screens (about 5-6 production files: mobile/src/ui/featureCards.ts, mobile/src/app/jobs.tsx, mobile/src/ui/FeatureProgressPopupView.tsx, mobile/src/app/feature/[id].tsx, a shared step-colour helper used by the plan, feature and job screens), 3 worker tasks; FR122 and FR123 share the state-line pop-up entry point.

Owns: FR121, FR122, FR123. Traces to: FR121, FR122, FR123, FR117, FR109, FR93, FR118, AC125, AC126.

### Architecture

C1

### As-Built

- .harness/as-built/M63za.md — RECORDED: 18 of 24 files attributed, C1 observed (C2 as context only, via import edge), 1 edge, no claim mismatches

### Acceptance Criteria

- [x] **M63za-AC1**: Mobile tests show the words Given, When, Then and And are each drawn in their own colour from the app's existing theme colours wherever a check's steps show (plan approval, feature screen, a job's checks, its scenario approval), with the rest of each line and the check's name unchanged (FR121, AC125).
- [x] **M63za-AC2**: Mobile tests show the feature pop-up shows only its live part - a feature-model call's live words, a running feature job's live words, or between calls the plain-words line - with no commentary list and no divider, and a job's own pop-up is unchanged (FR122, AC125).
- [x] **M63za-AC3**: Mobile tests on the Features tab show a tap anywhere on a feature card opens its feature screen, there is no Open feature button and no "Tap to show/hide its jobs" line, the card's state words are not a button, a boxed arrow in the card's corner shows and hides its job list, and the feature screen's state line is a button that opens the pop-up (FR123, AC125).

### Baseline

a175dd3f72fbf28e304cb12ec9de1f538c3561e4 on m63za-theme-steps-popup-card

### Evidence

- T1 - step words in colour (FR121, AC125): routed Mid (ORDINARY_IMPLEMENTATION), attempt 3 sonnet PASS. Commit f7ba7dff. New mobile/src/ui/stepKeywords.ts (stepLineParts, checkLines - first line always the name, stepKeywordColour: Given look.accent, When look.warningText, Then look.danger, And look.textSecondary) and mobile/src/ui/CheckStepsText.tsx (CheckText, StepLineText); feature/[id].tsx plan approval per-job checks, feature checks, Jobs-section per-job checks and job/[id].tsx scenario approval lines render through them; testIDs, styles and text unchanged.
- T2 - pop-up live part only (FR122, AC125): routed Cheap (BOUNDED_LOW_RISK). Attempt 1 haiku BLOCKED (existing test pinned the commentary list; packet error, not edited) -> packet amended under AC126 -> attempt 2 haiku PASS. Commit 00755a2c (its test edit committed in 53c00804, shared file). FeatureProgressPopupView.tsx: commentary list, its state and fetch, and the divider removed; Close and live window (featureLiveWindowLines) kept; polling unchanged.
- T3 - one tap opens a feature card (FR123, AC125): routed Mid (ORDINARY_IMPLEMENTATION), attempt 3 sonnet PASS (worker's BLOCKED was only the shared popup test mid-T2; verifier green after T2). Commit 53c00804. jobs.tsx: card press (feature-card-${id}) pushes /feature/${id}; boxed corner arrow (feature-card-arrow-${id}, arrowBoxStyle) toggles the job list; state words plain Text; hint, Open feature button and the Jobs-screen pop-up removed. featureCards.ts: arrowBoxStyle added; cardHint, openFeatureButtonStyle/TextStyle removed.
- T4 - whole closed card is the open press; arrow tap target 44pt (FR123, AC125): routed Cheap (BOUNDED_LOW_RISK). Attempt 1 haiku FAIL (put border and padding both on the press, so an open card's outline no longer wrapped its jobs box - against the packet's same-look rule) -> Previous Attempt block with the frame/press/open-part split -> attempt 2 haiku PASS. Commit b59f1ed6. featureCards.ts: cardStyle now border/radius/colour only (wrapping View, marginBottom CARD_GAP), cardPressStyle(open) padding 12 (bottom 0 when open) on feature-card-${id}, cardOpenPartStyle() padding 12 sides/bottom around the jobs box outside the press; ARROW_BOX_MIN 20 + ARROW_HIT_SLOP 12 on the arrow. No existing test edited.
- M63za-AC1: mobile/src/ui/stepKeywords.test.ts and mobile/src/app-routing/stepKeywords.structure.test.ts (all "M63za-AC1: ...").
- M63za-AC2: mobile/src/app-routing/featurePopupLiveOnly.structure.test.ts ("M63za-AC2: ... no commentary list and no divider", "keeps the Close button and the live window ...", "leaves the job's own pop-up source unchanged since a175dd3f"); mobile/src/ui/featureProgressPopup.test.ts "shows thinking and answer for a call, job words for a job, the sentence for waiting; switching updates" (unedited).
- M63za-AC3: mobile/src/ui/featureCardOneTap.test.ts, mobile/src/app-routing/featureCardOneTap.structure.test.ts (all "M63za-AC3: ..."), including the feature screen's state button opening the pop-up; mobile/src/app-routing/featureCardWholeTap.structure.test.ts (border on the wrapping View, padding on the press, press covers title/request/bar/status, open jobs box after the press inside the bordered View) and mobile/src/ui/featureCardWholeTap.test.ts (arrow tap target >= 44 for chatLook and codingLook("ios"); frame/press/open-part padding split) - all "M63za-AC3: ...".
- Existing tests edited under the AC126 class OK (each pins replaced behaviour; diffs in commit 53c00804):
  - mobile/src/app-routing/featureProgressPopup.structure.test.ts "M63t-AC1: FeatureProgressPopup > polls while open and stops on close" (T2): "getFeatureCommentary(" and "featureCommentaryLines(" now asserted absent; "commentary" dropped from the testID loop; other assertions unchanged - the feature pop-up's commentary list.
  - same file, "M63t-AC1: Features tab card state words > are their own button and the card press is unchanged" -> "are plain text ... and the corner arrow toggles the jobs" (T3) - tappable card state.
  - mobile/src/app-routing/featureCards.structure.test.ts "M63c-AC1: closed card testIDs are all rendered" (toggle -> arrow testID), "M63c-AC2: the header toggle calls toggleOpenCard" (now the corner arrow; look-back window 250 -> 400 chars), "M63c-AC3: Open feature button pushes the feature screen" (now the card press; "Open feature ›" asserted absent) - card tap open/close, Open feature button.
  - mobile/src/ui/featureCardsLook.test.ts "M63e-AC1: hint words for closed (3 jobs, 1 job) and open" (now: no cardHint export), "M63e-AC2: Open feature button is bordered with teal text" (now arrowBoxStyle bordered; openFeatureButtonStyle absent) - hint of the card tap, Open feature button.
  - mobile/src/app-routing/featureCardsLook.structure.test.ts "M63e-AC1: inside the toggle: title, arrow, request, bar, status row, hint" (card press, no hint; 12 -> 10 markers), "M63e-AC1: the hint is small grey text from hintTextStyle" (now: no hint), "M63e-AC1: the whole closed card is one button that wraps everything down to the hint" (card press testID and role; expanded moved to the arrow), "M63e-AC2: job rows use cardJobRowStyle ..." (slice end marker only), "M63e-AC2: Open feature button comes after the jobs box ..." (now absent) - card tap open/close and its hint, Open feature button.

### Validation

- Focused only (owner 2026-10-18; typecheck and full suites run at batch end, M63zb, AC126), all from mobile/, in the foreground:
  - the 8 files in .harness/tasks/M63za-T1.md Tests (107 pass, 0 fail)
  - the 4 files in .harness/tasks/M63za-T2.md Tests (14 pass, 0 fail)
  - the 8 files in .harness/tasks/M63za-T3.md Tests (60 pass, 0 fail)
  - the 10 files in .harness/tasks/M63za-T4.md Tests (73 pass, 0 fail)
- Artifacts: .harness/evidence/M63za-T{1,2,3,4}-verifier.log; worker and red logs M63za-T{1,2,3,4}-worker.log, M63za-T{1,2,3,4}-red.log where written.

### Review

- Cycle 1: PASS — tier Mid (sonnet), reason HIGHEST_TASK_MID, diff a175dd3f..7e7d6656, scope FULL; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL; log .harness/evidence/M63za-review.log. All three criteria graded PASS. Reviewer re-ran the 21 focused test files from T1-T4, 191 pass 0 fail; mobile typecheck clean; no full suite per owner rules (batch end M63zb). AC126 existing-test edits all pin replaced behaviour. OPTIONAL 1 recorded under Follow-ups.

### Review Cycles

0

### Follow-ups

- Review OPTIONAL (cycle 1): 'And' is drawn in look.textSecondary (mobile/src/ui/stepKeywords.ts stepKeywordColour), the same colour as the feature screen's check lines, so it does not stand out there (it does on the job screen). Owner to judge on the phone in M64; a different theme colour is a one-line change if wanted.
- Whole-card tap and the open card's look are checked structurally (source reads of jobs.tsx and style values), not rendered; a device look at an open card is worth doing in the M64 phone session.
- CARD_PADDING in mobile/src/ui/featureCards.ts is exported but used only inside that file.
- Size/shape: 3 criteria (run it); shape OK (mobile tests over the real Jobs, feature and job screens). Operational signals: MULTIPLE_OUTCOMES only - seam check recorded in Outcome, not split.
- Ordering: Planned 2026-10-30 after requirements commit 0db8b0ef (FR121-FR128, AC124-AC126, AC105 amended), inserted before M64 (suffixed after M63w, not renumbered). Order M63x (server: a feature job's approved checks put into its scenario proposal by code before the model call, the model asked only for other scenarios, same-named model scenarios dropped, total within 3; words holding / ( ) { } \ in model-written steps quoted by code instead of refused; refusal notes name the scenario and step and quote fixed text; FR125-FR126, AC124 part) -> M63y (server and phone: a job screen offers only actions the Mac would accept, a failed action shows the Mac's reason, a feature job stuck before its work started offers Delete job and a link to its feature; FR127, AC124 stuck-job part, AC125 part) -> M63z (server and phone: try again on a paused feature takes an optional note given to the retried step's calls for that try only and kept in the record; FR128, AC124 note part, AC125 part) -> M63za (phone: Given/When/Then/And in theme colours, the feature pop-up live part only, one tap opens a feature card with a boxed arrow for its jobs; FR121-FR123, AC125 part) -> M63zb (phone: text boxes stay above the keyboard on every screen; FR124, AC125 part; then the batch's server and mobile typecheck and full suites, AC126) -> M64 (Mac readiness re-check; a server restart is needed because M63x-M63z change server code and is asked for first and done only with the owner's OK; then the live phone redo starting with try again on paused feature a32f6a77 in test-frontend-4, with an optional note, AC105 amended 2026-10-30). The copied checks and quoting come first because they remove the exact live failure (job 1 of a32f6a77 refused 3 times: a '/' in an invented Given step, then the approved check left out or changed); the stuck-job screen and the try-again note are the way on when a job still sticks, and the note box sits on the feature screen the stuck job links to, so FR127 precedes FR128; the look-only phone changes follow, and the keyboard fix touches every text-box screen and so goes last with the batch-closing suites, as M63t and M63w did.
