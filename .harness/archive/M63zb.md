## M63zb — On every phone screen with a text box the box stays above the keyboard, and the batch's full server and mobile suites pass

Status: DONE

### Outcome

FR124 on the phone (AC125 keyboard part), then the end of batch (AC126). On every phone screen with a box to type in (today mobile/src/app/chat.tsx, setup.tsx, settings.tsx, projects.tsx, jobs.tsx, job/[id].tsx, feature/[id].tsx - re-check the list from source), when the keyboard opens the screen moves so the box being typed into, and what is typed, stay in view above the keyboard (seen failing on a job screen: .harness/evidence/M64/owner-session-2026-10-30/job-keyboard-0715-test-frontend-4.png). Then AC126: server typecheck and the full server suite, and mobile typecheck and the full mobile suite, pass with counts recorded; every existing test edited since M63x's Baseline pins the replaced behaviour listed in AC126 (owner OK 2026-10-30 "Yes, update them (Recommended)") and is listed by file and test name in Evidence; no other existing test was edited without the owner's OK. The full server suite takes ~16 min, over the 10-minute shell limit: run it in foreground groups of files (about 19-file groups), never in the background. New tests are added freely. Every source-changing task is itself built red, green, refactor. Phone C1 (keyboard), plus the batch's server and mobile suites. Signals: none (a repetitive change across up to 7 screens, possibly through one shared keyboard-safe wrapper; 2-3 worker tasks plus the batch suites; one outcome plus its batch-closing check, as M63t and M63w).

Owns: FR124. Traces to: FR124, AC125, AC126.

### Architecture

C1, C4, C16

### As-Built

- .harness/as-built/M63zb.md — RECORDED: 11 of 14 files attributed, C1, C4, C16 observed, 3 edges, 3 claim mismatches (C4 claimed but only a one-line test edit under server/src/http/; C16 not in architecture ## Components, defined only by D-M36-1; C1 Location names mobile/app/, routes are at mobile/src/app/)

### Acceptance Criteria

- [x] **M63zb-AC1**: Mobile tests show that on every phone screen with a text box, when the keyboard opens the screen keeps the box being typed into, and what is typed, in view above the keyboard (FR124, AC125).
- [x] **M63zb-AC2**: End of batch (AC126): `cd server && bun run typecheck` and the full server suite (run in foreground groups, never backgrounded), and `cd mobile && bun run typecheck` and the full mobile `bun test` suite, pass with counts recorded; every existing test edited since M63x's Baseline pins the behaviour FR121-FR128 replace (as listed in AC126) and is listed by file and test name in Evidence, and no other existing test was edited without the owner's OK.

### Baseline

d270ed88dadca7f849c87f591f34c77606d26f84 on m63zb-keyboard-safe-text-boxes

### Evidence

Tasks:
- T1 - scroll screens keep the focused box above the keyboard (FR124)   Top, attempt 4, PASS - routed Top: NO_TEST_ORACLE (unclear live bug; every text-box screen already had KeyboardAvoidingView). Cause: on setup, settings, job/[id], feature/[id] the boxes sit inside a long ScrollView; the wrapper only shortened it and nothing scrolled to the focused box. Fix: ScrollView automaticallyAdjustKeyboardInsets, wrapper enabled={false}. projects, jobs, chat already had the box below the list inside a padding wrapper (unchanged). New test mobile/src/app-routing/keyboardAboveBox.structure.test.ts (15 tests, all seven screens named; 8 fail against d270ed88 screens). Verifier: 26 pass + tsc clean; src/app-routing 220 pass - .harness/evidence/M63zb-T1-verifier.log. Commit 29c6f9d2.
- T3 - a growing multi-line box keeps its newest line above the keyboard (FR124 "what is typed")   Mid attempt 3 worker PASS, REJECTED by orchestrator (scrollToEnd scrolls the whole screen; job box ~line 575 has ~280 lines of content below and would leave view; reverted) -> Top attempt 4 (Escalated), PASS. Mechanism: mobile/src/ui/useGrowingBoxAboveKeyboard.ts + pure mobile/src/ui/growingBox.ts scrollToShowBoxBottom; on content-size change while focused and keyboard up, measureInWindow and scrollTo by the overlap + 8pt gap; wired on job-reject-note, job-sendback-note, feature-plan-note, feature-try-again-note. New tests mobile/src/ui/growingBox.test.ts, mobile/src/app-routing/keyboardGrowingBox.structure.test.ts (2 screen tests fail against HEAD screens). Verifier: 41 pass, tsc clean - .harness/evidence/M63zb-T3-verifier.log.
- T2 - batch typechecks and full suites (AC126)   Cheap, attempt 1, FAIL as a check but accepted as evidence: server typecheck exit 2 at 4b1e3b82 (featureTryAgainNote.test.ts:161 TS2550 `.at`; jobs.ts:939 TS18047 `job.worktree` possibly null; neither touched by M63zb), server full suite 2102 pass / 0 fail over 242 files in 13 foreground groups, mobile typecheck exit 0, mobile 1548 pass / 0 fail over 144 files. Verifier re-ran mobile (1548/0) and audited the server group logs (242 files, 2102/0); the server suite predates T4. Logs: .harness/evidence/M63zb/, .harness/evidence/M63zb-T2-verifier.log.
- T4 - server typecheck clean (AC126)   Cheap, attempt 1, PASS: featureTryAgainNote.test.ts:161 `decisions(f).at(-1)` -> `decisions(f)[decisions(f).length - 1]` (assertions unchanged); jobs.ts:939 null-guards job.worktree in the send-back round base. Verifier: typecheck exit 0, focused 14 pass / 0 fail, tests weakened NO (.harness/evidence/M63zb-T4-verifier.log).
- Existing tests edited in M63zb: none existing at M63x's Baseline. T4 changed one expression in server/src/http/featureTryAgainNote.test.ts (added in this batch by M63z, c4de3a4d), assertions unchanged.
- Existing tests edited since M63x's Baseline (8dea6f8f), all under the AC126 class OK (owner 2026-10-30 "Yes, update them (Recommended)"); git diff --name-status 8dea6f8f..d270ed88 shows exactly 11 modified test files, each listed in its milestone's Evidence:
  - M63x (.harness/archive/M63x.md lines 38-44): server/src/http/jobsProposalPlainWords.test.ts "M51zw-AC3: MAX_PROPOSAL_ATTEMPTS is 3 and three refused replies end stuck..."; server/src/http/jobsProposalRules.test.ts "M51za-AC1: a new step with { or } is rejected with the quoted-value reason..."; server/src/http/jobsProposalRoundHistory.test.ts "M51zzp-AC3 (a, c): attempt 3 carries the reasons of attempts 1 and 2..."; server/src/jobs/scenarios.test.ts "M51za-AC1: a new_step containing { or } is rejected...", "M51zw-AC1: a new_step containing <ch> is refused..." (six), "M51zzb-AC62: a <ch> inside a pair of double quotes is not checked..." (three), "M51za-AC2: run 6 job 01's stored proposal ..." (renamed) [refusing / ( ) { } \]; server/src/http/featureJobOwnChecks.test.ts "M63j-AC1: a proposal that leaves a check out, or changes one, is refused and asked again..." (renamed M63j-AC1 / M63x-AC1); server/src/jobs/featureJobChecks.test.ts nine checkFeatureChecks (FR113) tests deleted with the function [model copying checks, FR113 leave-out/change refusal].
  - M63y (.harness/archive/M63y.md lines 37-39): mobile/src/api/errorMessages.test.ts "describeError for job codes" table row wrong_state removed, pin moved to new test [the "moved on" message].
  - M63z: none.
  - M63za (milestones.md M63za Evidence): mobile/src/app-routing/featureProgressPopup.structure.test.ts "M63t-AC1: FeatureProgressPopup > polls while open and stops on close", "M63t-AC1: Features tab card state words > are their own button..." [pop-up commentary list; tappable card state]; mobile/src/app-routing/featureCards.structure.test.ts "M63c-AC1: closed card testIDs are all rendered", "M63c-AC2: the header toggle calls toggleOpenCard", "M63c-AC3: Open feature button pushes the feature screen"; mobile/src/ui/featureCardsLook.test.ts "M63e-AC1: hint words for closed (3 jobs, 1 job) and open", "M63e-AC2: Open feature button is bordered with teal text"; mobile/src/app-routing/featureCardsLook.structure.test.ts "M63e-AC1: inside the toggle: title, arrow, request, bar, status row, hint", "M63e-AC1: the hint is small grey text from hintTextStyle", "M63e-AC1: the whole closed card is one button...", "M63e-AC2: job rows use cardJobRowStyle ...", "M63e-AC2: Open feature button comes after the jobs box ..." [card tap open/close, Open feature button].
  - No other existing test edited since 8dea6f8f (the remaining 20 test-file changes are additions).

### Validation

- `cd server && bun run typecheck` - PASS, exit 0 (.harness/evidence/M63zb/server-typecheck-after-T4.log)
- full server `bun test` in foreground ~19-file groups from .harness/evidence/M63zb/server-suite-files.txt - 2102 pass / 0 fail, 242 files, 13 groups, at 4b1e3b82 (before T4's two-line edit; the reviewer reruns it once on the final tree)
- `cd mobile && bun run typecheck && bun test` - PASS, 1548 pass / 0 fail, 144 files (.harness/evidence/M63zb-T2-verifier.log)

### Review

- Cycle 1: PASS — tier Top (opus), reason HIGHEST_TASK_TOP, diff d270ed88..6a2404f4, scope FULL; 0 BLOCKER, 0 IMPORTANT, 1 OPTIONAL; log .harness/evidence/M63zb-review.log. Both criteria graded PASS. Reviewer re-ran on 6a2404f4: server typecheck exit 0, mobile typecheck exit 0, full mobile suite 1548 pass 0 fail (144 files), full server suite 2102 pass 0 fail (242 files, 13 groups of up to 19). New keyboard tests fail 10 against d270ed88. AC126 existing-test edits (11 files since 8dea6f8f) match Evidence; featureTryAgainNote.test.ts was new in the batch. Two server groups ran past the 10-min cap and were auto-backgrounded by the runtime (not polled, both exit 0). OPTIONAL 1 recorded under Follow-ups.

### Review Cycles

0

### Follow-ups

- Size/shape: 2 criteria (run it); shape OK (mobile tests over the real screens, plus the batch's typecheck and full suites). Operational signals: none.
- Ordering: Planned 2026-10-30 after requirements commit 0db8b0ef (FR121-FR128, AC124-AC126, AC105 amended), inserted before M64 (suffixed after M63w, not renumbered). Order M63x (server: a feature job's approved checks put into its scenario proposal by code before the model call, the model asked only for other scenarios, same-named model scenarios dropped, total within 3; words holding / ( ) { } \ in model-written steps quoted by code instead of refused; refusal notes name the scenario and step and quote fixed text; FR125-FR126, AC124 part) -> M63y (server and phone: a job screen offers only actions the Mac would accept, a failed action shows the Mac's reason, a feature job stuck before its work started offers Delete job and a link to its feature; FR127, AC124 stuck-job part, AC125 part) -> M63z (server and phone: try again on a paused feature takes an optional note given to the retried step's calls for that try only and kept in the record; FR128, AC124 note part, AC125 part) -> M63za (phone: Given/When/Then/And in theme colours, the feature pop-up live part only, one tap opens a feature card with a boxed arrow for its jobs; FR121-FR123, AC125 part) -> M63zb (phone: text boxes stay above the keyboard on every screen; FR124, AC125 part; then the batch's server and mobile typecheck and full suites, AC126) -> M64 (Mac readiness re-check; a server restart is needed because M63x-M63z change server code and is asked for first and done only with the owner's OK; then the live phone redo starting with try again on paused feature a32f6a77 in test-frontend-4, with an optional note, AC105 amended 2026-10-30). The copied checks and quoting come first because they remove the exact live failure (job 1 of a32f6a77 refused 3 times: a '/' in an invented Given step, then the approved check left out or changed); the stuck-job screen and the try-again note are the way on when a job still sticks, and the note box sits on the feature screen the stuck job links to, so FR127 precedes FR128; the look-only phone changes follow, and the keyboard fix touches every text-box screen and so goes last with the batch-closing suites, as M63t and M63w did.
- Owner check on the iPhone (M64): multi-line typing on job and feature screens, and each text box with the keyboard up; tests are static source checks only.
- KeyboardAvoidingView on setup/settings/job/feature is now enabled={false}, kept only because existing tests require it; removing it needs the owner's OK.
- Handoff after T1, T3 (turn budget); continuation ran T2 and T4 and set REVIEW.
- Review OPTIONAL 1 (cycle 1): the inert KeyboardAvoidingView (enabled={false}, keyboardVerticalOffset with no effect) on setup/settings/job/feature could be re-enabled by a later edit and lift the box twice; leave it (the structure test pins it) or replace with a plain View and update the test (needs the owner's OK).
