# Review fix-129bd8e5 cycle 1: CHANGES REQUIRED

Validation re-run: tsc --noEmit clean; stepQuotingPunctuation, carriedChecksMenu, scenarios, stepQuoting, featureRetryKeepsChecks, jobsCheckMenu, refusalNotes, jobsMenuStepMoved all pass (109 total).

| Criterion | Impl | Test | Result |
|---|---|---|---|
| FIX-AC1 | scenarios.ts quoteSpecialWords tail split | stepQuotingPunctuation.test.ts (+ stepQuoting, scenarios tests unchanged and pass) | PASS |
| FIX-AC2 | jobs.ts proposeScenarios (carriedChecksOffMenu, checks_not_carried event); checkMenu.ts helper | helper only; nothing runs the jobs.ts branch | FAIL |
| FIX-AC3 | n/a | existing suites above pass, tsc clean | PASS |

## Finding 1
Severity:
IMPORTANT

Problem:
The new jobs.ts branch (drop carried_checks, push `checks_not_carried` event, fall through to a fresh menu proposal, including FR164 dropping) has no test. carriedChecksMenu.test.ts only tests the pure helper. The event name/detail, that carried_checks is deleted and saved, that approved_scenarios is not set and the job is not queued, and that the "menu carry still works" path is unchanged are all unproven.

Evidence:
server/src/jobs/jobs.ts ~6351-6369; server/src/jobs/carriedChecksMenu.test.ts; existing server/src/http/featureRetryKeepsChecks.test.ts and jobsCheckMenu.test.ts cover neither case.

Why it matters:
AC2's observable behaviour lives in this branch. A wrong condition (for example menuOf returning undefined, or carrying still happening) would pass every current test.

Suggested correction:
Add an HTTP/service test next to featureRetryKeepsChecks.test.ts: menu mode on, try-again job with carried checks made of new steps (the f8b81ce1 fixture) -> job has a `checks_not_carried` event naming the earlier job, no `checks_carried` event, carried_checks absent, and a menu proposal request was made. Add a second case: carried checks of menu steps still produce `checks_carried`. A non-menu-mode carry case may reuse the existing test.

## Finding 2
Severity:
OPTIONAL

Problem:
The carry check calls checkMenuProposal without `keyedLibrary` (and without minScenarios/maxScenarios), unlike the FR164 loop beside it. For Python menu jobs a library phrase under the wrong keyword is not detected, so such carried checks could still be carried. Also a `moved` result is ignored (benign: carried checks are kept exactly per FR132).

Evidence:
jobs.ts ~6356-6360 versus ~6401.

Why it matters:
Minor Python inconsistency with the rule the fix applies.

Suggested correction:
Compute keyedLibrary as the FR164 block does and pass it.
