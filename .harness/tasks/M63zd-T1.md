TASK M63zd-T1 — job check approval: one surface box per scenario, step word column, "new" as a badge

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION — React Native screen layout plus a pure helper; proven by structure tests and unit tests.

Goal:
On the Job screen's "Check these scenarios" section (mobile/src/app/job/[id].tsx, around line 540), draw the proposal so that each scenario is one rounded surface-colour box: the scenario heading line in bold at the top of the box, then one row per step with the step word (Given/When/Then/And) in the fixed STEP_WORD_COLUMN_WIDTH column in its colour and the step text beside it, and a small "new" badge (not a trailing word) on each step whose `isNew` is true.

Relevant Requirements:
FR129 ("A job's check approval" bullet), AC127, AC128 — .harness/requirements.md lines 1450-1472 and 2440-2451.
Mockup (for look only): Option A "job's check approval" artboard — box: background surface, borderRadius 10, padding 12; heading bold; badge: small pill, paddingHorizontal 8, borderRadius 10, fontSize 11, fontWeight 700, text look.accent on a faint accent background (e.g. look.accent with low opacity, or an existing faint theme role if one exists — check mobile/src/ui/look.ts), text "new".

Acceptance Criteria:
- M63zd-AC1: Mobile tests show that on a job's check approval ("Check these scenarios") the steps are grouped in one surface-colour box per scenario, with the scenario's name in bold above its steps where the Mac sends one, each step's word in its fixed coloured column (And in the new purple, Given, When, Then in FR121's colours), and *new* drawn as a small badge rather than a trailing word (FR129, AC127).

Design (decided; follow it — it is shaped by existing tests that must stay unedited):
1. Keep `pendingProposal` in mobile/src/ui/jobsScreen.ts and its return shape EXACTLY unchanged (jobsScreen.test.ts pins it with toEqual). Heading lines are the lines whose text starts with "Scenario: " (built by its `heading()` helper); words shown stay exactly as today (the heading line text is shown unchanged, just bold).
2. Add a new pure exported helper in mobile/src/ui/jobsScreen.ts, e.g.
   `proposalLineBoxes(lines: PendingProposal["lines"]): Array<{ kind: "scenario" | "step"; first: boolean; last: boolean }>`
   one entry per line, same order: a box starts at index 0 and at every "Scenario: " heading line; `first` is true on a box's first line, `last` true on a box's last line (the line before the next heading, or the final line). No scenarios at all → all lines are one box. Unit-test it in a NEW test file (e.g. mobile/src/ui/proposalLineBoxes.test.ts): grouped shape (2 scenarios with steps), no-heading shape, and the fallback shape pendingProposal returns for unexpected counts (headings then flat steps).
3. The screen MUST keep rendering through `proposal.lines.map(` and must keep the literal `{line.text}` (e.g. `line={line.text}`) inside the slice from "Check these scenarios" to `testID="job-approve"` — existing test jobsScreens.structure.test.ts "M51n-AC3" requires both and may NOT be edited. So the box is drawn per row: each line renders a row View with backgroundColor look.surface and horizontal padding; the box's first row gets the top corner radius (borderTopLeftRadius/borderTopRightRadius 10), top padding and a top margin; its last row gets the bottom corner radius and bottom padding. Heading rows: bold (fontWeight "700", look.text). Step rows: flexDirection "row", word Text with width STEP_WORD_COLUMN_WIDTH coloured via `checkStepRow(line.text, look)` (mobile/src/ui/stepKeywords.ts) — `row.word ?? ""` with `row.colour ?? look.textBody` — text Text flex 1, look.textBody at STEP_TEXT_OPACITY, then the badge when `line.isNew`.
4. Put the reusable pieces in mobile/src/ui/CheckStepsText.tsx: a `NewBadge({ look, style? })` component rendering the word "new" as the pill, and a step-row component (e.g. `StepRow({ line, look, style, isNew })`). IMPORTANT placement: add every new export AFTER `export function StepLineText` (end of file). checkBox.structure.test.ts slices the file between `export function CheckText` / `export function SectionLabel` / `export function StepLineText`; nothing new may be inserted between those. Do not change CheckText, SectionLabel or StepLineText. If StepLineText is no longer used anywhere, keep it exported anyway (do not delete it).
5. No new testIDs are required; do not remove or rename any existing testID. The TextInput, Approve and Reject buttons, objection and sent-back blocks, their order and handlers stay exactly as they are. The section must still close with the exact text "\n        )}\n" after its block (changeBoxPosition.structure.test.ts slices on it) — keep the existing indentation of the section's closing `)}`.
6. Existing-test edit allowed (owner "Approved" of Option A, AC128 — pins "new" as a trailing word): mobile/src/app-routing/stepKeywords.structure.test.ts test "M63za-AC1: job scenario approval lines use StepLineText and keep the new suffix". Update it to the FR129 replacement: it should assert the approval rows use the step-row component (or checkStepRow) with `line={line.text}` and that "new" is drawn via NewBadge when `line.isNew`, and no longer the `"  ${line.label}"` suffix. Keep the test's name prefix "M63za-AC1:" (you may append " (FR129: new as a badge)"). NO OTHER existing test file may be edited. If any other existing test fails because of your change, STOP and return BLOCKED naming the test file, test name and failing assertion — do not edit it.
7. New AC1 structure test: add a NEW file mobile/src/app-routing/jobCheckLayout.structure.test.ts (read job/[id].tsx and CheckStepsText.tsx as text, like checkBox.structure.test.ts does) with tests named "M63zd-AC1: ..." asserting in the approval slice: rows use look.surface and a radius from proposalLineBoxes' first/last, the heading row is fontWeight "700", step rows use the STEP_WORD_COLUMN_WIDTH word column via checkStepRow (directly or via the step-row component), the badge is NewBadge when line.isNew and the `${line.label}` suffix is gone; and in CheckStepsText.tsx that NewBadge renders "new" with fontSize 11 and a borderRadius. Also a unit assertion (in the proposalLineBoxes test file or a new mobile/src/ui test) that checkStepRow("And x", look).colour === look.stepAnd and Given/When/Then map to look.accent/look.warningText/look.danger for both chatLook and the coding look (see mobile/src/ui/checkBox.test.ts for how looks are imported).

Relevant Files:
- mobile/src/app/job/[id].tsx (approval section ~lines 540-600; imports at top)
- mobile/src/ui/jobsScreen.ts (pendingProposal ~lines 207-257)
- mobile/src/ui/CheckStepsText.tsx
- mobile/src/ui/stepKeywords.ts (checkStepRow, stepKeywordColour)
- mobile/src/ui/look.ts (Look roles: surface, text, textBody, accent, stepAnd ...)
- Existing tests that must stay green unedited: mobile/src/app-routing/jobsScreens.structure.test.ts, changeBoxPosition.structure.test.ts, jobQuestionFlow.structure.test.ts, checkBox.structure.test.ts, featureCheckLayout.structure.test.ts, mobile/src/ui/jobsScreen.test.ts, mobile/src/ui/checkBox.test.ts

Files Allowed To Change:
- mobile/src/app/job/[id].tsx
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/CheckStepsText.tsx
- mobile/src/app-routing/stepKeywords.structure.test.ts (only the one test named in Design 6)
- NEW: mobile/src/app-routing/jobCheckLayout.structure.test.ts
- NEW: mobile/src/ui/proposalLineBoxes.test.ts (or similarly named new test file under mobile/src/ui/)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour. Words, buttons, handlers, order and data on the Job screen are unchanged apart from the layout above. Sign-off section is NOT part of this task — do not touch it.
- Do not introduce dependencies.
- Do not weaken tests. Red → Green → Refactor: write the new tests first and record their failing run, then implement.
- Phone only; no server or shared code change.
- Do not run the whole mobile suite; run only the Tests command below. Never run anything in the background. Never git stash, commit, or reset.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/app-routing/jobCheckLayout.structure.test.ts src/ui/proposalLineBoxes.test.ts src/app-routing/stepKeywords.structure.test.ts src/app-routing/jobsScreens.structure.test.ts src/app-routing/changeBoxPosition.structure.test.ts src/app-routing/jobQuestionFlow.structure.test.ts src/app-routing/checkBox.structure.test.ts src/app-routing/featureCheckLayout.structure.test.ts src/ui/jobsScreen.test.ts src/ui/checkBox.test.ts && bun run typecheck
(If you name the new unit test file differently, use that name in place of src/ui/proposalLineBoxes.test.ts and say so.)

Return:
- Summary
- Files changed
- Tests run (red run counts, then green run counts, typecheck exit)
- Test result
- Existing-test edits: file, test name, before/after of each changed assertion
- Unresolved issues
