TASK  M63zzzb-T1   Tier: Mid (sonnet)  routing: reason_code ORDINARY_IMPLEMENTATION, detail "proposal-validation change in checkMenu.ts plus event recording in two callers; clear test oracle"

Goal:
In server/src/jobs/checkMenu.ts: add two TypeScript menu entries, give the field-value step an empty-allowed blank kind, and make checkMenuProposal move a misplaced menu step to its own group instead of refusing (reporting the move); the job (jobs.ts) and feature-plan (featurePlan.ts) callers record one event naming the moved steps.

Relevant Requirements:
FR172 (1) menu entry only, (2), (3) menu entry only, (4); AC171 (a) menu half, (c), (d). Read FR172 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (grep -n 'FR172\]') and AC171 (grep -n 'AC171\*\*').

Acceptance Criteria:
- TYPESCRIPT_MENU gains { keyword "When", phrase "I open the page {string}", blanks ["path"] } with a meaning that says it opens the HTML file in the simulated page and runs only its <script type="module" src> files (inline and non-module scripts are not run), example 'I open the page "src/index.html"'. Place it next to the "I open the component" entries.
- TYPESCRIPT_MENU gains { keyword "Then", phrase "the element {string} has the text {string}", blanks ["selector", "text"] }, meaning: on the opened simulated page, the first element the selector matches has the given text inside it (spaces collapsed); example 'the element "p#result" has the text "Ada"'.
- A new MenuBlank kind (pick a clear name, e.g. "value") holds one line of at most 200 characters, no line break, and MAY be empty (model it on "pyvalue"). "the field {string} has the value {string}" uses ["selector", <new kind>]. The "text" and "tag" blanks are unchanged: checkBlank("text", "  ", ...) still refuses. Any prompt rendering of blank kinds (menu offer text) must handle the new kind consistently with existing ones.
- checkMenuProposal accepts `the field "input" has the value ""` and `the element "p#result" has the text "Ada"`.
- checkMenuProposal (around the line with "belongs in the ${entry.keyword} group"): a MENU step (an entry with a fixed keyword) listed under another group is moved to the end of its own group, preserving relative order, when after all moves every one of the scenario's given/when/then groups that had steps before still has at least one; otherwise refuse with exactly today's reason text ("...: this is a X step, so it belongs in the X group, not Y."). Library phrases keep today's rule unchanged. The accepted value carries a report of moves (e.g. an optional `moved` array of {scenario, step, from, to}) present only when something moved; the returned proposal/feature text has the moved steps in their correct group.
- jobs.ts callers of checkMenuProposal (around lines 3950 and 4056) and featurePlan.ts callers (around 211 and 259) each push exactly one job event (follow existing job.events.push patterns; pick a kind like "checks_menu_steps_moved") naming each moved step, only when something moved. If featurePlan's call site has no job/event channel, record it the way featurePlan records other events there; read the code.
- Existing tests that must stay true, unchanged: checkMenuProposal.test.ts:59-62 (a Then step as the only Given step is still refused naming the step — moving would empty Given), checkMenuPythonProposal.test.ts:69-73 (still "belongs in the Then group"), checkMenuProposal.test.ts:131 (blank text refused).
- New tests in server/src/jobs/checkMenuMoveGroup.test.ts (and, if needed for the menu entries and blank, server/src/jobs/checkMenuPlainPageMenu.test.ts) cover every bullet above, including a job-level test that the caller records one event (find how existing src/http/*.test.ts tests drive a job's scenario proposal with a scripted model, e.g. src/http/jobsCheckMenu.test.ts, and copy that pattern into a new file server/src/http/jobsMenuStepMoved.test.ts).

Relevant Files:
- server/src/jobs/checkMenu.ts (MenuBlank ~line 14, TYPESCRIPT_MENU ~28-273, checkBlank ~478, checkMenuProposal ~638)
- server/src/jobs/jobs.ts (~3950, ~4056), server/src/jobs/featurePlan.ts (~211, ~259)
- server/src/jobs/checkMenuProposal.test.ts, checkMenuPythonProposal.test.ts, checkMenuBlanks.test.ts, checkMenuSelectorBlank.test.ts, checkMenu.test.ts, src/http/jobsCheckMenu.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/checkMenu.ts
- server/src/jobs/jobs.ts (only the checkMenuProposal call sites' event recording)
- server/src/jobs/featurePlan.ts
- server/src/jobs/checkMenuMoveGroup.test.ts (new)
- server/src/jobs/checkMenuPlainPageMenu.test.ts (new)
- server/src/http/jobsMenuStepMoved.test.ts (new)
- server/src/http/jobsMenuStepMovedFeatureChecks.test.ts (new, attempt 4)
- server/src/jobs/featurePlanMovedSteps.test.ts (new, attempt 4)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- Do not change any prompt or rule text, any existing menu entry's phrase or keyword (only the field-value entry's second blank kind changes).
- Do NOT edit server/check-menu/typescript/ken-menu.steps.ts or server/src/jobs/interactionDeps.ts — another worker is editing them concurrently in this same working tree. Do not touch any file outside the allowed list; never git stash/reset/checkout/restore/clean; do not commit.
- Do not weaken tests; no existing test file's expect lines may change. If an existing assertion contradicts this change, stop and report BLOCKED naming file:line.
- Never touch 127.0.0.1:7789 except GET; do not start the e2e driver.
- Red, green, refactor.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/checkMenuMoveGroup.test.ts src/jobs/checkMenuPlainPageMenu.test.ts src/http/jobsMenuStepMoved.test.ts src/http/jobsMenuStepMovedFeatureChecks.test.ts src/jobs/featurePlanMovedSteps.test.ts src/jobs/checkMenu.test.ts src/jobs/checkMenuProposal.test.ts src/jobs/checkMenuPythonProposal.test.ts src/jobs/checkMenuBlanks.test.ts src/jobs/checkMenuSelectorBlank.test.ts && bun run typecheck
(run once in the foreground; 10 test files in one bun invocation is acceptable here — these are fast unit/http tests)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented all bullets; its code IS still uncommitted in the tree (checkMenu.ts, jobs.ts, featurePlan.ts, new checkMenuMoveGroup.test.ts, checkMenuPlainPageMenu.test.ts, src/http/jobsMenuStepMoved.test.ts). Verifier: packet command exit 0, 80 pass 0 fail, typecheck exit 0, no test weakened. Failed on coverage only: no test exercises (a) the jobs.ts saved-feature-checks call site (~line 3950: a moved check is now kept in corrected form via `kept.push(verdict.moved ? verdict.value.scenarios[0]! : c)`, saved, and one checks_menu_steps_moved event pushed) and (b) featurePlan.ts storing `moved_steps` on the checks_proposals entry (~lines 590 and 735). This attempt: review the attempt-3 code against the packet, add tests covering (a) and (b) (new test files only, e.g. server/src/http/jobsMenuStepMovedFeatureChecks.test.ts and server/src/jobs/featurePlanMovedSteps.test.ts, both added to Files Allowed To Change and to the Tests command), fix the attempt-3 code within the allowed files only if a test shows it wrong.

Escalated: tier (Mid -> Top, attempt 4)
