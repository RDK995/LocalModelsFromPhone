## M63zd — A job's check approval and sign-off use the same check layout, with new as a badge and a tick or cross on each line, and the batch's full mobile suite passes

Status: DONE

### Outcome

FR129 on the phone, second slice (AC127 job check-approval and sign-off part), then the end of batch (AC128). Split from FR129 with M63zc (see M63zc's outcome). Building on M63zc's shared layout (step word column, And purple, surface-colour check box): on a job's check approval ("Check these scenarios", FR66, FR125) the steps are grouped in one box per scenario, with the scenario's name in bold above its steps where the Mac sends one, and *new* shown as a small badge instead of a word at the end of the line; on job sign-off (FR69) the passed and failed scenarios and project checks sit in lighter boxes under small labels with counts, each line with a tick or a cross as well as its green or red. Then AC128: mobile typecheck and the full mobile suite pass with counts recorded. Likely files (re-check from source): mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.ts or its scenario/sign-off helpers, the shared check-box component from M63zc. Existing tests (AC128): an existing test may be updated only where it pins the layout FR129 replaces (And in the secondary grey; a check's text as one text block; "new" as a trailing word), covered by the owner's "Approved" of the Option A mockups 2026-10-30, and each such edit is listed by file and test name in Evidence; any other existing-test edit needs the owner's OK first - stop and ask. New tests are added freely. Every source-changing task is itself built red, green, refactor. Focused tests only in this milestone (owner 2026-10-18); mobile typecheck and the full mobile suite run once, here, at the end of the batch (AC128). Mockups: canvas https://claude.ai/artifact/SWMqKt4kqQKqUeWhrUvA94, artboards "A · Keyword column" and "A on 1"-"A on 4". Unchanged (FR129): the words shown, buttons and what they do, the screens' order and data, light and chat-mode looks other than the new purple, and the floating settings button. Phone only (C1); no server change, so no server restart.

Owns: FR129. Traces to: FR129, FR66, FR69, FR125, AC127, AC128.

### Architecture

C1

### As-Built

- .harness/as-built/M63zd.md — RECORDED: 7 of 10 files attributed, C1 observed, 1 edge observed, no claim mismatches

### Acceptance Criteria

- [x] **M63zd-AC1**: Mobile tests show that on a job's check approval ("Check these scenarios") the steps are grouped in one surface-colour box per scenario, with the scenario's name in bold above its steps where the Mac sends one, each step's word in its fixed coloured column (And in the new purple, Given, When, Then in FR121's colours), and *new* drawn as a small badge rather than a trailing word (FR129, AC127).
- [x] **M63zd-AC2**: Mobile tests show that on job sign-off the passed and failed scenarios and project checks sit in lighter boxes under small labels with counts, and each line carries a tick or a cross that matches its pass or fail as well as its green or red; the words and buttons of both job screens are otherwise unchanged (FR129, AC127).
- [x] **M63zd-AC3**: End of batch (AC128): `cd mobile && bun run typecheck` and the full mobile `bun test` suite pass with counts recorded; every existing test edited since M63zc's Baseline pins the layout FR129 replaces (And in the secondary grey; a check's text as one text block; "new" as a trailing word) and is listed by file and test name in Evidence, and no other existing test was edited without the owner's OK (AC128).

### Baseline

11185547280cf081ce5032162d4bdf10d42939eb on m63zd-job-check-layout

### Evidence

Tasks:
- T1 - job check approval: per-row look.surface scenario boxes (corners from new proposalLineBoxes first/last), bold heading row, StepRow with the step word in the STEP_WORD_COLUMN_WIDTH column via checkStepRow, NewBadge pill instead of the trailing "new"; pendingProposal unchanged   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS: red 5 pass / 7 fail / 1 error, green 135 / 0, typecheck 0. Verifier .harness/evidence/M63zd-T1-verifier.log exit 0, files all allowed, Tests Weakened NO. Commit ea5757bb.
- T2 - job sign-off: SectionLabel from new signOffLabels (SCENARIOS · n PASSED / n OF m PASSED; PROJECT CHECKS · ...), look.surface boxes, each row resultMark tick/cross in the line's success/danger colour; empty lists draw nothing; no testID added   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS: red 6 / 4 / 1 error, green 115 / 0, typecheck 0. Verifier .harness/evidence/M63zd-T2-verifier.log exit 0, files all allowed, no existing-test edit, Tests Weakened NO. Commit 68a08fcd.
- T3 - AC128 end of batch (navigator, foreground): `bun run typecheck` exit 0; `bun test` exit 0, 1602 pass / 0 fail, 18068 expect() calls, 151 files - .harness/evidence/M63zd-AC3-full-suite.log (HEAD 68a08fcd).

Criteria evidence:
- M63zd-AC1: mobile/src/app-routing/jobCheckLayout.structure.test.ts M63zd-AC1 tests (rows look.surface with corners from proposalLineBoxes first/last; heading row fontWeight 700; step rows STEP_WORD_COLUMN_WIDTH via checkStepRow; NewBadge when line.isNew, ${line.label} suffix gone; NewBadge fontSize 11 + borderRadius); mobile/src/ui/proposalLineBoxes.test.ts (one box per scenario, no-heading, fallback shape; checkStepRow And -> look.stepAnd, Given/When/Then -> accent/warningText/danger for chatLook and codingLook); stepKeywords.structure.test.ts M63za-AC1 (edited, AC128) - .harness/evidence/M63zd-T1-verifier.log (135/0, typecheck 0)
- M63zd-AC2: mobile/src/ui/signOffLabels.test.ts M63zd-AC2 (SCENARIOS · n PASSED / n OF m PASSED, PROJECT CHECKS · ..., zero-length, resultMark tick U+2713 / cross U+2715); jobCheckLayout.structure.test.ts M63zd-AC2 (two SectionLabels fed by signOffLabels, two look.surface boxes borderRadius 10, rows flexDirection row with resultMark(s.passed)/resultMark(c.exitStatus === 0) in the line's success/danger colour, {s.line} {c.line} heading and signoff-approve kept); unchanged words/buttons: jobsScreens.structure M51n-AC3, changeBoxPosition M51zzzh-AC1/AC2 (sign-off testIDs and onPress list), jobFiles, jobQuestionFlow all green unedited - .harness/evidence/M63zd-T2-verifier.log (115/0, typecheck 0)
- M63zd-AC3: HEAD 68a08fcd: `bun run typecheck` exit 0; `bun test` exit 0, 1602 pass / 0 fail, 18068 expect() calls, 1602 tests across 151 files - .harness/evidence/M63zd-AC3-full-suite.log. Existing test files modified since M63zc Baseline fe96e0c1 (git diff --diff-filter=M): featureJobChecksFeature.structure.test.ts, stepKeywords.structure.test.ts, look.test.ts, lookDirectionD.test.ts, stepKeywords.test.ts - each edit listed under existing_test_edits / Evidence; no other existing test edited

Existing tests edited since M63zc's Baseline (all listed):
1. mobile/src/ui/lookDirectionD.test.ts "Direction D values (M32-AC1, M32-AC2)": TABLE + stepAnd, BOARD + #6D28D9 #C4B5FD (M63zc-T1, owner OK 1)
2. mobile/src/ui/look.test.ts "chat look (M27c-AC1)": FR59_CHAT + stepAnd, ROLES_ADDED_AFTER_INVENTORY + stepAnd (M63zc-T1, owner OK 1)
3. mobile/src/ui/stepKeywords.test.ts "M63za-AC1: four different theme colours for <name>": And textSecondary -> stepAnd (M63zc-T1, AC128: And in grey)
4. mobile/src/ui/look.test.ts "coding look (M27c-AC1)": DIRECTION_D_CODING + #C4B5FD (M63zc-T1, owner class-level OK 2)
5. mobile/src/app-routing/featureJobChecksFeature.structure.test.ts "M63l-AC2: the checks label sits in the Jobs section": "Checks:" -> "CHECKS · " (M63zc-T3, owner class-level OK 2)
6. mobile/src/app-routing/stepKeywords.structure.test.ts "M63za-AC1: job scenario approval lines use StepLineText and keep the new suffix" -> renamed "M63za-AC1: job scenario approval lines use StepRow and draw new as a NewBadge (FR129: new as a badge)": <StepLineText -> <StepRow, "  ${line.label}" suffix -> not ${line.label} plus <NewBadge in CheckStepsText.tsx; line={line.text} kept (M63zd-T1, AC128: new as a trailing word)

### Validation

- For the reviewer (focused, owner 2026-10-18): `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/jobCheckLayout.structure.test.ts src/ui/proposalLineBoxes.test.ts src/ui/signOffLabels.test.ts src/app-routing/stepKeywords.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobFiles.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/checkBox.structure.test.ts src/app-routing/featureCheckLayout.structure.test.ts src/ui/jobsScreen.test.ts src/ui/checkBox.test.ts && bun run typecheck`. Commits 11185547..HEAD on m63zd-job-check-layout: T1 ea5757bb, T2 68a08fcd.
- AC128 full mobile suite (already run once here; do not re-run in full unless needed): `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test` -> typecheck 0; 1602 pass / 0 fail across 151 files.

### Review

- Cycle 1 (2026-10-30): PASS. Tier Mid, model sonnet (HIGHEST_TASK_MID), diff 11185547..8e4a7223, full scope. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran the focused command (12 files): 152 pass, 0 fail; mobile typecheck exit 0; full mobile suite not re-run, recorded log .harness/evidence/M63zd-AC3-full-suite.log (1602 pass, 0 fail, 151 files at 68a08fcd) read. Non-blocking note: proposalLineBoxes recomputed per row (already an OPTIONAL follow-up).

### Review Cycles

0

### Follow-ups

- Size/shape: 3 criteria (run it); shape OK (mobile tests over the real job screen, plus the batch's mobile typecheck and full suite). Operational signals: none (about 3 production files, 3 worker tasks).
- Ordering: Planned 2026-10-30 after requirements commit 12540a84 (FR129, AC127-AC128, AC105 amended: the M64 run waits until AC127-AC128 pass), inserted before M64 after M63zb (suffixed, not renumbered). Order M63zc (phone: the shared check layout - step word in its own coloured column with And in a new theme purple, each check in a surface-colour box with its name in bold, the "CHECKS · n" label, the purple's 4.5:1 contrast test - drawn on plan approval and the feature screen; FR129, AC127 part) -> M63zd (phone: the same layout on a job's check approval, grouped one box per scenario with *new* as a badge, and on job sign-off with labelled count boxes and tick/cross lines; FR129 complete, AC127 rest; then mobile typecheck and the full mobile suite, AC128) -> M64 (read-only readiness re-check including that the bundle host serves the FR129 code, any restart only with the owner's OK; phone step list re-checked for the new layout; then the owner's phone session). The shared layout and theme role come first on the two feature screens the owner was looking at when he asked for it; the job screens reuse it and close the batch with the full mobile suite, as M63zb did.
- Owner class-level OK 2026-10-30 (recorded verbatim in M63zc's Follow-ups, "RESOLVED 2026-10-30 (owner decision, class-level") also applies here: existing-test edits that only add the And purple role (stepAnd) to a test's colour/role data list, or only replace an FR129-superseded literal with its FR129 replacement wording, need no further stop; no assertion logic changes; each listed by file and test name in Evidence. Anything else still stops and asks.
- Owner check on the iPhone (M64): the 'new' badge is drawn on each new step line (where the old trailing word was); the mockup drew it beside the scenario name - the heading line keeps its words 'Scenario: <name> - new/keeps working' in bold.
- OPTIONAL: proposalLineBoxes(proposal.lines) is recomputed per row in job/[id].tsx (O(n^2) on a handful of lines).
- M63zb archived to .harness/archive/M63zb.md this phase (milestones.md 3036 -> 2983 lines; archive 64 lines = 65-line section less its trailing blank line, stub 12).
