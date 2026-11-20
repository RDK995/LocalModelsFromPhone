TASK  M63zzzzzzy-T1  (tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzy-rules.txt first; every line applies.

Goal:
A check-menu "selector" blank (the click step `I click {string}` and any other menu step whose blank type is "selector") refuses values that are not real CSS selectors, via one exported rule function that a later task (T2) will reuse from server/src/jobs/lockedFailure.ts.

Relevant Requirements:
FR261 (1) and (3) in .harness/requirements.md (grep -n 'FR261'); AC260. Background: .harness/evidence/e2e/2026-11-20T22-50-04-409Z-1ba3r7/diagnosis.md ("Proposed fix" point 1).

Acceptance Criteria:
- M63zzzzzzy-AC1: checkBlank("selector", ...) in server/src/jobs/checkMenu.ts (case "selector", ~line 620) keeps its existing checks and existing refusal text FIRST (empty / multi-line / >200 chars still return exactly the current message), then refuses:
  (a) a known non-CSS pseudo-class: :contains(, :has-text(, :text(, :visible, :hidden, :eq(, and jQuery :first / :last (note: :first-child, :last-child, :first-of-type, :last-of-type are standard CSS and must be accepted);
  (b) any other :name or ::name pseudo not in a standard CSS pseudo-class / pseudo-element list (write the list as a constant; include at least the common ones: hover active focus focus-within focus-visible visited link checked disabled enabled required optional read-only read-write placeholder-shown default indeterminate valid invalid in-range out-of-range empty root target first-child last-child only-child first-of-type last-of-type only-of-type nth-child nth-last-child nth-of-type nth-last-of-type not is where has lang dir any-link scope defined autofill, and pseudo-elements before after first-line first-letter placeholder selection marker backdrop file-selector-button), ignoring text inside quotes ('...' or "...") and inside [...] attribute brackets, so a[href='http://x'] is accepted;
  (c) a value happy-dom throws on as a selector (e.g. use happy-dom's Window document.querySelector inside try/catch; a throw means refuse). Note: happy-dom 20.12.0 does NOT throw on :contains(...) etc., so (a)/(b) are the main rule.
  The refusal text starts "is not a CSS selector", names the pseudo-class found (e.g. ":contains"), and says that to click a button by its text use `I click the button with the text {string}`.
  The rule lives in ONE exported function (suggested: `export function nonCssSelectorReason(value: string): string | undefined` returning the refusal text or undefined; you may also export a boolean helper), placed where lockedFailure.ts can import it without an import cycle (checkMenu.ts or a new small module, e.g. server/src/jobs/cssSelector.ts — your choice; check that lockedFailure.ts importing it creates no cycle).
- M63zzzzzzy-AC3 (the selector half): a NEW test file server/src/jobs/checkMenuCssSelector.test.ts covers: button:contains('Delete') and button:contains('Second Item') refused with text naming the button-text step `I click the button with the text {string}`; :has-text(, :visible, :eq( refused; input[type=text], li:nth-child(2) button, #x, form button.primary, ul > li:first-child, a[href='http://x'] and input:not([disabled]) accepted — both through the exported rule and through checkBlank("selector", ...); and this run's job 3 proposal refused by checkMenuProposal with a reason naming its scenario and step. The proposal source is the committed fixture server/fixtures/plan-replies/replies/2026-11-20T22-50-04-409Z-1ba3r7__95e1145b__plan-1.json (its context holds the approved scenarios of job 3); load it with loadPlanReplyFixtures from server/src/jobs/planReplay.ts (pattern: server/src/jobs/planAcceptAlertTextArg.test.ts lines ~33-48) and build a proposal for checkMenuProposal from those scenarios in the shape checkMenuProposal accepts (see how server/src/jobs/checkMenuSelectorBlank.test.ts and other checkMenu*.test.ts call checkMenuProposal, including the menu/commands options). Assert ok === false and the reason names the scenario name (e.g. "Verify clicking delete removes the item from the list") and the step/value (button:contains('Delete')).

Relevant Files:
- server/src/jobs/checkMenu.ts (checkBlank ~540-625, checkMenuProposal ~748, blank-check use ~891)
- server/src/jobs/checkMenuSelectorBlank.test.ts (existing; read for patterns; do NOT edit)
- server/src/jobs/planReplay.ts, server/src/jobs/planAcceptAlertTextArg.test.ts (fixture loading pattern)
- server/fixtures/plan-replies/replies/2026-11-20T22-50-04-409Z-1ba3r7__95e1145b__plan-1.json (read only)
- server/src/jobs/lockedFailure.ts (read only here; T2 will import your function)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/cssSelector.ts (new, optional)
- server/src/jobs/checkMenuCssSelector.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Before finishing, check that across .harness/e2e/known-good and server/fixtures no currently-accepted selector value is newly refused other than this run's two :contains values (planning found none); existing check-menu tests must still pass unchanged.

Tests:
cd server && bun test src/jobs/checkMenuCssSelector.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuImpossibleOrder.test.ts src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuAbsentAttr.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuConsole.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary (name the exported function and its module)
- Files changed
- Tests run (each command, exit status, pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
