TASK M51zw-T2 — the proposal request states the plain-words rule; API tests for both kits and the 3-attempt cap

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: prompt change in jobs.ts plus new HTTP tests with a scripted fake Ollama for TypeScript and Python projects.

Goal:
`proposalRequest` in server/src/jobs/jobs.ts includes `NEW_STEP_PLAIN_WORDS_RULE` (already exported from server/src/jobs/scenarios.ts by task T1, committed) in its system message. A new test file server/src/http/jobsProposalPlainWords.test.ts proves, through the server HTTP API with a scripted fake Ollama, for a TypeScript-kit project AND a Python-kit project: (a) the first proposal request recorded states the rule; (b) a proposal whose new When step is `I call farewell("Ken")` is refused with checkProposal's reason (scenario, step and "(" named), and the next proposal request carries that reason; (c) a job whose three proposal replies all keep such a character in a new step ends stuck after 3 attempts (MAX_PROPOSAL_ATTEMPTS === 3), with the reason text in the stuck record (stuck.steps_tried and/or stuck.output) and in the job's proposal_rejected events.

Relevant Requirements:
- AC62 (.harness/requirements.md ~1184-1193): the proposal request states the rule up front; a refusal uses one of FR66's 3 proposal attempts (unchanged); TypeScript and Python kits alike.

Acceptance Criteria:
- M51zw-AC2: Through the server API with a scripted fake Ollama, for a TypeScript-kit project and a Python-kit project alike: the first proposal request recorded in the job's model calls (GET /v1/jobs/:id -> model_calls, step "proposal") — or the request captured by the fake — states the rule up front (contains NEW_STEP_PLAIN_WORDS_RULE: no ( ) { } / \ in a new step; plain words; double-quoted values allowed), and a proposal with such a character in a new step is refused with checkProposal's reason, which the next proposal request carries. These tests fail on the code at baseline ab8e84e (the request assertions at minimum; state this in the Red run).
- M51zw-AC3: MAX_PROPOSAL_ATTEMPTS stays 3 (assert the exported constant equals 3), and a job whose replies keep such a character (use a different character per reply, e.g. "(", "/", "\\") in a new step ends stuck after exactly 3 proposal model calls, with the refusal reason text visible in the stuck record / events.

Relevant Files:
- server/src/jobs/jobs.ts: proposalRequest ~line 2605 (system message ~2620-2633), proposal loop ~2260-2372 (stuck record at ~2365), MAX_PROPOSAL_ATTEMPTS line 42, import from ./scenarios at line 38.
- server/src/http/jobsProposalRules.test.ts: the pattern to copy (fake Ollama with replies/requests arrays, createServer with scenarioReview: false and stepDefinitionReview: false, createProject, waitFor).
- server/src/http/jobsProposalLibraryMatch.test.ts and jobsProposalRetryFixes.test.ts: how Python-kit projects are created in tests and how stuck jobs are asserted.
- server/src/jobs/scenarios.ts: NEW_STEP_PLAIN_WORDS_RULE, newStepPlainWordsReason / NEW_STEP_SPECIAL_CHARACTERS (from T1).

Files Allowed To Change:
- server/src/jobs/jobs.ts (only proposalRequest's system message and the import line)
- server/src/http/jobsProposalPlainWords.test.ts (new)

Constraints:
- Place the rule next to the other new-step rules in the system message (after NEW_STEP_OWN_VALUES / LIBRARY_WHEN_IGNORES_DETAIL is fine).
- Do not change MAX_PROPOSAL_ATTEMPTS or the retry loop.
- Do not edit existing tests. If an existing test asserts the exact full system message and breaks, report it under Unresolved issues rather than editing it.
- Follow existing repository patterns. No new dependencies. Never git stash, never commit. Foreground tests only; never the full server suite.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsProposalPlainWords.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts src/http/jobsProposalRetryFixes.test.ts src/http/jobsProposalLibraryMatch.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the Red run)
- Test result
- Unresolved issues
