TASK M63zd-T2 — job sign-off: labelled count boxes and a tick or cross on each line

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — React Native screen layout plus a pure helper; constrained by existing structure tests that must stay unedited.

Goal:
On the Job screen's "Ready for sign-off" section (mobile/src/app/job/[id].tsx, the block with testID="job-signoff"), put the scenario results and the project-check results each in a rounded lighter box (look.surface) under a small SectionLabel with counts, and start each line with a tick (passed) or a cross (failed) in the same green or red as the line.

Relevant Requirements:
FR129 ("Job sign-off" bullet), AC127, AC128 — .harness/requirements.md lines 1450-1472 and 2440-2451.
Mockup (look only), Option A "job sign-off" artboard: label "Scenarios · 2 passed" above a box of scenario lines, label "Project checks · 1 of 2 passed" above a box of check lines; box background surface, borderRadius 10, padding 12, rows gap 8; each row = a 20px glyph column then the line text, glyph and text both in the pass (look.success) or fail (look.danger) colour.

Acceptance Criteria:
- M63zd-AC2: Mobile tests show that on job sign-off the passed and failed scenarios and project checks sit in lighter boxes under small labels with counts, and each line carries a tick or a cross that matches its pass or fail as well as its green or red; the words and buttons of both job screens are otherwise unchanged (FR129, AC127).

Design (decided; follow it — shaped by existing tests that must stay unedited):
1. Add a pure exported helper in mobile/src/ui/jobsScreen.ts, e.g. `signOffLabels(model: SignOffModel): { scenarios: string; checks: string }` with the FR129 label wording, upper case like M63zc's "CHECKS · n":
   - scenarios: all passed → `SCENARIOS · ${n} PASSED`; otherwise `SCENARIOS · ${passed} OF ${n} PASSED`
   - checks (passed = exitStatus === 0): all passed → `PROJECT CHECKS · ${n} PASSED`; otherwise `PROJECT CHECKS · ${passed} OF ${n} PASSED`
   and a pure exported `resultMark(passed: boolean): string` returning "✓" (tick) for true and "✕" (cross) for false. Do NOT change `toSignOffView` or `SignOffModel` (jobsScreen.test.ts pins them).
2. Screen: under the existing "Ready for sign-off" heading (unchanged), when `signOffModel.scenarios.length > 0` render `<SectionLabel text={labels.scenarios} .../>` (SectionLabel from @/ui/CheckStepsText) and a View box (backgroundColor look.surface, borderRadius 10, padding) containing one row per scenario: flexDirection "row", a mark Text of fixed width (20) showing resultMark(s.passed), then the existing line Text that still renders `{s.line}` in `s.passed ? look.success : look.danger`; the mark Text uses the same colour expression. Same for checks when `signOffModel.checks.length > 0` with `c.exitStatus === 0`, rendering `{c.line}`. When a list is empty, render neither its label nor its box (today nothing shows for an empty list). The line words (`s.line`, `c.line`) are unchanged.
3. Existing tests that MUST stay green unedited (none of them may be edited in this task):
   - jobsScreens.structure.test.ts "M51n-AC3": the slice from "Ready for sign-off" to the FIRST occurrence of "signOffModel.checks" must contain "{s.line}". So the scenarios block must come before any mention of `signOffModel.checks` — compute labels via `signOffLabels(signOffModel)` (no `signOffModel.checks` text) or place the checks label computation after the scenarios block.
   - changeBoxPosition.structure.test.ts "M51zzzh-AC2: the sign-off step is unchanged": the testIDs in the sign-off slice must be exactly ["\"job-signoff\"", "\"signoff-files\"", "{`signoff-file-${f.path}`}", "\"signoff-approve\""] in that order — so DO NOT add any testID inside the sign-off block (do not pass testID to SectionLabel or the boxes there). The onPress list must stay exactly the two existing ones. The slice ends at the first "\n        )}\n" after testID="job-signoff" — keep the section's closing `)}` at its current indentation and do not introduce a line that is exactly 8 spaces + `)}` inside the block before it.
   - jobFiles.structure.test.ts (signoff-files, canShowFiles position), jobsScreens.structure.test.ts, jobQuestionFlow.structure.test.ts, mobile/src/ui/jobsScreen.test.ts.
   If any existing test fails because of your change, STOP and return BLOCKED naming the test file, test name and failing assertion — do not edit it.
4. The approval section was changed by the previous task (M63zd-T1: per-row scenario boxes, NewBadge) — do not touch it.
5. New tests (write first, record red): a NEW unit test file mobile/src/ui/signOffLabels.test.ts (signOffLabels all-passed and some-failed for both lists, zero-length lists, resultMark tick/cross) and new "M63zd-AC2: ..." tests appended to mobile/src/app-routing/jobCheckLayout.structure.test.ts (created by T1; append new describe/it blocks only, do not change T1's tests) asserting on the sign-off slice: two SectionLabel uses fed by signOffLabels, two look.surface boxes with a borderRadius, each row a flexDirection "row" with resultMark(s.passed) / resultMark(c.exitStatus === 0) in the same colour expression as its line (`s.passed ? look.success : look.danger`, `c.exitStatus === 0 ? look.success : look.danger`), `{s.line}` and `{c.line}` still rendered, the "Ready for sign-off" heading and the signoff-approve button still present.

Relevant Files:
- mobile/src/app/job/[id].tsx (sign-off block ~lines 697-760)
- mobile/src/ui/jobsScreen.ts (SignOffModel, toSignOffView ~lines 520-560)
- mobile/src/ui/CheckStepsText.tsx (SectionLabel — use it, do not change it)
- mobile/src/app-routing/jobCheckLayout.structure.test.ts (T1's file; append only)

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.ts
- mobile/src/app-routing/jobCheckLayout.structure.test.ts (append only)
- NEW: mobile/src/ui/signOffLabels.test.ts

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour; words, buttons and handlers unchanged.
- Do not introduce dependencies (text glyphs, no SVG).
- Do not weaken tests. Red → Green → Refactor.
- Phone only; no server or shared code change.
- Run only the Tests command below; never the whole suite, never in the background. Never git stash, commit, or reset.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/ui/signOffLabels.test.ts src/app-routing/jobCheckLayout.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobFiles.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/ui/jobsScreen.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (red run counts, then green run counts, typecheck exit)
- Test result
- Existing-test edits (expected: none)
- Unresolved issues
