## M63zzzzu — In a menu job, a scenario review objection that no rewrite can answer (about a put-in feature check, or about the menu's only Given step) is set aside instead of sent back, and a check value holding a line break is ruled out by the reply form and refused with the value shown escaped on one line

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzu.md` — RECORDED; components C16 (context C4, C5, C6, C7); 0 claim mismatches

### Acceptance Criteria

- [x] **M63zzzzu-AC1**: Run 2026-11-12T14-26-47-866Z-smr8pj's scenario review verdict (its three reasons word for word, from the run folder's job record) against a scripted TypeScript menu job whose proposal holds two put-in feature checks and one own scenario, each with given only "the project folder has a package.json", passes the review: one review request, one scenario_review_unanswerable_objection_set_aside event naming all three scenarios, the job waiting_for_you with the proposal offered and no review_objection (AC216, FR217 (1)).
- [x] **M63zzzzu-AC2**: Bounds of (1): a reason naming a put-in feature check marked untestable still goes to FR130's send-back; an own-scenario reason that says "Given" but also quotes a When or Then phrase of that scenario, one that does not mention the Given (e.g. "(3) the steps are in the wrong order"), one against a scenario whose given holds more than one step, or one from a menu with more than one Given phrase is sent back as today with no set-aside event; a verdict mixing a set-aside reason and a kept reason sends back only the kept reason; a job with the menu off is unchanged (AC216, FR217 (1), (4)).
- [x] **M63zzzzu-AC3**: menuProposalSchema's step args items carry pattern ^[^\n\r]*$; checkMenuProposal refusing a text value "line one\nline two" gives a one-line reason showing the value JSON-escaped and saying it holds a line break; a refused value with no line break (e.g. "bad name!") reads exactly as today (AC216, FR217 (2)).
- [x] **M63zzzzu-AC4**: git diff of existing test files from Baseline changes no expect line; prompts unchanged and the schema changed only by the args pattern; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC216, FR217 (4), (5)).

### Baseline

14ab363878c83334ecc23311ff23c1ee4b07e1ef on m63zzzzu-unanswerable-objection-set-aside

### Evidence

- Tasks (2026-11-12, implementation phase):
  - T1 — archive M63zzzzs detail to .harness/archive/M63zzzzs.md (state file over 400 lines)   Cheap (haiku) attempt 1, PASS — routed Cheap: BOUNDED_LOW_RISK. Orchestrator cmp IDENTICAL (body of archive vs HEAD lines 3713-3766), 4308 -> 4255 lines. Commit 92f749bf.
  - T2 — FR217 (1) set-aside (jobs.ts exported helper unanswerableObjections + inline block between the FR172 (5) browser set-aside and FR139, menu jobs only, event scenario_review_unanswerable_objection_set_aside; new src/http/scenarioReviewUnanswerableObjection.test.ts, 10 tests)   Mid (sonnet) attempt 3, PASS — routed Mid: ORDINARY_IMPLEMENTATION. Commit 7d8aa181. Verifier `.harness/evidence/M63zzzzu-T2-verifier.log`: http group (6 files) 38 pass/0 fail, replays 20/0, typecheck 0.
  - T3 — FR217 (2) one-line values (checkMenu.ts argStr pattern ^[^\n\r]*$ on args items only; line-break blank refusal JSON-escaped with "holds a line break"; new src/jobs/checkMenuLineBreak.test.ts, 7 tests, red 4 fail before change)   Cheap (haiku) attempt 1, PASS — routed Cheap: BOUNDED_LOW_RISK. Commit aafa6c27. Verifier `.harness/evidence/M63zzzzu-T3-verifier.log`: menu group (6 files) 77 pass/0 fail, jobsCheckMenu 5/0, replays 20/0, typecheck 0.
- AC1: T2 (7d8aa181) src/http/scenarioReviewUnanswerableObjection.test.ts "AC1: the real verdict of the stuck run..." (lines 167-177): verdict literal byte-equal to the run's job record model_calls.3.reply (verifier compared); one review request, one set-aside event naming all three scenarios, waiting_for_you, no review_objection — `.harness/evidence/M63zzzzu-T2-verifier.log`.
- AC2: same file, tests at lines 179 (untestable feature check -> checks_sent_back_untestable, no set-aside), 187/195 (says Given but quotes the When / Then step -> sent back), 203 ("(3) the steps are in the wrong order" -> sent back), 210 (given of two steps via library phrase `the name {string}` -> sent back), 218 (two-Given menu; helper-level with an invented second Given, since TYPESCRIPT_MENU and PYTHON_MENU each have exactly one Given — verifier confirmed checkMenu.ts lines 30, 293), 226 (mixed verdict: one event naming only the set-aside scenario, send-back holds only the kept reason), 241 (menu off -> sent back, no event) — `.harness/evidence/M63zzzzu-T2-verifier.log`.
- AC3: T3 (aafa6c27) src/jobs/checkMenuLineBreak.test.ts: pattern value asserted on the args items, regex rejects "a\nb"/"a\rb" and accepts "a b"/""; "line one\nline two" in a text blank refused with one line containing the JSON-escaped value and "line break"; CR case also; "bad name!" in a tag blank reads exactly the old `${where}: "${value}" ${rule}` (toBe) — `.harness/evidence/M63zzzzu-T3-verifier.log`.
- AC4: `git diff --stat 14ab3638 HEAD -- '*.test.ts'` lists only the two new files (no existing test file changed, no made-up model answer edited). `git diff 14ab3638 HEAD -- server/src/jobs/checkMenu.ts`: schema changed only by the args item pattern (new argStr; shared str unchanged); no prompt text changed (jobs.ts diff has no deleted lines). Replay score lines, before (M63zzzzt close, identical code path; baseline 14ab3638 adds only .harness commits) and after (T2 and T3 verifiers, combined tree): plan `accepted 40 of 171, 126 context incomplete`; red `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 43 of 70, 5 context incomplete` — identical. Server typecheck exit 0. Focused groups: http 38/0, menu 77/0, jobsCheckMenu 5/0, replays 20/0.

### Validation

- `cd server && bun test src/http/scenarioReviewMenuInteraction.test.ts src/http/jobsCheckMenu.test.ts src/http/featureChecksPutInMenu.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/impossibleChecksRemoved.test.ts`
- `cd server && bun test src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenu.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_ROUTED_TASK_IN_DIFF: T2 Mid, T1/T3 Cheap), scope whole milestone diff 14ab3638..24862382; every criterion AC1-AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran new tests 17/0, http group 28/0, menu group 70/0, plan replay 5/0 (accepted 40 of 171), red replay 11/0 (unchanged scores), typecheck 0; reviewer log `.harness/evidence/M63zzzzu-review.log`.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-12 from fix loop round 2 (FR137 steps 3 and 4), run 2026-11-12T14-26-47-866Z-smr8pj, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals none; one outcome (a menu job's scenario proposal is not sent back for objections no rewrite can answer, and line-break values are ruled out up front).
- Existing tests' assertions unchanged: checked at planning that the only menu-job review-fail tests (src/http/scenarioReviewMenuInteraction.test.ts) use reasons that neither name a feature check nor mention the Given ("(3) the steps are in the wrong order", rule (7)), so (1) leaves them as they are; the feature-check review tests (featureCheckReviewSendBack, impossibleChecksRemoved, impossibleChecksRemovedRoutes) run with the menu off and use untestable reasons; no existing test asserts the args item schema or the text of a line-break refusal (checkMenuProposal.test.ts:132 only expects a refusal). Made-up model answers may be edited with assertions unchanged (owner's standing class-level OK), each listed in Evidence; any existing expect line changing is a stop for the owner.
- Interpretation (recorded): diagnosis steps 1 and 3 taken; step 2 not planned (it changes server/src/http/jobsCheckMenu.test.ts:144 and server/src/jobs/checkMenuMoveGroup.test.ts:55); the diagnosis says step 1 alone would have let this run carry on. Rule (b) adds the guard that the reason quotes no When or Then phrase of the scenario. If the model backend refuses a request carrying the args pattern, the pattern is left out and that is recorded; the escaped refusal is built either way. The run reached no plan and no first test, so there are no plan-reply or red-test fixtures; the review verdict for AC1 is taken from the run folder's job record by the task that writes AC1's test. The round log names this run's entry; this fix is fix loop round 2 as the step names it.
- Interpretation (T2, recorded): "quotes a When or Then step" = after lowercasing and removing ' " ` and collapsing whitespace, the reason contains the step's filled-in text or its phrase with the {string} blanks removed (the blank-removed variant is always tried, which can only keep more reasons for send-back); "says Given" = /\bgiven\b/i or the reason quotes the Given phrase. AC2's two-Given bound is shown on the helper with an invented menu because no shipped menu has two Given phrases.
- Not shown here (live only): whether the model backend accepts a JSON schema `pattern` on args items; per Interpretation above, if it refuses, the pattern is to be left out and recorded.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear): reports/, research_notes/, server/fixtures/ plan-replies and red-tests jsons, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts, .harness/as-built/M63zzt.md, .harness/tasks/M63zzzzq-T2.md, .harness/evidence/review-bench/, and the modified .harness/evidence/e2e/ driver files.
