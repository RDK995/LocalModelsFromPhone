TASK  M51zq-T4  (Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail="replay test built from a recorded job record; needs judgment on fixture setup (Python kit project, scripted answers)")

Goal:
A test replays run-9 job 06's recorded model exchange through the server API and shows fixes (a), (b) and (c) in the requests sent.

Relevant Requirements:
.harness/requirements.md lines 1100-1111 (AC57, last two sentences).

Acceptance Criteria:
- M51zq-AC5: A test replays run-9 job 06's recorded model exchange (`.harness/evidence/M51/run9/records/06-py-greet-default.json`: the recorded replies served in order by the scripted fake Ollama) through the server API and shows fixes (a), (b) and (c) in the requests sent; the existing proposal, review and library-match tests pass with none removed or weakened, and `bun run typecheck` exits 0.

Relevant Files:
- .harness/evidence/M51/run9/records/06-py-greet-default.json (64 KB; model_calls has 6 entries: questions, proposal ok, scenario_review (fail), proposal invalid x3; each has `request` and `reply`; top-level `request`, `questions`, `answers`, `project`). Read model_calls[*].step/reply and the answers; do not modify it.
- server/src/http/jobsProposalRetryFixes.test.ts (M51zq tests from T1-T3; append the replay test there as "M51zq-AC5: ...").
- server/src/http/jobsProposalLibraryMatch.test.ts (Python kit job setup and scripted fake pattern).
- The record is the project's Python kit job 06 (06-py-greet-default); set up a Python kit project the same way existing python-kit API tests do; the library must include the Then `the greeting is "{expected}"` as in run 9 (read the library listed in the recorded requests).

Design:
- Load the record file at test time (path relative to the repo root) and serve the recorded replies by step in order: questions reply, then proposal replies, scenario_review reply. When the server sends more proposal calls than recorded, keep serving the last recorded proposal reply (that is what the model did in run 9).
- Assert in the requests actually sent: (a) the scenario_review request carries the library-wording rule; (b) the first proposal request after the check rejection does not repeat the review objection that suggested `the greeting is 'Hello, friend!'`, ends with the check's reason after the precedence sentence, and (if the scenario's When is new) offers only rewording; (c) the request after a repeated identical reply says it is a repeat and names the step, and no two consecutive proposal requests are identical. Also assert the job ends stuck with "The model gave no usable scenario proposal in 3 attempts." if the replayed replies never become usable (it is fine if that is the outcome).
- If the record's shape makes a faithful replay impossible, return BLOCKED with the reason; do not invent replies.

Files Allowed To Change:
- server/src/http/jobsProposalRetryFixes.test.ts

Constraints:
- Follow existing repository patterns (look at server/src/http/jobsProposalLibraryMatch.test.ts for the inline scripted fake Ollama and how a job is driven through the server API; server/src/http/jobsScenarioReview.test.ts for review-step tests).
- Do not change unrelated behaviour. Do not introduce dependencies.
- Do not weaken, remove or loosen any existing test or assertion. If an existing assertion pins old text that this task must change, update only that string and say so under Unresolved issues.
- FR66's MAX_PROPOSAL_ATTEMPTS (server/src/jobs/jobs.ts:42) stays 3. Do not change MAX_REVIEW_REWRITES, REVIEW_SAMPLING, or any model/sampling options.
- Red -> Green -> Refactor: write the failing test first, confirm it fails on the current code (record the failing output), then implement.
- Never run the full server suite (`bun test` with no files): it takes ~16 minutes. Run only the command under Tests, in the foreground, never in the background.
- Never use git stash, git reset, or commit. Leave changes uncommitted.
- Put every new API-level test in server/src/http/jobsProposalRetryFixes.test.ts (create it if absent; later tasks append to it). Name each test with its criterion id prefix, e.g. "M51zq-AC1: ...".

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsProposalLibraryMatch.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRules.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsReviewModel.test.ts src/http/jobsThinkingOff.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, exit status, pass/fail counts; plus the red run showing the new test failing before the change)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Unresolved issues
