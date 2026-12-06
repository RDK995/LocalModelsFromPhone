TASK M63zc-T3 — Draw the check box, the "CHECKS · n" label and the bolder job titles on plan approval and the feature screen

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "screen wiring in a 650-line React Native screen; proof is source-structure tests (no render tests in this repo), so the oracle is weaker than a unit test".

Goal:
Wire the shared check box (CheckText, reworked by T2) and the new SectionLabel into mobile/src/app/feature/[id].tsx, which holds both plan approval (the `plan.kind === "plan"` branch, about lines 358-449) and the feature screen's Jobs section and Feature checks card. Words, buttons, button behaviour, data and order stay exactly as they are.

Relevant Requirements:
FR129 (Each check; Labels; Jobs), FR107, FR109, FR117, AC127, AC128. Milestone M63zc-AC1, M63zc-AC2, M63zc-AC4.
Mockup reference (intent only; do not fetch): artboards "A on 1"-"A on 4".

Settled interfaces (from T1 and T2, already committed; read mobile/src/ui/CheckStepsText.tsx to confirm; T2 constants: STEP_WORD_COLUMN_WIDTH = 52, STEP_TEXT_OPACITY = 0.85; helper checkStepRow(line, look) in stepKeywords.ts):
- `CheckText({ text, look, testID, style? })` now draws its own rounded surface box with the name bold and step rows; it sets its own colours, so callers pass only font family/size in `style`.
- `SectionLabel({ text, look, style?, testID? })` draws a small capital label from the `text` it is given; the caller writes the wording.
- `Look.stepAnd` exists.

Acceptance Criteria (current line numbers from a navigator read; re-check):
- The two "Checks:" labels (plan branch ~line 381; Jobs section ~line 601) become `<SectionLabel text={`CHECKS · ${n}`} look={look} testID=... />` where n is that job's check count (the length of the same array the following `.map` renders) and the text is written literally in [id].tsx as `CHECKS · ${...}` (U+00B7 middle dot, single spaces). testIDs: `feature-plan-job-${j.number}-checks-label` and `feature-job-${r.number}-checks-label`. Shown under the same condition as today (only when that job has checks).
- The three CheckText call sites (~384, ~458, ~604) pass `style={[styles.line, font]}` or similar (no colour), keep their testIDs and keys unchanged.
- A job's number and title: on plan approval `styles.planTitle` becomes `fontWeight: "700"` and a larger fontSize (17; it is 15 today). In the Jobs section, the job row's number/title Text (find it near ~line 580) gets the same bold, larger style (reuse planTitle or a shared style). The text shown is unchanged.
- A job's description (`j.request`, ~368) and "Builds on" line (`j.buildsOn`, ~370) stay `look.textSecondary` and additionally get `opacity: JOB_DETAIL_OPACITY`, a new exported constant in mobile/src/ui/CheckStepsText.tsx (or stepKeywords.ts) whose value is strictly less than `STEP_TEXT_OPACITY` (e.g. 0.7 if STEP_TEXT_OPACITY is 0.85), so they read dimmer than the checks' step text. Do the same for the Jobs section's description line if one exists there.
- The plan branch's fallback `plan.checksText` (~line 400, shown only when jobChecks === null, old plans) stays as it is.
- NEW structure test mobile/src/app-routing/featureCheckLayout.structure.test.ts (pattern: mobile/src/app-routing/featureJobChecksFeature.structure.test.ts reads the screen as source). Tests named "M63zc-AC2: ..." / "M63zc-AC1: ..." / "M63zc-AC4: ...". Assert: SectionLabel imported and used with `CHECKS · ${` in both the plan branch (before the `feature-checks` card) and after `testID="feature-jobs"`; both label testIDs present; no "Checks:" literal remains; CheckText call sites pass no `color:` in their style; planTitle has fontWeight "700" and fontSize greater than 15; JOB_DETAIL_OPACITY applied to the request and buildsOn lines; and a pure unit assertion that JOB_DETAIL_OPACITY < STEP_TEXT_OPACITY. Also assert unchanged words and buttons (M63zc-AC4): the screen source still contains "Feature checks", "no check", and every button testID listed in mobile/src/app-routing/featurePlan.structure.test.ts "has every testID" (import or copy that list, do not edit that test).
- Also add three assertions to mobile/src/app-routing/checkBox.structure.test.ts (a NEW file from T2 in this milestone, so freely editable; name them "M63zc-AC1: ..."/"M63zc-AC2: ..."): (i) in CheckText, the caller's `style` comes FIRST in each Text style array (e.g. `[style, {` ) so the component's colours and weights override it; (ii) the step-word Text is rendered for every step row, including a line with no step word, as `row.word ?? ""` (or equivalent) so the fixed-width column is kept; (iii) SectionLabel's body does not contain "CHECKS" (the wording comes from the caller). Read CheckStepsText.tsx to match its actual source shape; do not change CheckStepsText.tsx except to add JOB_DETAIL_OPACITY.
- Red first: write the new test, run it, see it fail, then implement.

Existing-test edit ALLOWED (exactly this one; list it in your return by file, test name and exact line):
- mobile/src/app-routing/featureJobChecksFeature.structure.test.ts, test "M63l-AC2: the checks label sits in the Jobs section" (line 28): change the literal `"Checks:"` to `"CHECKS · "` (U+00B7). Nothing else in that test or file changes. Owner class-level OK 2026-10-30 (replace an FR129-superseded literal with its FR129 wording).
Any OTHER existing test that fails: do not edit it; stop and return BLOCKED naming the file and test. (Exception, same owner OK, also list it: an edit that ONLY replaces the literal "Checks:" with "CHECKS · " in another assertion.)

Relevant Files:
- mobile/src/app/feature/[id].tsx (import at line 26; plan branch 358-449; Feature checks card 451-467; Jobs section ~560-615; StyleSheet 633-650)
- mobile/src/ui/CheckStepsText.tsx, mobile/src/ui/stepKeywords.ts
- mobile/src/app-routing/featureJobChecksFeature.structure.test.ts, featurePlan.structure.test.ts, featureScreen.structure.test.ts, featureFinish.structure.test.ts (must stay green)

Files Allowed To Change:
- mobile/src/app/feature/[id].tsx
- mobile/src/ui/CheckStepsText.tsx (only to add the exported JOB_DETAIL_OPACITY constant, if you put it there)
- mobile/src/ui/stepKeywords.ts (only to add JOB_DETAIL_OPACITY, if you put it there instead)
- mobile/src/app-routing/featureCheckLayout.structure.test.ts (new)
- mobile/src/app-routing/checkBox.structure.test.ts (add the three assertions only)
- mobile/src/app-routing/featureJobChecksFeature.structure.test.ts (the one literal only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour, words, buttons, handlers or data. No new dependencies. Do not weaken tests.
- Do not touch .harness/ except your worker log under .harness/evidence/. Do not commit; do not use git stash.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/app-routing/featureCheckLayout.structure.test.ts src/app-routing/featureJobChecksFeature.structure.test.ts src/app-routing/featurePlan.structure.test.ts src/app-routing/featureScreen.structure.test.ts src/app-routing/featureFinish.structure.test.ts src/app-routing/checkBox.structure.test.ts src/app-routing/stepKeywords.structure.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, exact lines)
- Tests run
- Test result (with pass/fail counts and the red run's failure)
- Unresolved issues
