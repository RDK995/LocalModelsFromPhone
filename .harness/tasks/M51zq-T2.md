TASK  M51zq-T2  (Routing: tier=Mid, model=sonnet, reason_code=ORDINARY_IMPLEMENTATION, detail="changes retry-message composition in the proposal loop plus a conditional check reason; behaviour logic, not mechanical")

Goal:
After a proposal-check rejection, the retry request no longer repeats review objections that conflict with the check's reason, ends with the check's reason stated to take precedence; and when the offending scenario's When is a new step, the library-match reason offers only rewording (with a worked example).

Relevant Requirements:
.harness/requirements.md lines 1100-1111 (AC57 (b)); background lines 1795-1814 (run-9 job 06: review suggested `Then the greeting is 'Hello, friend!'`, which is the library Then `the greeting is "{expected}"`; the rewrite marked it new; the check sent it back and each retry also repeated the review advice).

Acceptance Criteria:
- M51zq-AC2: Through the server API with a scripted fake Ollama: a proposal passes the check, the review fails it with a reason that suggests a library step's wording, and the rewritten proposal marks that wording new and is rejected by the library-match check; the next proposal request's last user message does not repeat the conflicting review objection, ends with the check's reason, and states that this reason takes precedence over earlier review advice. A review objection that does not conflict with the check's reason is still passed on. Tests fail on the code before the change.
- M51zq-AC3: When the scenario whose new step matches a library step has a new step as its When, the library-match reason offers only rewording the new step, with a worked example such as `greet returns "Hello, friend!"`, and does not offer reusing the library step; when the When is a library step, the existing reason (use the library step or reword) is unchanged. Shown in checkProposal unit tests (server/src/jobs/scenarios.test.ts, near describe "checkProposal new step matching a library step (M51zj)" ~line 557) and in the retry request through the API; the new-When test fails on the code before the change.

Relevant Files:
- server/src/jobs/jobs.ts lines 2209-2333 (proposeScenarios). Today at ~2261: `const objection = reviewNote === "" ? "" : "\n\nA reviewer also objected to your earlier version:\n" + reviewNote; rejectedAttempt = { reply, reason: detail + objection }` — so the review advice is appended AFTER the check's reason. reviewNote is built at ~2290 from verdict.reasons as "- <scenario>: <reason>" lines.
- server/src/jobs/jobs.ts ~2562-2600 (proposalRequest: the retry turn is `Your previous answer was rejected. What went wrong:\n${rejected.reason}\n\nFix it and answer again.`).
- server/src/jobs/scenarios.ts ~271 (NEW_STEP_MATCHES_LIBRARY) and ~320-335 (library-match fail reason inside checkProposal: `...either use the library step as {"phrase": ..., "args": [...]}, or word your new step differently so no library step matches it.`).

Design (required behaviour; implementation details are yours):
- Keep the review objections per reason (keep verdict.reasons, not only the joined note) so they can be filtered.
- A review objection conflicts with a library-match check reason when its text, after normalising quotes (' and " and curly quotes to one form) and case, contains the rejected new step's words with the quoted values (e.g. `the greeting is "hello, friend!"` from `the greeting is 'Hello, friend!'`), or contains the matched library step's fixed words around its placeholder. Drop conflicting objections; keep the others.
- Order of the retry's reason text: kept review objections first (if any, under the existing "A reviewer also objected to your earlier version:" line), then the check's reason LAST, introduced with a sentence stating it takes precedence over any earlier reviewer advice (e.g. "This check takes precedence over any earlier reviewer advice:"). The final line "Fix it and answer again." in proposalRequest may stay after it.
- Non-library-match check rejections keep today's behaviour except that the check's reason also comes last with the precedence sentence when review objections are present.
- In checkProposal: when the scenario containing the matching new step has at least one new_step in its `when` list, the reason offers only rewording, e.g. `Scenario "x": the new step "..." matches the library step "...". A step marked new must be worded as your own new step, not a library step: word your new step differently so no library step matches it, for example greet returns "Hello, friend!".` — no "use the library step" offer. Keep the NEW_STEP_MATCHES_LIBRARY phrase in both variants (existing tests may look for it).

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts (add tests only)
- server/src/http/jobsProposalRetryFixes.test.ts (append tests)
- server/src/http/jobsProposalLibraryMatch.test.ts (only if an existing assertion pins the old reason order/text)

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
