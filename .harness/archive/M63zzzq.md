## M63zzzq — A check that a yes-or-no page setting such as a greyed-out button is on or off means what it says, so a frozen check can pass when the page is right

Status: DONE

### Outcome

FR187 (AC186). Fix loop round 2's fix (FR137 steps 3 and 4), during the job-model trial. Run 2026-11-10T00-35-31-021Z-82swzo, diagnosis `.harness/evidence/e2e/2026-11-10T00-35-31-021Z-82swzo/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: job b554f8ee (create src/App.tsx and src/main.tsx) had a correct app (button disabled), but its frozen scenario "Submit button is disabled while input is empty" held `the page has an element "button" with the attribute "disabled" set to "true"`; the step in server/check-menu/typescript/ken-menu.steps.ts (~line 294-301) compares exactly, React renders disabled={true} as disabled="", so it found [""] every time; the worker cannot write disabled="true" under the strict typecheck; checkMenu.ts's "text" blank only checks one non-empty line, so nothing caught it; the loop guard fired after three identical failures, the split was unusable and the job asked a task_question the unattended runner does not answer. Fix (FR187 (1)-(4)): (1) in ken-menu.steps.ts, for a fixed list of HTML boolean attributes (FR187 (1); case-insensitive), "true", "" or the attribute's own name passes when some element with the tag has the attribute (any value), "false" passes when no element with the tag has it, failure messages keep today's form; other attributes keep the exact match; (2) in checkMenu.ts checkMenuProposal, for that step, a boolean attribute's "true"/""/own-name value is rewritten to "true" and "false" kept (case-insensitive) in the returned proposal; any other value is turned down naming the step and saying a yes-or-no attribute takes "true" or "false"; the entry's meaning text describes boolean attributes; phrase and blanks unchanged (menu append-only); one boolean list shared by (1) and (2), or two identical lists pinned equal by a test; (3) tests: through cucumber on the step file (as checkMenuPage.test.ts), <button disabled=""> passes "true", "disabled" and "" and fails "false", a button without it does the opposite, type set to "submit" still exact; checkMenuProposal on run 82swzo's step gives "true", rewrites "disabled" and "" to "true", keeps "false", turns down "yes"; (4) server/scripts/e2e-runner.ts (~line 428) logs q.text ?? q.question for a job question. Unchanged (FR187 (5)): prompts, other menu entries and phrases, the Python menu, the scenario review, red/green stages, loop guard; existing tests' assertions unchanged. Existing tests' assertions unchanged; made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each edit listed in Evidence. Any other existing expect line changing is a stop for the owner. Planned tasks: T0 archive M63zzzo detail to .harness/archive/ (Cheap); T1 boolean attribute rule in ken-menu.steps.ts with cucumber tests (e.g. appended to src/jobs/checkMenuPage.test.ts or a new src/jobs/checkMenuBooleanAttr.test.ts) (Cheap); T2 checkMenuProposal rewrite and refusal, meaning text, shared list, tests (e.g. new src/jobs/checkMenuBooleanAttrProposal.test.ts) (Cheap); T3 e2e-runner.ts question wording with a test in scripts/e2e-runner-job-questions.test.ts (Cheap). Signals: none (production files server/check-menu/typescript/ken-menu.steps.ts, server/src/jobs/checkMenu.ts, server/scripts/e2e-runner.ts; one outcome: a frozen yes-or-no attribute check passes exactly when the page has the setting). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group run in the foreground, never backgrounded: group 1 `bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPage.test.ts`; group 2 `bun test src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuSelectorBlank.test.ts` plus the new test files; group 3 `bun test scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`; then `bun run typecheck`; no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone; once DONE the same test feature runs again (fix loop).

Owns: FR187. Traces to: FR187, AC186, FR163, FR172, FR137, FR150, FR70. Depends on: M63zzzp.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzq.md` — RECORDED; 1 claim mismatch (C9, the e2e test runner in server/scripts/, observed but not claimed)

### Acceptance Criteria

- [x] **M63zzzq-AC1**: Through cucumber on the TypeScript check-menu step file, a page with <button disabled=""> passes the attribute step with "disabled" set to "true", to "disabled" and to "", and fails it set to "false"; a page whose button has no disabled attribute does the opposite; a non-boolean attribute (type set to "submit") still needs the exact value, and failure messages keep the tag, attribute, value and found values (AC186 (a), FR187 (1), (3)).
- [x] **M63zzzq-AC2**: checkMenuProposal, for the attribute step with a boolean attribute, returns the proposal with "true", "" or the attribute's own name (any case) written as "true" and "false" kept; turns down any other value (for example "yes") with a reason naming the step and the two allowed values; leaves non-boolean attributes' values unchanged; run 82swzo's step comes back as "true"; the menu entry's meaning describes boolean attributes while its phrase and blanks are unchanged; the step file and checkMenu.ts use the same boolean list (shared, or pinned equal by a test) (AC186 (b), FR187 (2), (3)).
- [x] **M63zzzq-AC3**: The e2e runner logs and reports a job question with its text field, falling back to its question field, shown by a runner test (AC186 (c), FR187 (4)).
- [x] **M63zzzq-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; any made-up model answer edits are listed in Evidence; prompts, other menu entries, the Python menu and the red/green stages unchanged; the plan replay keeps every accepted id and the red replay its score; server typecheck (`cd server && bun run typecheck`) and the focused test groups (each in the foreground) pass with counts recorded (AC186 (d), FR187 (5)).

### Baseline

6f41a70680951cf9700f3d49bc8b9381640bced6 on m63zzzq-boolean-attribute-check

### Evidence

- T0 archive M63zzzo detail (Cheap, attempt 1, PASS) — commit 8bb413b7; .harness/archive/M63zzzo.md.
- T1 boolean attribute rule in server/check-menu/typescript/ken-menu.steps.ts (Cheap, attempts 1-2, PASS; two Cheap worker logs, which attempt failed was not persisted) — commit b17aa51d; tests server/src/jobs/checkMenuBooleanAttr.test.ts; .harness/evidence/M63zzzq-T1-verifier.log. AC1.
- T2 checkMenuProposal rewrite/refusal, meaning text, exported BOOLEAN_ATTRIBUTES pinned equal to the step file's list (Mid, attempt 3, PASS; routed Mid: ORDINARY_IMPLEMENTATION) — left uncommitted by the previous session, re-verified 2026-11-10: packet Tests exit 0, 76 pass/0 fail (6 files incl. planReplay) and 27 pass/0 fail (5 files), typecheck 0, Tests Weakened NO — commit 20ba5a47; tests server/src/jobs/checkMenuBooleanAttrProposal.test.ts; .harness/evidence/M63zzzq-T2-verifier.log. AC2.
- T3 e2e runner logs q.text ?? q.question (Cheap, attempt 1, PASS) — commit 2b6f009c; test server/scripts/e2e-runner-job-question-text.test.ts; .harness/evidence/M63zzzq-T3-verifier.log. AC3.
- AC4: verifier `git diff 6f41a706 -- 'server/**/*.test.ts'` shows only added lines (new files); no existing expect line changed or removed; no made-up model answer edited. planReplay in T2 run: accepted 40 of 75, 30 context incomplete. Milestone-level run is the reviewer's.
- Task records reconciled into state.json 2026-11-10 (tasks[] was empty after the previous session stopped).

### Validation

Reviewer runs once, from server/, each in the foreground:
1. `bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts`
2. `bun test src/jobs/checkMenuPlainPage.test.ts src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/checkMenuPlainPageMenu.test.ts`
3. `bun test scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-job-question-text.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
4. `bun run typecheck`

### Review

- Cycle 1: PASS — harness:reviewer, tier Mid, model sonnet (ORDINARY_IMPLEMENTATION), range 6f41a706..a15d6b55, 2026-11-10. AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer validation: group 1 73/0, group 2 25/0, group 3 27/0 (planReplay, redReplay included), typecheck clean. Log `.harness/evidence/M63zzzq-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-10 from fix loop round 2 (FR137 steps 3 and 4, job-model trial), run 2026-11-10T00-35-31-021Z-82swzo, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome.
- Interpretation (recorded): "false" passes only when no element with the tag has the attribute (the diagnosis's wording); a raw hidden="false" on a plain page counts as present (HTML's rule).
- Seen in the run, not the cause: the task-split replies were unusable after the loop guard and the job asked a task_question; left for its own plan.
- Still open from M63zzzk: sending a task back to red when the green loop guard fires on an error inside the locked test (its own plan); here the error is in a frozen scenario, which a retry cannot change either.

