## M63zzzzzzo — A check that an ordinary attribute is "false" means the attribute is not there: a new menu step for "no element with this tag has this attribute", and such proposals are rewritten (or, for "true", turned down) in code before review

Status: DONE

### Outcome

FR252 (AC251). Fix loop round 8's fix (FR137 steps 3 and 4). Run 2026-11-18T03-41-08-382Z-zwi331, diagnosis `.harness/evidence/e2e/2026-11-18T03-41-08-382Z-zwi331/diagnosis.md`, the proposed fix in both parts as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, job 2 "Add text input field" (f3729905); job 1 (f7d5200c) passed. The runner picked "No, keep the input clean without placeholders"; the approved, frozen scenario "Verify input does not have a placeholder attribute" ended with `Then the page has an element "input" with the attribute "placeholder" set to "false"`. The built input had no placeholder (`found: [null]`), but "placeholder" is not on BOOLEAN_ATTRIBUTES so the step (server/check-menu/typescript/ken-menu.steps.ts ~300-329) falls through to the literal comparison `values.some((v) => v === text)`; it failed twice the same way and the job was called stuck. Real server idle (not a busy-server stall). Cause in code: the menu entry meaning (server/src/jobs/checkMenu.ts ~164-167) gives "false" the "none has it" meaning for yes-or-no attributes; the FR187 block of checkMenuProposal (~786-806) returns early for attributes not on BOOLEAN_ATTRIBUTES; the menu has no "attribute not there" step. Fix: (1) append `Then the page has no element {string} with the attribute {string}` (blanks tag, attribute) to TYPESCRIPT_MENU after the first 14 entries, with an example matching only its own phrase, and define it in ken-menu.steps.ts: passes when at least one element with the tag exists and none carries the attribute (name lower-cased, any value); plain failure message otherwise (no element / found values). Python menu has no attribute step: unchanged. (2) in the FR187 block, for an attribute not on BOOLEAN_ATTRIBUTES and not word-valued (aria-*, data-*, contenteditable, draggable, spellcheck): value "false" (any case) rewritten to the new step with the same tag and attribute when the new step is on the offered menu; value "true" (any case) turned down through the existing boolRefusal path with a reason naming the real value to write or the new step. Reword the entry meaning's yes-or-no sentence so "false" means "none has it" only for yes-or-no attributes and name the new step for "no such attribute"; keep the sentences "Some element with this tag has the attribute set to exactly this value." and ' For "class", the same class names in any order count.' word for word. The existing step definition is not changed. (3) tests: this run's proposal (input/placeholder/"false") becomes the new step; the new step passes on an input without placeholder and fails on one with it and on a page without the tag; aria-expanded "false" unchanged; placeholder "true" turned down; checkMenuBooleanAttrProposal.test.ts cases unchanged. Existing test assertions: none to change (checkMenu.test.ts checks the first 14 entries, length >= 14, one definition per phrase and examples matching only their own phrase; checkMenuClassAttr.test.ts:103-104 check two meaning sentences that stay; checkMenuBooleanAttr.test.ts:103 runs `type` "true" straight through the step definition, which does not change; no existing proposal test sets an ordinary attribute to "true"/"false"). No known-good reply is out of date (none uses "true"/"false" on an ordinary attribute).

Owns: FR252. Traces to: FR252, AC251, FR163, FR187, FR137, FR150. Depends on: M63zzzzzzn.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzo.md - RECORDED: C16 observed; 4 of 115 files attributed; 2 claim mismatches: untracked server/fixtures/ files from other runs (this run's six zwi331 fixtures are tracked), and ken-menu.steps.ts under server/check-menu/ not named by an architecture Location line.

### Acceptance Criteria

- [x] **M63zzzzzzo-AC1**: New absence step: TYPESCRIPT_MENU has `Then the page has no element {string} with the attribute {string}` after the first 14 entries, defined once in ken-menu.steps.ts; run through cucumber it passes on a page whose "input" has no placeholder, and fails with a plain message on an input that has a placeholder (found values shown) and on a page with no "input" (AC251, FR252 (1), (3)).
- [x] **M63zzzzzzo-AC2**: Proposal fix before review: checkMenuProposal rewrites this run's step (`input` / `placeholder` / "false", also "FALSE") to the new absence step with the same tag and attribute; `placeholder` "true" is turned down with a reason naming what to write instead; `aria-expanded`, `data-state`, `contenteditable`, `draggable` and `spellcheck` set to "false" or "true" pass through unchanged; yes-or-no attributes keep today's handling; the reworded menu meaning keeps its exact-value and "class" sentences (AC251, FR252 (2), (3)).
- [x] **M63zzzzzzo-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema, check name or cap changed, the first 14 menu entries and the existing attribute step definition unchanged, the Python menu unchanged and no known-good reply changed; this run's plan-replay and red-test fixtures are committed; server typecheck and the focused test groups pass with counts recorded (AC251).

### Baseline

97abbfbeb7c55cdf3e692b6140072583589a88af on m63zzzzzzo-attribute-absent-step

### Evidence

- T1 — FR252 (1) absence menu step + definition   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 0feba74e; verifier `.harness/evidence/M63zzzzzzo-T1-verifier.log` (21/0, typecheck 0, replay 16/0)
- T2 — FR252 (2) proposal rewrite / turn-down    Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 17639a9f (committed by the cut-off coordinator before recording; re-verified independently 2026-11-18: 66/0, typecheck 0, replay 16/0, no test weakened) `.harness/evidence/M63zzzzzzo-T2-verifier.log`, `.harness/evidence/M63zzzzzzo-T2-verifier-rerun.log`
- T3 — AC3 evidence                              Cheap (BOUNDED_LOW_RISK), attempt 1, PASS — `.harness/evidence/M63zzzzzzo-T3-evidence.log`, verifier `.harness/evidence/M63zzzzzzo-T3-verifier.log`
- M63zzzzzzo-AC1: `server/src/jobs/checkMenuAbsentAttr.test.ts` (cucumber-run pass / plain failures); TYPESCRIPT_MENU appended entry and ken-menu.steps.ts new step (0feba74e).
- M63zzzzzzo-AC2: `server/src/jobs/checkMenuAbsentAttrProposal.test.ts` (false/FALSE rewritten; true/TRUE turned down naming the absence step; aria-expanded, data-state, contenteditable, draggable, spellcheck unchanged; yes-or-no unchanged; meaning sentences kept) (17639a9f).
- M63zzzzzzo-AC3: T3 log — no existing test file modified, no removed expect line; no prompt/schema/Python menu/known-good/fixture path changed; checkMenu.ts no `phrase:` removed, no cap changed; steps file additions only; six zwi331 fixtures (3 plan-replay, 3 red-test) tracked since 97abbfbe; groups 33/0, 41/0, 177/0, absent-attr 17/0, replay 16/0, typecheck exit 0.

### Validation

- `cd server && bun test src/jobs/checkMenu.test.ts src/jobs/checkMenuBooleanAttrProposal.test.ts src/jobs/checkMenuBooleanAttr.test.ts src/jobs/checkMenuClassAttr.test.ts`
- `cd server && bun test src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPage.test.ts src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts`
- `cd server && bun test src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun test src/jobs/checkMenuAbsentAttr.test.ts src/jobs/checkMenuAbsentAttrProposal.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1 (2026-11-18): PASS. Tier Mid (sonnet), reason MID_TASK_IN_DIFF (T1, T2 Mid/sonnet; T3 Cheap/haiku), diff 97abbfbe..3b43eb60, whole milestone. Per-criterion AC1-AC3 all PASS. Findings 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran groups 33/0, 41/0, 177/0 (gateCorpus+planReplay+redReplay), absent-attr 17/0, typecheck 0. Log .harness/evidence/M63zzzzzzo-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-18 from fix loop round 8 (FR137 steps 3 and 4), run 2026-11-18T03-41-08-382Z-zwi331, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); both proposed parts (new "attribute not there" menu step, proposal rewrite/turn-down for ordinary attributes) plus regression tests as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the new step is appended after the first 14 menu entries so the order test stands; the rewrite only fires when the new step is on the offered menu; the word-valued names are the diagnosis's list (aria-*, data-*, contenteditable, draggable, spellcheck); the existing step definition is not changed. No known-good reply is out of date.
- Fixtures: only this run's red and plan-replay fixtures committed at planning; other untracked fixtures and pre-existing untracked/modified files left alone (ownership unclear).
- Implementation phase 2026-11-18: milestones.md was 4873 lines; archived M63zzzzzzm (4873 -> 4813 = -72 +12). Still over 400 lines because 356 archived stubs keep their full Outcome text; nothing else is archivable (M63zzzzzzn most recently settled, M63zzzzzzo active, M64 BLOCKED).
- Implementation continuation 2026-11-18: previous coordinator cut off after committing T2 unrecorded; T2 re-verified independently (PASS) before acceptance. milestones.md still ~4800 lines; nothing further archivable.
