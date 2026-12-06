TASK  M51za-T1 — the proposal check sends back a new step holding { or }

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one validation branch in validateStep plus tests in existing patterns".

Goal:
A scenario proposal whose `new_step` text contains `{` or `}` is rejected by the proposal check (server/src/jobs/scenarios.ts `validateStep`, lines ~160-178, used by `checkProposal` ~217-260) with a reason that tells the model to write the actual value in quotes and gives a concrete example. Library phrases (`phrase` + `args`, whose `{placeholders}` are filled by args) are NOT affected.

Background: run 6 job 01 froze new steps `I call farewell with {string}` / `farewell returns {string}`. New steps are free text with no values (stepText writes them verbatim, scenarios.ts:280), so no Cucumber expression matched them and the red gate failed 4/4 with "Step ... is undefined". Only `{` and `}` are rejected (not parentheses or slashes). Do NOT add any escaping of braces anywhere.

Relevant Requirements:
FR66 (proposal refused by code and proposed again), FR67/FR72 (step library unchanged). Milestone M51za in .harness/milestones.md (lines ~1300-1340).

Acceptance Criteria:
- M51za-AC1: Through the server API with a scripted fake Ollama, a scenario proposal whose new step contains `{` or `}` (run 6 job 01's `I call farewell with {string}`) is rejected with a reason that tells the model to write the actual value in quotes and gives a concrete example (such as `I call farewell with "Ken"`); the retry request carries that reason, and a following proposal whose new step writes the value in quotes is accepted. Library phrases whose `{placeholders}` are filled by args are not affected.
- M51za-AC2: Run 6 job 01's stored approved proposal (from `.harness/evidence/M51/run6/records/01-ts-farewell.json`, JSON path `$.approved_scenarios.proposal`; its `scenarios[0].when[0].new_step` is "I call farewell with {string}") is rejected by the proposal check with the AC1 reason, in an offline test that reads the stored proposal file from disk (no model call).

Required reason text: export a constant from scenarios.ts (e.g. `NEW_STEP_BRACE_REASON`, alongside the existing `NO_NEW_STEP_REASON` at ~206-207) whose text says, in substance: a new step is plain text with no placeholders; it must not contain { or }; write the actual value in quotes, e.g. `I call farewell with "Ken"` instead of `I call farewell with {string}`. The rejection message should also name where (the existing `where` prefix pattern in validateStep) and the offending text. Tests assert the constant appears in the reason.

Relevant Files:
- server/src/jobs/scenarios.ts (validateStep, checkProposal, NO_NEW_STEP_REASON)
- server/src/jobs/scenarios.test.ts (describe "validateProposal" ~line 109; e.g. "rejects an empty new_step..." ~189)
- server/src/http/jobsProposalRules.test.ts (API tests with fake Ollama; e.g. line ~102 "M51j-AC2: a plan with no new step is still rejected with NO_NEW_STEP_REASON" — copy its shape)
- server/src/http/jobsProposals.test.ts (fakeOllama helper ~17-18)
- server/src/jobs/jobs.ts ~2005-2051 and proposalRequest ~2317-2350 (how the retry request carries `rejected.reason`; read only, do not change)
- .harness/evidence/M51/run6/records/01-ts-farewell.json (read-only input for AC2)

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/scenarios.test.ts
- server/src/http/jobsProposalRules.test.ts
- Any other existing test file ONLY if it currently uses a `new_step` containing `{`/`}` in a proposal that is expected to be accepted and therefore now fails — change that fixture's new_step to a quoted value, keeping the test's intent; list each such change under Unresolved issues with the reason.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or delete tests.
- Do not touch server/src/jobs/jobs.ts, stepDefinitions.ts, redGate*.ts (another task is changing those concurrently).
- No caps changed. No Mac model, no server restart, no live run.
- Red -> Green -> Refactor: write the failing tests first.
- Tests: the AC1 API test asserts (a) the first proposal (new_step "I call farewell with {string}") is rejected and logged invalid with the reason, (b) the second request sent to the fake Ollama contains the reason text, (c) a second proposal with new_step `I call farewell with "Ken"` is accepted, (d) a library phrase whose pattern has `{string}` filled by args is still accepted. The AC2 test reads the JSON file with a path resolved relative to the test file (repo root is two levels above server/) and asserts checkProposal (or validateProposal, whichever is the public check) fails with the reason.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
