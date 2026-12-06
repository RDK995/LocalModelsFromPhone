TASK  M51zq-T3  (Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail="repeat detection in the proposal retry loop; loop-state logic")

Goal:
When the model returns the same proposal it was just rejected for, the next retry says it is a repeat and names the step to change, so no two consecutive proposal requests in a job are identical.

Relevant Requirements:
.harness/requirements.md lines 1100-1111 (AC57 (c)); background lines 1795-1814 (run 9: attempts 2 and 3 sent byte-identical requests, so the model gave the same reply).

Acceptance Criteria:
- M51zq-AC4: Through the server API with a scripted fake Ollama that returns the same proposal reply again after it was rejected, the next proposal request says the answer is a repeat of the rejected one and names the step to change, and no two consecutive proposal requests sent in the job are identical; FR66's MAX_PROPOSAL_ATTEMPTS stays 3 and a job whose replies never become usable still ends stuck after 3 attempts with the same reason text ("The model gave no usable scenario proposal in 3 attempts."). Tests fail on the code before the change.

Relevant Files:
- server/src/jobs/jobs.ts proposeScenarios (~2209-2340) and proposalRequest (~2562+). rejectedAttempt holds { reply, reason } of the last rejected attempt (M51zq-T2 may have extended it; read the current code).
- server/src/http/jobsProposalRetryFixes.test.ts (existing M51zq tests from T1/T2; append).

Design (required behaviour):
- Compare the new reply with the previously rejected reply (same JSON after parse, or same text when not JSON). On a repeat, the rejection reason for the next request starts with a plain statement such as "Your answer is the same as the one just rejected. Change the step \"<step>\"." naming the step to change (for a library-match or other step-specific rejection, the offending new step; otherwise the first step named in the check's reason, or say "change the proposal" only if no step is named), followed by the reason as before.
- Repeats must keep consecutive requests distinct even for a third identical reply (e.g. count the repeats: "the same as the one just rejected (2nd time)"). Assert in the test that every pair of consecutive recorded proposal requests (job.model_calls step "proposal", `request`) differs.

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsProposalRetryFixes.test.ts (append tests)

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
