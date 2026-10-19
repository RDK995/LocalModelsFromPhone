TASK  M51zq-T1  (Routing: tier=Cheap, model=haiku, reason_code=BOUNDED_LOW_RISK, detail="prompt text addition plus an API test asserting the stated text")

Goal:
The FR78(A) scenario-review request tells the reviewer that a step marked new may not use the words of an existing library step and that the review must not suggest such wording.

Relevant Requirements:
.harness/requirements.md lines 1100-1111 (AC57 (a)); background lines 1795-1814.

Acceptance Criteria:
- M51zq-AC1: Through the server API with a scripted fake Ollama, the FR78(A) scenario-review request recorded in the job's model calls (job.model_calls entry with step "scenario_review", its `request`) states that a step marked new may not use the words of an existing library step and that the review must not suggest such wording; a test asserts this and fails on the code before the change.

Relevant Files:
- server/src/jobs/jobs.ts lines 2531-2561 (private scenarioReviewRequest; system prompt string). Add one sentence to the system prompt next to "A step that is not yet in the project's step library is expected: ...". Suggested wording (keep the meaning): "A step marked \"(new)\" may not use the words of an existing library step, so never suggest wording for a new step that matches a library step; suggest a different wording instead."
- server/src/http/jobsProposalLibraryMatch.test.ts (pattern for driving a job with a scripted fake)
- server/src/http/jobsScenarioReview.test.ts (pattern for review-step tests)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsProposalRetryFixes.test.ts (new)
- server/src/http/jobsScenarioReview.test.ts (only if an existing assertion pins the full system prompt string)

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
