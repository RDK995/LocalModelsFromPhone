## M63zzzzw — A scenario review reason whose scenario name carries the shown "(new)" or "(keeps working)" label, quotes or a leading "Scenario:" is matched to the real scenario in code as soon as the verdict is read, so the set-aside of an objection no rewrite can answer (and every other rule that looks a reason up by name) finds the scenario it names

### Architecture

C16

### As-Built

- `.harness/as-built/M63zzzzw.md` — RECORDED — components C16 (test-only context C4, C5, C6, C7); 1 claim mismatch: C16 has no entry under ## Components in architecture.md (defined in D-M36-1)

### Acceptance Criteria

- [x] **M63zzzzw-AC1**: Name matching on its own: an exact real name is unchanged; `<name> (new)`, `<name> (keeps working)`, `<name>(NEW)`, `"<name>"`, `'<name> (new)'`, `Scenario: <name> (new)` and the name in different letter case or with doubled spaces are each rewritten to the real name (feature check names included); a name matching no real name, and a tidied name matching two real names, are left unchanged; the reason text and untestable flag are never changed (AC218, FR219 (1)).
- [x] **M63zzzzw-AC2**: Run 2026-11-12T17-49-02-346Z-kx2of4's first proposal and its first scenario review reply (three reasons word for word, each scenario name ending in " (new)", from .harness/evidence/e2e/2026-11-12T17-49-02-346Z-kx2of4/jobs/1943081d-184a-4176-9378-f0468e547e45.json) through the scripted TypeScript menu job path give one scenario review request, one scenario_review_unanswerable_objection_set_aside event whose detail names the three scenarios by their real names (no "(new)"), no proposal_rejected and no send-back, the review counted as passed and the proposal offered to the owner; with the reply's names exact the outcome is the same; a labelled reason that FR217 (1) would not set aside (e.g. it quotes a When step) is still sent back, with the real name in the send-back text (AC218, FR219 (1), (2)).
- [x] **M63zzzzw-AC3**: Git diff of existing test files from Baseline changes no expect line (any change is a stop for the owner); prompts, the review text and schemas unchanged; the plan replay keeps every accepted id and the red replay gets none wrong outside known-wrong.json (before/after score line in Evidence); server typecheck and the focused test groups pass with counts recorded (AC218, FR219 (2), (3)).

### Baseline

cd97ba2afcd3e278f77b9b5b1c729542f2703761 on m63zzzzw-labelled-review-names

### Evidence

- Before (baseline cd97ba2a): plan replay `accepted 40 of 175, 130 context incomplete` (5 pass, 0 fail); red replay `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete` (15 pass, 0 fail).
- T1 (2323e96c) FR219 (1) helper `matchReviewScenarioNames` + call after the review verdict, `server/src/jobs/jobs.ts`; tests `src/jobs/reviewScenarioNames.test.ts` (AC1) — Mid sonnet, PASS — `.harness/evidence/M63zzzzw-T1-verifier.log`
- T1b (28b1b820) a real name given twice counts once (AC1) — Cheap haiku, PASS — `.harness/evidence/M63zzzzw-T1b-verifier.log`
- T2 (48169084) run kx2of4 replay `src/http/scenarioReviewLabelledNames.test.ts` cases AC2 (a), (b), (c) — Mid sonnet, PASS — `.harness/evidence/M63zzzzw-T2-verifier.log`
- (T1, T1b, T2: earlier attempts not recorded by the cut-off orchestrator; accepted rung only.)
- T3 (AC3) verifier at HEAD 48169084, evidence only, attempt 1 PASS — `.harness/evidence/M63zzzzw-T3-verify.log`: groups 43 pass/0 fail and 29/0, replays 20/0, typecheck exit 0. After: plan replay `accepted 40 of 175, 130 context incomplete`; red replay `red tests: good accepted 36 of 40, fake turned down 5 of 5, unlabelled accepted 44 of 71, 5 context incomplete` (both identical to before). Server diff from Baseline: A `scenarioReviewLabelledNames.test.ts`, M `jobs.ts`, A `reviewScenarioNames.test.ts` — no existing test file changed, so no expect line changed; no prompt/schema/review-text line in the jobs.ts diff.

### Validation

- `cd server && bun test src/jobs/reviewScenarioNames.test.ts src/http/scenarioReviewLabelledNames.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewProvableRule.test.ts`
- `cd server && bun test src/http/jobsScenarioReview.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsCheckMenuGate.test.ts`
- `cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet (MID_ROUTED_TASK_IN_DIFF: T1/T2 Mid, T1b/T3 Cheap), scope whole milestone diff cd97ba2a..2670acb8; every criterion AC1-AC3 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL; reviewer re-ran focused groups 43/0 and 29/0, plan+red replays (incl. redReplayCertain) 20/0, typecheck clean; no existing test file changed, no prompt/schema/review-text change. Reviewer noted it did not itself re-compare the replay fixture word for word against the run job record, nor re-read the replay score lines against the before figures (recorded in Evidence by the T3 verifier).

### Review Cycles

0

### Follow-ups

- Implementation phase 2026-11-12: state file was 4323 lines, so settled M63zzzzu was archived (54 lines moved to `.harness/archive/M63zzzzu.md`, stub left; 4323 -> 4271). Validation list corrected: the three scenarioReview*.test.ts files live in server/src/http/, not server/src/jobs/ (planning path slip; same files).
- Planned 2026-11-12 from fix loop round 5 (FR137 steps 3 and 4), run 2026-11-12T17-49-02-346Z-kx2of4, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome (a reviewer's labelled scenario name finds its scenario), so not split.
- Existing test assertions: none to change (checked at planning: grep of server/src and server/scripts finds no reviewer reason whose scenario name carries "(new)" or "(keeps working)"). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): diagnosis steps 1 and 2 taken; the matching also strips quotes and a leading Scenario:/Scenario Outline: and ignores letter case and doubled spaces (the diagnosis's own list); an ambiguous or unknown name is left as it is. The optional second guard (plainer refusal text when the only Given is a When/Then step) is not taken. The run reached no plan and no first test, so there are no plan-reply or red-test fixtures; the replay test reads the reply word for word from the run folder's job record. Round log entry is Run 70 (its Round field says 4; this plan follows the step's fix loop round 5).
- Pre-existing untracked/modified files left alone and not committed (ownership unclear): reports/, research_notes/, other server/fixtures/ plan-replies and red-tests jsons, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts, .harness/as-built/M63zzt.md, .harness/evidence/review-bench/, and the modified .harness/evidence/e2e/ driver files.
- Continuation 2026-11-12: the previous orchestrator was cut off after committing T1, T1b, T2 without recording them; per-rung attempt history not recorded. T3 redone by a verifier; the stray uncommitted `.harness/evidence/M63zzzzw-T3-validation.log` from the cut-off run left in place and not relied on. The verifier noted its CMD 6/7 `EXIT_STATUS` lines are annotations (zero-iteration loop; grep with no match), not command statuses. Validation group 1 extended with the two new test files.
