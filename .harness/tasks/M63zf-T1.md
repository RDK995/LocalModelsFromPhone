TASK — M63zf T1: the provable-check rule is in every checks-writing request (server)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one shared rule string appended to four existing instructions plus request-capture tests copied from existing harnesses".

Goal:
Every model call that writes checks is told that each scenario must be provable by a test run on its own inside the project. Add ONE exported constant holding the rule and append it to: (a) a job's scenario proposal system prompt (`proposalRequest` in server/src/jobs/jobs.ts — this covers every mode, including FR131's untestable send-back rewrite), (b) `FEATURE_CHECKS_INSTRUCTION`, (c) `FEATURE_CHECKS_FIXUP_INSTRUCTION`, (d) `FEATURE_REPLAN_CHECKS_INSTRUCTION` (all in server/src/jobs/featurePlan.ts).

Relevant Requirements:
- .harness/requirements.md lines 1480-1495 (FR130) — read them. AC129 (lines 2520-2530), rule part. AC131 (lines 2540-2547) existing-test rule.

Acceptance Criteria (this task covers M63zf-AC1):
- M63zf-AC1: Server tests with a stubbed model show the provable-check rule (prove by reading the project's files, running its own commands or calling its code; never by starting a server and leaving it running, opening or driving a browser, using the network, or a person looking at something) is in every checks-writing request: a job's scenario proposal (including FR131's send-back), the feature checks call, its fix-up and a re-plan's checks call (FR130, AC129).

Design (decided; follow it):
1. New file server/src/jobs/provableCheckRule.ts exporting exactly:
   export const PROVABLE_CHECK_RULE =
     "Each scenario must be provable by a test run on its own inside the project: by reading the project's files, by running the project's own commands (for example its build or typecheck script) or by calling its code. " +
     "Never write a scenario that needs a server started and left running, a browser opened or driven, the network, or a person looking at something.";
   with a short FR130 doc comment. (Task T2 will import the same constant into the scenario review, so keep the name and file.)
2. In featurePlan.ts, append `" " + PROVABLE_CHECK_RULE` to each of the three instruction constants, placed before their final "Reply with JSON only..." sentence (so the reply-shape sentence stays last). Do not change any other words.
3. In jobs.ts `proposalRequest` (around line 3910), add `PROVABLE_CHECK_RULE` to the system message content (before "Reply with JSON only."). Do not change any other words.

Relevant Files:
- server/src/jobs/featurePlan.ts (instructions at ~265-330; used at ~498 and ~585)
- server/src/jobs/jobs.ts (proposalRequest ~3857-3935)
- Harnesses to copy request-capture setup from: server/src/http/featureChecksFreshWriter.test.ts (checks call), server/src/http/featureChecksFixUpProgress.test.ts or featureChecksFixUp.test.ts (fix-up), server/src/http/featureReplanChecks.test.ts (re-plan checks call), server/src/http/jobsUntestableSendBack.test.ts (job proposal and FR131 send-back proposal), server/src/http/jobsScenarioReview.test.ts.

Files Allowed To Change:
- server/src/jobs/provableCheckRule.ts (new)
- server/src/jobs/featurePlan.ts
- server/src/jobs/jobs.ts
- server/src/http/provableCheckRule.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Red, green, refactor: write the new tests first and see them fail, then implement.
- Existing tests: do NOT edit any existing test file. If an existing test in the Tests list fails because it pins the exact old text of one of these prompts, do not change it — stop and report the file, test name and assertion under Unresolved Issues (that needs the owner's OK).
- Focused tests only. NEVER run the full server suite (`bun test` with no paths). Run tests in the foreground, never in the background.
- Do not touch the live Mac server (no restart, no HTTP POST/PUT/DELETE against it). Tests use in-process servers and stubs only.
- Do not touch reports/ or research_notes/. No git commits, no git stash.

New tests (server/src/http/provableCheckRule.test.ts), names prefixed "M63zf-AC1:", stubbed model, capturing the actual request the stub receives through the same HTTP routes the existing tests use:
- a job's first scenario proposal request's system message contains PROVABLE_CHECK_RULE;
- the proposal request made after FR131's untestable send-back (4 failed step-definition attempts, as in jobsUntestableSendBack.test.ts) contains it;
- the feature checks call's request (FR112/FR119) contains it;
- the checks fix-up call's request (FR116) contains it;
- a re-plan's checks call's request (FR106) contains it.
Also assert the rule text itself names each part: "reading the project's files", "running the project's own commands", "calling its code", "server started and left running", "browser", "the network", "a person looking at something".

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck && bun test src/http/provableCheckRule.test.ts src/jobs/featureChecksCall.test.ts src/http/featureChecksFreshWriter.test.ts src/http/featureChecksFixUp.test.ts src/http/featureChecksFixUpProgress.test.ts src/http/featureReplanChecks.test.ts src/http/featureChecksProgress.test.ts src/http/featureChecksResume.test.ts src/http/jobsUntestableSendBack.test.ts src/http/jobsScenarioReview.test.ts src/http/jobsProposalRetryFixes.test.ts

Return:
- Summary
- Files changed
- Existing tests edited — must be "none"
- Tests run (exact command) and test result (pass/fail counts)
- Unresolved issues
