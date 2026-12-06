TASK  M51zd-T1 — the scenario proposal request says a new When/Then step carries every value it needs in its own words, and a library When step that ignores the job's new detail is replaced by a new When step

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "two prompt sentences (one exported constant each) added to the proposal request system text, with API tests whose assertions this packet states; prompt only, no rule change".

Goal:
1. Export two constants from server/src/jobs/scenarios.ts, next to NEW_STEP_EXAMPLE / NEW_STEP_PLACE (~l.213-217), each with a short M51zd doc comment:
   - `NEW_STEP_OWN_VALUES`: a sentence saying that a new When or Then step must carry every value it needs in its own words, because a new step cannot read a library step's values; with a literal quoted example of such a step. Use exactly this example step text: `I call farewell with "Ken"` (it must contain no `{` or `}`). Suggested wording (you may polish, but keep the three ideas — own words, cannot read a library step's values, the quoted example):
     `A new When or Then step must carry every value it needs in its own words, because a new step cannot read the values of a library step; for example write I call farewell with "Ken", not I call farewell.`
   - Also export `NEW_STEP_OWN_VALUES_EXAMPLE = 'I call farewell with "Ken"'` and build NEW_STEP_OWN_VALUES from it, so tests can use the exact example step.
   - `LIBRARY_WHEN_IGNORES_DETAIL`: a sentence saying that when a library When step ignores the job's new detail, the proposal writes a new When step instead of reusing it. Suggested wording:
     `If a library When step ignores the new detail this job adds (for example a title or a name the job asks for), do not reuse it: write a new When step that carries that detail instead.`
2. The scenario proposal request's system text (server/src/jobs/jobs.ts proposalRequest, ~l.2350-2357, the string that already contains "MUST include at least one new step (new_step)" and NEW_STEP_EXAMPLE + NEW_STEP_PLACE) additionally contains both new constants. KEEP every existing sentence unchanged (existing tests M51j-AC2, M51b-AC1, M51zb-AC1 assert them); only add. Import the constants alongside NEW_STEP_EXAMPLE in the existing import at jobs.ts l.35.

Background: run 7 job 01 approved a bare new step `When I call farewell` that needed a name held privately by a frozen library step the step-definition writer cannot reach; job 02 reused the frozen library step `When I greet them`, whose code ignores the title the job adds. Both stuck at step_definition_review after 4 attempts. This milestone is prompt only.

Relevant Requirements:
FR66 (proposal refused by code and proposed again — rules unchanged), FR67 (one-new-step rule unchanged). Milestone M51zd in .harness/milestones.md.

Acceptance Criteria:
- M51zd-AC1: Through the server API with a scripted fake Ollama, the scenario proposal request the fake Ollama receives states that a new When or Then step must carry every value it needs in its own words, because a new step cannot read a library step's values, with a literal quoted example (such as `I call farewell with "Ken"`) containing no `{` or `}`; the example step, put in a proposal as a new step, passes the proposal check.
- M51zd-AC2: Through the server API with a scripted fake Ollama, the same request states that when a library When step ignores the job's new detail, the proposal writes a new When step instead of reusing it; M51zb's literal new-step example and the Examples `minItems` schema are still in the request.
- M51zd-AC3: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

Relevant Files:
- server/src/jobs/scenarios.ts (NEW_STEP_EXAMPLE, NEW_STEP_PLACE, NEW_STEP_BRACE_REASON ~l.209-221; checkProposal)
- server/src/jobs/jobs.ts proposalRequest system text ~l.2348-2358; import at l.35
- server/src/http/jobsProposalRules.test.ts — copy the shape of the existing `it("M51zb-AC1: ...")` (~l.136-150: `run(...)`, `waitFor(job.id, "waiting_for_you")`, `proposalRequests()[0].messages.find(m => m.role === "system").content`, and the accepted-proposal checks) and `it("M51zb-AC3: ...")` (~l.166-176, reads `proposalRequests()[0].format.properties.scenarios.items.properties.examples`).

Files Allowed To Change:
- server/src/jobs/scenarios.ts
- server/src/jobs/jobs.ts (proposalRequest system text and the scenarios import only)
- server/src/http/jobsProposalRules.test.ts

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken, delete or loosen any existing test or assertion.
- No change to checkProposal or any validator rule, retry caps, the one-new-step rule, the brace rule, NO_NEW_STEP_REASON, NEW_STEP_EXAMPLE, NEW_STEP_PLACE, or the proposal schema. No Mac model, server restart or live run.
- Do not use git stash; do not commit (the orchestrator commits).
- Red -> Green -> Refactor: write the failing tests first and see them fail (they fail on the missing exports / missing text), then implement.
- Tests to add in server/src/http/jobsProposalRules.test.ts, named with their AC ids:
  (AC1) `it("M51zd-AC1: ...")`: NEW_STEP_OWN_VALUES_EXAMPLE contains no `{` or `}` and contains a quoted value (`"Ken"`); the first proposal request's system text contains NEW_STEP_OWN_VALUES and NEW_STEP_OWN_VALUES_EXAMPLE, and contains the words "own words" and "cannot read"; a proposal whose `when` list is `[{ new_step: NEW_STEP_OWN_VALUES_EXAMPLE }]` (plus an otherwise valid scenario like the M51zb-AC1 one) is accepted: no `proposal_rejected` event, one proposal shown, and its JSON contains the example step text.
  (AC2) `it("M51zd-AC2: ...")`: the first proposal request's system text contains LIBRARY_WHEN_IGNORES_DETAIL and the words "new When step"; it still contains NEW_STEP_EXAMPLE and NEW_STEP_PLACE; the request's format has examples `header.minItems === 1` and `rows.minItems === 1`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts && bun run typecheck && bun test

(The full `bun test` takes about 16 minutes. Run the focused files and typecheck first; then run the full suite, with a timeout of at least 25 minutes, saving its output to .harness/evidence/M51zd-T1-worker.log.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
