## M63zzzzzzy — A click step's address must be a real CSS selector: refused when the checks are written, and an already-locked one stops the job at once as an impossible check

Status: DONE

### Outcome

FR261 (AC260). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-20T22-50-04-409Z-1ba3r7, diagnosis `.harness/evidence/e2e/2026-11-20T22-50-04-409Z-1ba3r7/diagnosis.md`, both code parts of the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. Job 3 of e2e-list-screen went stuck: its locked checks clicked `button:contains('Delete')` and `button:contains('Second Item')`, jQuery-only selectors the click step can never match; the selector blank check (server/src/jobs/checkMenu.ts case "selector") accepted them and impossibleCheckOf (server/src/jobs/lockedFailure.ts) did not count "the page has no element matching" as impossible, so the task burned every turn, two retries and a split before a dead-end task question. After this milestone a non-CSS selector is refused at proposal time with a hint to use `I click the button with the text {string}`, and a locked one makes the job stuck after its first attempt through FR259 (3)'s route.

Owns: FR261. Traces to: FR261, AC260, FR166, FR259, FR137, FR150. Depends on: M63zzzzzzx.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzzy.md` — RECORDED — 6/138 files attributed; component C16; 1 edge; no claim mismatches

### Acceptance Criteria

- [x] **M63zzzzzzy-AC1**: Selector refused at proposal: checkBlank("selector", ...) keeps its existing checks and refusal text first, then refuses (a) a known non-CSS pseudo-class (:contains(, :has-text(, :text(, :visible, :hidden, :eq(, jQuery :first / :last), (b) any other :name / ::name pseudo outside a standard CSS pseudo-class / pseudo-element list, ignoring text in quotes and in [...] attribute brackets, and (c) a value happy-dom throws on as a selector; the refusal starts "is not a CSS selector", names the pseudo-class found and says to click a button by its text use `I click the button with the text {string}`; the rule lives in one exported function shared with AC2 (AC260, FR261 (1)).
- [x] **M63zzzzzzy-AC2**: Impossible check: impossibleCheckOf also returns the failure when the message reads `the page has no element matching "X"` (or the same message from any menu step naming a selector) and X fails AC1's rule, so the job becomes stuck after its first attempt through FR259 (3)'s existing route (task_locked_check_impossible event, plain reason, no retry, split or task question); a valid X such as "#x" still returns null (AC260, FR261 (2)).
- [x] **M63zzzzzzy-AC3**: Tests (new files only): button:contains('Delete') and button:contains('Second Item') refused naming the button-text step; :has-text(, :visible, :eq( refused; input[type=text], li:nth-child(2) button, #x, form button.primary, ul > li:first-child, a[href='http://x'] and input:not([disabled]) accepted; this run's job 3 proposal (fixture 2026-11-20T22-50-04-409Z-1ba3r7__95e1145b) refused by checkMenuProposal naming its scenario and step; impossibleCheckOf non-null for this run's real failure output (from the run folder's job log) and null for "#x" (AC260, FR261 (3)).
- [x] **M63zzzzzzy-AC4**: Git diff of existing test files from Baseline is empty (no existing test or assertion changes, including checkMenuSelectorBlank.test.ts and jobsImpossibleCheck.test.ts's "#x" null case); no prompt, reply schema or server route changed; no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups (check-menu tests, jobsImpossibleCheck, planReplay + redReplay) pass with counts recorded (AC260).

### Baseline

62cfc53ee4be1b606f7dffc8c4edbd0866d2f7b8 on m63zzzzzzy-css-selector-only

### Evidence

- T1 — shared CSS selector rule + checkBlank (AC1 a/b, AC3 selector half)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 0acf71d2. New server/src/jobs/cssSelector.ts (exports nonCssSelectorReason, isCssSelector; imports only happy-dom), server/src/jobs/checkMenu.ts case "selector" (old checks and text first, then the rule), new server/src/jobs/checkMenuCssSelector.test.ts (refused / accepted lists through the rule and checkBlank; fixture 2026-11-20T22-50-04-409Z-1ba3r7__95e1145b__plan-1 refused by checkMenuProposal naming "Verify clicking delete removes the item from the list", step `When I click {string}` and `button:contains('Delete')`). Verifier: 7 check-menu files 44 pass 0 fail; typecheck exit 0; planReplay+redReplay 16 pass; red seen in a temp copy (2 of 4 fail at HEAD). Verifier flagged AC1(c) untested, closed by T1b. Log `.harness/evidence/M63zzzzzzy-T1-verifier.log`.
- T1b — happy-dom syntax branch test (AC1 c)   Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — commit 2154ce7b. New server/src/jobs/checkMenuCssSelectorSyntax.test.ts: asserts happy-dom throws on "div >", "a[", ">>", "div,", "#", "a((" (no ':' in any), then nonCssSelectorReason and checkBlank refuse each with the same "is not a CSS selector ..." text naming the button-text step. Verifier: 6 pass 0 fail (2 files); typecheck exit 0; planReplay+redReplay 16 pass. Log `.harness/evidence/M63zzzzzzy-T1b-verifier.log`.
- T2 — impossibleCheckOf counts a no-element failure on a non-CSS selector (AC2, AC3 impossible half)   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit fdf9dbb1. server/src/jobs/lockedFailure.ts (uses isCssSelector; IMPOSSIBLE_CHECK_FRAGMENTS and jobs.ts unchanged), new server/src/http/jobsImpossibleSelector.test.ts (real run 1ba3r7 job 3 output non-null naming the selector; "#x" and "li:nth-child(2) button" null; job route: stuck after one worker attempt, one task_locked_check_impossible event, no retry, split or task question). Verifier: 13 pass 0 fail (with jobsImpossibleCheck.test.ts); typecheck exit 0; planReplay+redReplay 16 pass; red seen in a temp copy (3 fail at HEAD, route test 2 worker attempts instead of 1). Log `.harness/evidence/M63zzzzzzy-T2-verifier.log`.
- AC4: `git diff 62cfc53e -- '*.test.ts'` on tracked files empty (all three verifiers); no prompt, reply schema, server route, fixture or known-good reply changed; this run's 8 plan-replay and red-test fixtures were committed at planning (62cfc53e).

### Validation

- `cd server && bun test src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuImpossibleOrder.test.ts src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuAbsentAttr.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuConsole.test.ts`
- `cd server && bun test src/jobs/checkMenuCssSelector.test.ts src/jobs/checkMenuCssSelectorSyntax.test.ts`
- `cd server && bun test src/http/jobsImpossibleCheck.test.ts src/http/jobsImpossibleSelector.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (reason IMPLEMENTATION_DIFF_MID_ONLY), diff 62cfc53e..c3398ddc; AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; log `.harness/evidence/M63zzzzzzy-review.log`. Reviewer noted the Validation commands needed `./` path prefixes to match files under bun.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-20 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-20T22-50-04-409Z-1ba3r7, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both traps' fixes as one milestone (one or two tasks: shared selector rule + checkBlank, then impossibleCheckOf).
- Existing test assertions: none to change. Any existing test changing, or any expect line changing, is a stop for the owner.
- Checked at planning: happy-dom 20.12.0 querySelector does not throw on button:contains('Delete'), :has-text(...), :visible, :eq(1) or :text(...), so the named list and the standard pseudo list are the main rule; the library parse only catches syntax errors.
- Checked at planning: across .harness/e2e/known-good and server/fixtures, the only selector-like values containing ':' are this run's two :contains values; no known-good reply is affected.
- Interpretation (recorded): the diagnosis's optional point 3 needs no work (point 1 plus the hint covers it); no prompt change.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Size check at pickup: 4 criteria; shape: AC3 runs checkMenuProposal on a real proposal and T2's test drives the job HTTP route; complexity signals: none.
- Archived M63zzzzzzw to `.harness/archive/M63zzzzzzw.md` at the open of this phase (milestones.md 5032 -> 4935 lines: 109-line section replaced by a 12-line stub; archive 108 lines = section minus its trailing blank). The file stays over 400 lines: the rest are archived stubs plus M63zzzzzzx (protected, most recently settled), this milestone (active) and M64 (BLOCKED).
- T1b and T2 ran concurrently on disjoint files; each verifier was told the other's file set.
- T2's test holds the real failure output as a constant (the run's job log is untracked); its comment says verbatim, but the stack line's path is shortened from the owner's home folder (not asserted on). Cosmetic.
- impossibleCheckOf takes X up to the last double quote in the message; fine for today's messages, would over-capture if a message ever carried more quoted text after the selector.
- Pre-existing untracked files outside .harness (e.g. server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, untracked server/fixtures captures) left alone; not this milestone's.

