## M63zzzzzs — A frozen check that a page element's class is set to some class names passes when the element has the same class names in any order

Status: DONE

### Outcome

FR235 (AC234). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-15T09-18-52-186Z-se8wof, diagnosis `.harness/evidence/e2e/2026-11-15T09-18-52-186Z-se8wof/diagnosis.md`, its proposed fixes 1 and 2 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 1 (Tailwind and React setup) done; job 2 ("Add header", d9ec55c9) task 2 used all 5 attempts (the combined task had already failed 3 the same way before the split) on frozen scenario "App component uses centered layout": `Then the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"` -> AssertionError, found ["flex min-h-screen items-center justify-center"]. Lint, typecheck and the protected unit test src/App.test.tsx (expect(html).toContain('flex min-h-screen items-center justify-center')) passed. The scenario writer reordered the class names; the step in server/check-menu/typescript/ken-menu.steps.ts (~297-316) compares `values.some((v) => v === text)`, so no div met both; the locked-check send-back was skipped (a menu job has no step code to rewrite). Fix (FR235 (1)): in that step, after the FR187 boolean branch, when the lower-cased attribute name is `class`, split text and each element's value on /\s+/ (dropping empties) and pass when some element's set of class names equals the expected set (same size and every name present; order, repeats, extra spaces ignored); failure message form unchanged. Other attributes keep the exact match. Update the entry's meaning in server/src/jobs/checkMenu.ts (~165) to add that for "class" the same class names in any order count; phrase, blanks and example unchanged. The Python menu (ken_menu_steps.py) has no attribute step: unchanged. Fix (FR235 (2)): new test src/jobs/checkMenuClassAttr.test.ts using cucumber on the step file as checkMenuPage.test.ts does: div class="flex min-h-screen items-center justify-center" passes "min-h-screen flex items-center justify-center" and "  justify-center  flex min-h-screen items-center "; fails "min-h-screen flex items-center" (one missing) and "min-h-screen flex items-center justify-center p-4" (one added); `input` `type` set to a reordered or near value still fails (exact); meaning text contains the any-order wording. Existing test assertions: none to change. Checked at planning: no test asserts the old meaning text ("exactly this value" appears only in checkMenu.ts); checkMenuPage.test.ts's class case uses the single name "box", which matches as before; checkMenuBooleanAttrProposal.test.ts checks only that meaning contains '"true"' and '"false"'. Any existing expect line changing is a stop for the owner. Planned tasks: T1 FR235 (1)+(2) step change, meaning text and new test (Cheap); T2 AC checks and focused groups (Cheap). Signals: none (one outcome, 2 production files). Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started by the build. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR235. Traces to: FR235, AC234, FR187, FR165, FR137, FR150. Depends on: M63zzzzzr.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzs.md` — RECORDED: 4 of 71 files attributed (rest untracked/uncommitted pre-existing work); C16 and C9 observed; 0 edges; 1 claim mismatch (uncommitted C9 file server/scripts/e2e-runner-package.test.ts observed but not claimed).

### Acceptance Criteria

- [x] **M63zzzzzs-AC1**: Class names in any order: through cucumber on the TypeScript menu step file, a div with class="flex min-h-screen items-center justify-center" (run 2026-11-15T09-18-52-186Z-se8wof's shape) passes `the page has an element "div" with the attribute "class" set to "min-h-screen flex items-center justify-center"` and the same names with extra spaces, and fails with one class name missing or one added (AC234, FR235 (1), (2)).
- [x] **M63zzzzzs-AC2**: Other attributes unchanged: a non-class attribute (e.g. input type) is still matched exactly and yes-or-no attributes behave as FR187 says; the menu entry's meaning text says that for "class" the same class names in any order count, with phrase, blanks and example unchanged; the Python menu is unchanged (AC234, FR235 (1)).
- [x] **M63zzzzzs-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt or schema changed except the one menu meaning line; server typecheck and the focused test groups pass with counts recorded (AC234).

### Baseline

151d3e117ca80dcdcbaf1bf3ba8bcbf3fb4e5f31 on m63zzzzzs-class-names-any-order

### Evidence

- M63zzzzzs-AC1: checkMenuClassAttr.test.ts "passes the same class names in any order, with extra spaces" (div class="flex min-h-screen items-center justify-center" passes "min-h-screen flex items-center justify-center" and "  justify-center  flex min-h-screen items-center ", 3 scenarios passed) and "fails a class value with one name missing or one name added" (2 scenarios failed, message `no "div" element has it (found: [...])`); red before the step change (both any-order scenarios failed with found ["flex min-h-screen items-center justify-center"]) - .harness/evidence/M63zzzzzs-T1-worker.log; rerun pass G1 29/0 - .harness/evidence/M63zzzzzs-T1-verifier.log
- M63zzzzzs-AC2: checkMenuClassAttr.test.ts "keeps the exact match for other attributes" (input type "text " / " text" fail, exact "text" passes; data-mode "a b" vs "b a" fails; button disabled "true" passes per FR187) and the meaning test (old first sentence kept, ` For "class", the same class names in any order count.` appended); git diff on checkMenu.ts:165 shows only the appended sentence, phrase/blanks/example unchanged; server/check-menu/python unchanged - .harness/evidence/M63zzzzzs-T1-verifier.log
- M63zzzzzs-AC3: `git diff 151d3e11 --stat -- server/src server/check-menu` = ken-menu.steps.ts (+11) and checkMenu.ts (+1/-1) plus the new test file; no existing test file changed; no prompt or schema file changed (only the one menu meaning line); G1 29/0, G2 54/0, G3 29/0 (incl. planReplay + redReplay), typecheck exit 0 - .harness/evidence/M63zzzzzs-T1-verifier.log

Tasks:
- T1 FR235 (1)+(2) class set-compare step, meaning sentence, checkMenuClassAttr.test.ts: Cheap (BOUNDED_LOW_RISK), attempt 1, PASS, verifier PASS; commit f0af6681
- T2 (AC checks and focused groups) not run as a separate worker task: the T1 verifier ran every validation group and the AC3 diff checks.

### Validation

- `cd server && bun test src/jobs/checkMenuClassAttr.test.ts src/jobs/checkMenuPage.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts`
- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPlainPage.test.ts`
- `cd server && bun test src/jobs/checkMenuInteraction.test.ts src/jobs/checkMenuSelectorBlank.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS, tier Mid (sonnet; review floor over the Cheap-routed T1); scope whole milestone (`git diff 151d3e117ca80dcdcbaf1bf3ba8bcbf3fb4e5f31 d2b420aa`). AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran: G1 29/0, G2 54/0, G3 29/0 (incl. planReplay + redReplay), typecheck 0; full suite not run (owner 2026-10-18 focused tests only).

### Review Cycles

0

### Follow-ups

- Planned 2026-11-15 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-15T09-18-52-186Z-se8wof, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); diagnosis fixes 1 and 2 as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): "same class names" means the same set (repeats ignored), so an extra name fails as well as a missing one; the class rule applies after the FR187 boolean branch (class is not a boolean attribute); only the TypeScript menu has the attribute step. No plan-reply or red-test fixtures added: the new test drives the step file directly.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear), as at M63zzzzzr planning.
- T1 interpretation: the any-order sentence is appended after the existing meaning; the old first sentence ("...set to exactly this value.") is kept byte-identical as AC2 requires, so for class it reads slightly loosely next to the new sentence.
- T1 verifier observation: no test for a repeated class name or for an element with no class attribute (code drops empties, uses a Set, and skips undefined values; not required by AC1-AC3).
- milestones.md: archived M63zzzzzq at this phase (moved unchanged to .harness/archive/M63zzzzzq.md); file still far over 400 lines because of the 330+ archived summaries.
