## M63zzzb — A check can open a plain web page and type, click and check it, an empty field and an element by selector can be checked, and a menu step under the wrong heading is moved, so a plain TypeScript page's behaviour can be checked

Status: DONE

### Outcome

FR172 (AC171). Fix loop round 5's fix (FR137 step 4), during the job-model trial. Run 2026-11-09T00-10-08-343Z-z3fndd, diagnosis `.harness/evidence/e2e/2026-11-09T00-10-08-343Z-z3fndd/diagnosis.md`, its proposed fix (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). Cause: job 6a08a167 ("Add the submit handler in TypeScript") of e2e-front-end-screen went stuck at scenario_proposal ("The model gave no usable scenario proposal in 3 attempts"). The only menu steps that type and click start with "I open the component" (server/src/jobs/checkMenu.ts ~line 232-245), which open a React component, not src/index.html and its module script, so the model could only check source words (reviews 1-3 refused them, rules 3 and 5). Attempts were also lost to: a When step under Given (checkMenuProposal ~line 697 refuses instead of moving; MenuEntry.keyword is fixed), "p#result"/"#result" in the tag blank of "the page has an element {string} with the text {string}", and `the field "input" has the value ""` refused by the text blank (checkBlank ~line 495-497). Review 2 also refused type/click as "needs a browser" (rule (7)), though menu steps run in the simulated page. Fix (FR172 (1)-(5)): (1) TYPESCRIPT_MENU gains When "I open the page {string}" (path); server/check-menu/typescript/ken-menu.steps.ts defines it: closes any simulated page, registers the project's happy-dom like openComponent, refuses a missing file or directory, loads the HTML head and body without running scripts, imports each <script type="module" src> in order ("/" = project folder, else the HTML file's folder; outside the project or missing = plain error) with a fresh query per scenario, fires DOMContentLoaded and load, records the markup; usesInteractionSteps (server/src/jobs/interactionDeps.ts) counts it. (2) the field-value step's second blank becomes a new blank kind: one line, at most 200 characters, may be empty; `text` unchanged. (3) TYPESCRIPT_MENU gains Then "the element {string} has the text {string}" (selector, text) on the opened page; the tag step unchanged. (4) checkMenuProposal moves a menu step listed under another group to the end of its own group, in order, when every group that had steps still has one; otherwise today's refusal; library phrases unchanged; the accepted value reports moves only when something moved and the job (server/src/jobs/jobs.ts) and feature-plan (server/src/jobs/featurePlan.ts) callers record one event. (5) In the job scenario review (jobs.ts ~line 4148), a fail reason marked untestable or citing rule (7) and no other numbered rule, naming one of the job's own scenarios that holds a menu interaction step and only menu steps, is set aside before FR139's removal and the decision, with one event; no reason left = pass. Unchanged: every prompt and rule text, the text and tag blanks, every existing menu entry's phrase and keyword, library phrase rules. Recon (planning): checkMenuProposal.test.ts:59-62 (lone misplaced Given step: moving would empty Given, still refused naming the step), checkMenuPythonProposal.test.ts:69-73 (lone misplaced When step, still "belongs in the Then group"), checkMenuProposal.test.ts:131 (blank text refused) stay true; src/http/jobsInteractionDeps.test.ts scripts no failing review. No existing expect line may change; if building finds one, that is a FR137 stop. Signals: 5 production files (checkMenu.ts, ken-menu.steps.ts, interactionDeps.ts, jobs.ts, featurePlan.ts); about 3 worker tasks (menu entries + blanks + moving; the page step definition + interaction detection; the review set-aside); one outcome (a plain page's behaviour can be checked). New tests beside the existing ones (e.g. server/src/jobs/checkMenuPlainPage.test.ts, server/src/jobs/checkMenuMoveGroup.test.ts, server/src/http/scenarioReviewMenuInteraction.test.ts). Built red, green, refactor. Focused tests (the new tests plus src/jobs/checkMenu.test.ts, src/jobs/checkMenuProposal.test.ts, src/jobs/checkMenuPythonProposal.test.ts, src/jobs/checkMenuBlanks.test.ts, src/jobs/checkMenuSelectorBlank.test.ts, src/jobs/checkMenuInteraction.test.ts, src/http/jobsInteractionDeps.test.ts, src/http/scenarioReviewProvableRule.test.ts, src/http/jobsUntestableSendBack.test.ts, in foreground groups of about 8 files) and server typecheck only (owner 2026-10-18); no full suite. The owner's real server (127.0.0.1:7789) is not touched, and the fix-loop driver is not started. No live run in this milestone: the loop's next run of e2e-front-end-screen is the proof.

Owns: FR172. Traces to: FR172, AC171, FR137, FR141, FR150, FR163, FR166.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzb.md — RECORDED; 13 of 17 files attributed; components C16, C4 (test files only), NEW-check-menu-steps; 9 edges; 2 claim mismatches (ken-menu.steps.ts outside C16's location; C4 observed but not claimed, test files only).

### Acceptance Criteria

- [x] **M63zzzb-AC1**: TYPESCRIPT_MENU has When "I open the page {string}" (path) and Then "the element {string} has the text {string}" (selector, text); "the field {string} has the value {string}" takes a blank kind that allows "" but not a line break or more than 200 characters; checkBlank("text", "  ") is still refused; usesInteractionSteps is true for a feature with When I open the page "src/index.html" (AC171 (a), (c), FR172 (1)-(3)).
- [x] **M63zzzb-AC2**: In a temporary project with happy-dom installed, a scenario that opens an HTML page whose TypeScript module script adds a submit handler, types into the field, clicks submit, then checks the element "#result" has the typed text and the field has the value "" passes; a missing page, a missing script and a step with nothing opened fail with plain reasons; the script runs again in a second scenario (AC171 (b), FR172 (1)-(3)).
- [x] **M63zzzb-AC3**: checkMenuProposal moves a When menu step listed under Given (Given still non-empty) to the end of When in order and reports the move, the job caller records one event; a move that would empty a group is still refused with today's reason; a scenario review whose only fail reason cites rule (7) (or is marked untestable) against a job's own menu-only interaction scenario passes with one event, and a reason citing another rule still fails (AC171 (d), (e), FR172 (4), (5)).
- [x] **M63zzzb-AC4**: git diff of existing test files from Baseline shows no changed or removed expect line; server typecheck (`cd server && bun run typecheck`) and the focused tests (in foreground groups of about 8 files) pass with counts recorded (AC171 (f), FR172).

### Baseline

a5b96b66a92521688b344fa7c9dd12d044ee3d29 on m63zzzb-plain-page-checks (tree had others' uncommitted .harness/evidence changes and untracked reports/, research_notes/, server/scripts/e2e-runner-package.test.ts; left uncommitted, not part of this milestone)

### Evidence

- Handoff 2026-11-09 (turn budget). Tasks: T1 Mid attempt 3 FAIL (coverage only: verifier exit 0, 80/0, typecheck 0, but no test for the jobs.ts ~3950 saved-check move path or featurePlan moved_steps; code left uncommitted for attempt 4, Top, packet .harness/tasks/M63zzzb-T1.md with Previous Attempt block). T2 Mid attempt 3 PASS (verifier .harness/evidence/M63zzzb-T2-verifier.log: 22 pass 0 fail, 105 expect, 4 files, typecheck exit 0), committed. Remaining: T1 attempt 4, then T3 (FR172 (5) review set-aside in jobs.ts ~4148, new test server/src/http/scenarioReviewMenuInteraction.test.ts), then milestone validation record and REVIEW.

- T1 (Mid entry) attempt 3 sonnet FAIL (coverage: no test for jobs.ts saved-feature-check move path or featurePlan moved_steps) -> attempt 4 Top opus (Escalated: tier) PASS: added jobsMenuStepMovedFeatureChecks.test.ts, featurePlanMovedSteps.test.ts; verifier 89 pass 0 fail, 10 files, typecheck 0 (.harness/evidence/M63zzzb-T1-verifier-a4.log); verifier's only flag (element-text meaning prose untested) judged non-behavioural, prose matches packet at checkMenu.ts:284. Commit 5e6111fb.
- T2 (Mid) attempt 3 sonnet PASS, 22/0, commit 451aed31 (.harness/evidence/M63zzzb-T2-verifier.log).
- T3 (Mid) attempt 3 sonnet PASS: rule (7)/untestable set-aside in job scenario review before FR139 removal, one event scenario_review_browser_objection_set_aside; verifier 49 pass 0 fail, 7 files, typecheck 0 (.harness/evidence/M63zzzb-T3-verifier.log). Commit 6aecaff4.
- Cycle 1 C1 (finding I1; Cheap haiku, attempt 1, PASS): new test in server/src/jobs/checkMenuMoveGroup.test.ts, a When menu step ("I look at the project files") under a non-empty Given moves to the end of When, Given keeps its step, r.moved = [{from: "Given", to: "When"}]. Verifier: `bun test src/jobs/checkMenuMoveGroup.test.ts` exit 0, 7 pass 0 fail, 19 expect; typecheck exit 0; 13 insertions 0 deletions; tests weakened NO (.harness/evidence/M63zzzb-C1-verifier.log). Packet .harness/tasks/M63zzzb-C1.md.
- AC1: checkMenuPlainPageMenu.test.ts, interactionDepsPlainPage.test.ts. AC2: checkMenuPlainPage.test.ts. AC3: checkMenuMoveGroup.test.ts (incl. cycle 1 When-under-Given test), jobsMenuStepMoved.test.ts, jobsMenuStepMovedFeatureChecks.test.ts, featurePlanMovedSteps.test.ts, scenarioReviewMenuInteraction.test.ts. AC4: see Validation.

### Validation

At 6aecaff4 (.harness/evidence/M63zzzb-AC4-validation.log):
- `git diff a5b96b66 HEAD --diff-filter=MD --name-only -- '*.test.ts'` empty; removed lines in any test file: 0.
- `cd server && bun test src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuSelectorBlank.test.ts` exit 0, 84 pass 0 fail, 1754 expect.
- `cd server && bun test src/jobs/checkMenuPlainPage.test.ts src/jobs/interactionDepsPlainPage.test.ts src/jobs/checkMenuInteraction.test.ts src/http/jobsMenuStepMoved.test.ts src/http/jobsMenuStepMovedFeatureChecks.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/jobsInteractionDeps.test.ts` exit 0, 33 pass 0 fail, 159 expect.
- `cd server && bun test src/http/scenarioReviewProvableRule.test.ts src/http/jobsUntestableSendBack.test.ts` exit 0, 11 pass 0 fail, 76 expect.
- `cd server && bun run typecheck` exit 0.

### Review

- Cycle 1: tier Top, model opus, reason_code MILESTONE_REVIEW, diff a5b96b66a92521688b344fa7c9dd12d044ee3d29..220096e0 (whole milestone). Verdict CHANGES REQUIRED, scope SUBSTANTIVE; AC1 PASS, AC2 PASS, AC3 FAIL, AC4 PASS; 0 BLOCKER, 1 IMPORTANT, 2 OPTIONAL. Report .harness/reviews/M63zzzb-cycle1.md; log .harness/evidence/M63zzzb-review.log.
- Pre-correction: 220096e0ec6137b21aebd7252dd427dc8448a23d (cycle 1 correction diff = `git diff 220096e0ec6137b21aebd7252dd427dc8448a23d HEAD`).
- Findings: I1 IMPORTANT (no test for the AC3-named When-under-Given move) routed as correction C1; O1 OPTIONAL (moved opening step lands after interactions; needs FR172 (4) amendment) -> Follow-ups; O2 OPTIONAL (move event pushed before impossibleGiven can reject) -> Follow-ups.
- Cycle 1 correction files (`git diff --name-only 220096e0ec6137b21aebd7252dd427dc8448a23d HEAD`, excluding .harness/): server/src/jobs/checkMenuMoveGroup.test.ts. No correction changed a file that no cycle-1 finding named (I1 names this file). No production file changed.
- Cycle 2: tier Mid, model sonnet, reason_code CORRECTION_CHEAP_FLOOR (C1 was Cheap/haiku), diff 220096e0ec6137b21aebd7252dd427dc8448a23d..7740325c (correction diff; all four criteria re-graded). Verdict PASS; AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS; 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. No report (PASS). Reviewer re-ran focused groups 85/0, 33/0, 11/0 and typecheck exit 0 (.harness/evidence/M63zzzb-review-c2.log). I1 resolved; O1, O2 stay in Follow-ups.

### Review Cycles

1

### Follow-ups

- Planned 2026-11-09 from fix loop round 5 (FR137 step 4, job-model trial), run 2026-11-09T00-10-08-343Z-z3fndd, diagnosis fix_kind "code"; agreement FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 4 criteria; signals 5 production files, about 3 tasks; one outcome.
- Next after DONE: the same test feature e2e-front-end-screen runs again under the job-model trial; not by this milestone.
- T3 matcher citesOnlyRuleSeven (server/src/jobs/interactionDeps.ts) accepts '(7)', 'rule 7', 'rule (7)' but only '(7)' is tested; T1/T3 red-first not observed; element-text menu entry meaning prose (checkMenu.ts:284) not asserted by a test.
- O1 (cycle 1, OPTIONAL, needs an FR172 (4) amendment first): a step moved from an earlier group (e.g. Given 'I open the page ...') goes to the end of When, after the interactions, so the accepted check fails at run time with "nothing was opened". Proposed: earlier-group moves go to the start of the target group, later-group moves to the end. Not implemented.
- O2 (cycle 1, OPTIONAL): server/src/jobs/jobs.ts ~4067-4076 pushes checks_menu_steps_moved before the impossibleGiven check can still reject the proposal; push it only in the `else proposal = checked.value` branch. Not implemented this cycle (non-blocking).
- .harness/milestones.md is ~3930 lines, past the ~400-line archiving threshold; archiving not done in this phase and remains due.
