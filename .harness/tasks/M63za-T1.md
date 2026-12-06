TASK M63za-T1 (tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: a new shared render helper plus four call sites on two screens; pure-helper and structure-test oracle)

Goal:
Everywhere the phone shows a check's steps - plan approval and the feature screen's checks and per-job checks (mobile/src/app/feature/[id].tsx), and a job's scenario approval (mobile/src/app/job/[id].tsx) - the step words Given, When, Then and And at the start of a step line are each drawn in their own colour taken from the app's existing theme (Look) colours. The rest of each line, and the check's name line, are unchanged (same text, same colour as today).

Relevant Requirements:
FR121 (.harness/requirements.md:1384-1389), AC125 (:2395-2402), AC126 (:2403-2409).

Acceptance Criteria:
- M63za-AC1: Mobile tests show the words Given, When, Then and And are each drawn in their own colour from the app's existing theme colours wherever a check's steps show (plan approval, feature screen, a job's checks, its scenario approval), with the rest of each line and the check's name unchanged (FR121, AC125).

Design (follow it):
- New pure module mobile/src/ui/stepKeywords.ts:
  - `type StepKeyword = "Given" | "When" | "Then" | "And"`.
  - `stepLineParts(line: string): { keyword: StepKeyword | null; rest: string }` - keyword set only when the line starts with exactly one of those four words followed by a space (case-sensitive); then `rest` is everything after the keyword INCLUDING the leading space, so keyword + rest === line. Otherwise keyword null and rest === line.
  - `checkLines(text: string): Array<{ keyword: StepKeyword | null; rest: string }>` - splits a check's text (as built by scenarioText in mobile/src/ui/featureJobChecks.ts: name on the first line, then one step per line) on "\n"; the FIRST line is always the name: keyword null, rest = the whole line (even if a name starts with "Given "). Later lines go through stepLineParts.
  - `stepKeywordColour(keyword: StepKeyword, look: Look): string` - Given -> look.accent, When -> look.warningText, Then -> look.danger, And -> look.textSecondary. (Each is an existing Look token; in both chatLook and codingLook(os) the four values are pairwise different.)
- New component mobile/src/ui/CheckStepsText.tsx exporting:
  - `CheckText({ text, style, look, testID })` - renders today's single `<Text style={style} testID={testID}>` for a check, with its children being, per line from checkLines(text), the line's keyword (if any) in a nested `<Text style={{ color: stepKeywordColour(kw, look) }}>` followed by the rest as plain string, lines joined by "\n" - so the whole visible string is exactly `text`, and the outer style/colour (today's) applies to the name and the rest of each line.
  - `StepLineText({ line, style, look, children? })` (or similar) for one already-split step line such as the job scenario approval's `line.text` (`${keyword} ${text}` from pendingProposal in mobile/src/ui/jobsScreen.ts); keyword coloured via stepLineParts, rest unchanged; a "Scenario: ..." heading line has no keyword and is unchanged. The job screen's `{line.isNew ? `  ${line.label}` : ""}` suffix stays as it is.
- Call sites: mobile/src/app/feature/[id].tsx plan approval per-job checks (~362-374, testID feature-plan-job-${j.number}-check-${i}), its plan-section check fallback (~376-382) if it renders check text, feature checks (~431-440, testID feature-check-${i}), per-job checks in the Jobs section (~574-586, testID feature-job-${r.number}-check-${i}); mobile/src/app/job/[id].tsx scenario approval lines (~522-535). Keep every testID, style and text exactly as today; only the keyword's colour changes. Change nothing else on either screen (in particular not the job screen's pop-up or the try-again box).

Relevant Files:
- mobile/src/ui/look.ts (Look tokens; chatLook ~68-107, codingLook ~111-155)
- mobile/src/ui/featureJobChecks.ts (scenarioText ~38-58)
- mobile/src/ui/jobsScreen.ts (pendingProposal ~207-252)
- mobile/src/app/feature/[id].tsx, mobile/src/app/job/[id].tsx
- Existing structure tests that read these screens' source (do not edit): mobile/src/app-routing/featurePlan.structure.test.ts, featureJobChecks.structure.test.ts, featureJobChecksFeature.structure.test.ts and any other mobile/src/app-routing/*.structure.test.ts that reads feature/[id].tsx or job/[id].tsx.

Files Allowed To Change:
- mobile/src/ui/stepKeywords.ts (new), mobile/src/ui/CheckStepsText.tsx (new)
- mobile/src/app/feature/[id].tsx, mobile/src/app/job/[id].tsx
- mobile/src/ui/stepKeywords.test.ts (new), mobile/src/app-routing/stepKeywords.structure.test.ts (new)
- .harness/evidence/M63za-T1-red.log, .harness/evidence/M63za-T1-worker.log

Constraints:
- Other tasks run at the same time in this working tree on OTHER files (mobile/src/ui/FeatureProgressPopupView.tsx, mobile/src/app/jobs.tsx, mobile/src/ui/featureCards.ts and their tests). Do not touch them, and ignore them in git status.
- New tests (name them "M63za-AC1: ..."): (1) pure: stepLineParts for each of the four keywords, for a line with no keyword, for "Givenness ..." (no keyword), and keyword+rest === line; checkLines keeps the first line as the name even when it starts with "Given "; stepKeywordColour gives four pairwise-different values for chatLook and for codingLook("ios"), each equal to the named token; (2) structure (read source text, follow the style of existing mobile/src/app-routing/*.structure.test.ts): each of the four call sites renders its check/step text through CheckText / StepLineText with its testID kept, and CheckStepsText.tsx colours the keyword with stepKeywordColour.
- Existing tests: none expected to change (FR121 is not in AC126's list). If any existing test fails, do NOT edit it: stop and return BLOCKED naming the file, test name, failing assertion and why.
- Build it red, green, refactor: write the new tests first, save the failing run to .harness/evidence/M63za-T1-red.log (`2>&1 | tee`), implement, tidy, save the green run to .harness/evidence/M63za-T1-worker.log.
- Run tests in the foreground only. Do not run the full mobile suite or typecheck.
- Follow existing patterns. No new dependencies. Do not weaken tests. Do not touch server/ or shared/. Do not touch untracked reports/ and research_notes/. Do not git stash, commit, or push.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/mobile):
bun test src/ui/stepKeywords.test.ts src/app-routing/stepKeywords.structure.test.ts src/app-routing/featurePlan.structure.test.ts src/app-routing/featureJobChecks.structure.test.ts src/app-routing/featureJobChecksFeature.structure.test.ts src/ui/featureJobChecks.test.ts src/ui/featureJobChecksFeature.test.ts src/ui/jobsScreen.test.ts

Return:
- Summary
- Files changed
- Existing-test edits (file, test name, before/after) - expected none
- Tests run (and red-run log path)
- Test result (pass/fail counts)
- Unresolved issues
