TASK M63zc-T2 — The shared check box: step word in its own fixed coloured column, name in bold, and the "CHECKS · n" label

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "rework of a shared React Native component; layout is only provable by source-structure tests plus pure helper tests, so the oracle is weaker than a unit test (not easily verified)".

Goal:
Rework `CheckText` in mobile/src/ui/CheckStepsText.tsx so that one check (its text = name on line 1, then one step per line) draws as its own rounded box in the theme's surface colour: the name in bold on top, then one row per step with the step word (Given/When/Then/And) in a narrow FIXED-WIDTH column in its colour and the step's text beside it in a flexible column, so a wrapped line sits under the step text, not under the step word. Step text is a little dimmer than the name. Also add a small capital label component (SectionLabel) for the "CHECKS · n" label. The screens are NOT changed in this task (task T3 wires them).

Relevant Requirements:
FR129 (Steps; Each check; Labels), AC127. Milestone M63zc-AC1 (step word drawn separately from its text in a fixed-width column; And in look.stepAnd; Given/When/Then in FR121's colours via stepKeywordColour), M63zc-AC2 (rounded box with look.surface, name bold above steps, step text dimmer than the name, "CHECKS · n" label).
Mockup reference (for intent only; do not fetch): artboard "A · Keyword column".

Settled interface from task T1 (already committed): `Look.stepAnd` exists, and `stepKeywordColour(keyword, look)` in mobile/src/ui/stepKeywords.ts returns accent/warningText/danger/stepAnd for Given/When/Then/And. Use it; do not re-map colours.

Acceptance Criteria:
- `CheckText` keeps its name and keeps accepting `text`, `look`, `testID` and an optional `style` (StyleProp<TextStyle>) that callers use for font family / size only; the component sets its own colours and weights after the caller's style so the caller cannot recolour the name or steps. The `testID` goes on the OUTER box View.
- Outer box: a View with `backgroundColor: look.surface`, a rounded corner (borderRadius about 10), inner padding (about 10-12) and a small top margin.
- Name (first line): a Text, `fontWeight: "700"` (bold), colour `look.text`.
- Each step line: a row View (`flexDirection: "row"`). The step word is its own Text with a fixed `width` taken from an exported constant `STEP_WORD_COLUMN_WIDTH` (a number, about 48-56) and colour `stepKeywordColour(word, look)`. The step text is a separate Text with `flex: 1`, colour `look.textBody` and an `opacity` from an exported constant `STEP_TEXT_OPACITY` (a number, 0.75-0.9) so it reads a little dimmer than the name. The step text must NOT start with the space that currently follows the step word (stepLineParts returns rest = " a ..."); trim that one leading space for display. A line with no step word keeps an empty word column of the same width so the text still lines up.
- New `SectionLabel({ text, look, style?, testID? })` component in the same file: a small capital label (fontSize about 11, `letterSpacing` about 1, `fontWeight: "600"`, colour `look.textSecondary`) that renders the `text` it is given, with the optional testID on its Text. The wording (e.g. `CHECKS · ${n}`) is written by the caller (task T3 writes `CHECKS · ${count}` literally in the screen, U+00B7 middle dot, single spaces; M63zd reuses SectionLabel for other labels), so SectionLabel must NOT build or change the wording itself.
- Any new pure logic (the trimmed step text / row model, e.g. an exported `checkStepRow(line, look)` returning { word, text, colour }) lives in mobile/src/ui/stepKeywords.ts (no react-native import there) and is unit-tested in a NEW file mobile/src/ui/checkBox.test.ts: a step line "And d" yields word "And", text "d" and colour look.stepAnd; "Given a"/"When b"/"Then c" give accent/warningText/danger; a line without a step word yields word null and its full text; the name line is not split.
- NEW structure test mobile/src/app-routing/checkBox.structure.test.ts reads mobile/src/ui/CheckStepsText.tsx as source (the pattern of mobile/src/app-routing/stepKeywords.structure.test.ts) and asserts: backgroundColor look.surface and a borderRadius on the box; fontWeight "700" on the name; flexDirection "row" for step rows; `width: STEP_WORD_COLUMN_WIDTH` on the step-word Text; `flex: 1` and `STEP_TEXT_OPACITY` on the step text; testID on the outer View; SectionLabel renders its `text` prop with fontWeight "600" and look.textSecondary. Name tests "M63zc-AC1: ..." / "M63zc-AC2: ...".
- `StepLineText` (used by the job screen; M63zd will rework it) stays behaviourally unchanged.
- The existing test mobile/src/app-routing/stepKeywords.structure.test.ts "M63za-AC1: CheckStepsText colours the keyword with stepKeywordColour" requires CheckStepsText.tsx to contain the strings `stepKeywordColour(`, `checkLines(` and `stepLineParts(` — keep the component calling those (do not edit that test).
- Red first: write the new tests, see them fail, then implement.

Relevant Files:
- mobile/src/ui/CheckStepsText.tsx, mobile/src/ui/stepKeywords.ts, mobile/src/ui/look.ts (Look roles)
- mobile/src/app-routing/stepKeywords.structure.test.ts (pattern; must stay green)
- mobile/src/app/feature/[id].tsx and mobile/src/app/job/[id].tsx (callers; read only)

Files Allowed To Change:
- mobile/src/ui/CheckStepsText.tsx
- mobile/src/ui/stepKeywords.ts
- mobile/src/ui/checkBox.test.ts (new)
- mobile/src/app-routing/checkBox.structure.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Do NOT edit any existing test file; if an existing test fails, stop and return BLOCKED naming it.
- Do not edit the screens. Do not touch .harness/. Do not commit; do not use git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/ui/checkBox.test.ts src/app-routing/checkBox.structure.test.ts src/ui/stepKeywords.test.ts src/app-routing/stepKeywords.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (with pass/fail counts and the red run's failure)
- Unresolved issues
