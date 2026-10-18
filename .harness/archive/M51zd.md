## M51zd — The scenario proposal request says a new step carries every value it needs in its own words, and a library step that ignores the new detail is replaced by a new one

Status: DONE

### Outcome

a-A2, "one clearer instruction" (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis a option A2). In run 7 job 01 the approved bare new step `When I call farewell` needed a name held privately by a frozen library step the step-definition writer cannot reach, and job 02 reused the frozen library `When I greet them`, whose code ignores the title (a repeat of run 6's 02); both stuck at step_definition_review after 4 attempts. The scenario proposal request now says that a new When or Then step must carry every value it needs in its own words, with a quoted example (for instance `I call farewell with "Ken"`) that passes M51za's brace rule, because a new step cannot read a library step's values; and that when a library When step ignores the job's new detail, the proposal writes a new When step instead of reusing it. Prompt only: FR66's rules, the proposal check, M51zb's example and schema and FR78(A)'s review inputs are unchanged. Whether the model follows it needs Mac time and is not claimed here. First of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/src/jobs; about 1-2 production files, jobs.ts and scenarios.ts; about 1 worker task; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zd.md — RECORDED - 3/3 files attributed; component C16; 2 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zd-AC1**: Through the server API with a scripted fake Ollama, the scenario proposal request the fake Ollama receives states that a new When or Then step must carry every value it needs in its own words, because a new step cannot read a library step's values, with a literal quoted example (such as `I call farewell with "Ken"`) containing no `{` or `}`; the example step, put in a proposal as a new step, passes the proposal check.
- [x] **M51zd-AC2**: Through the server API with a scripted fake Ollama, the same request states that when a library When step ignores the job's new detail, the proposal writes a new When step instead of reusing it; M51zb's literal new-step example and the Examples `minItems` schema are still in the request.
- [x] **M51zd-AC3**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

622bcb82791bc21228f6f81399cf7e6eebb5f5f2 on m51zd-proposal-step-values

### Evidence

- T1 (proposal request: new When/Then carries its own values; library When ignoring the new detail is replaced by a new When; packet .harness/tasks/M51zd-T1.md): Cheap (haiku), attempt 1, routed BOUNDED_LOW_RISK, PASS. Worker return reached the coordinator only after its orchestrator ended (claim: PASS, full suite in two chunks; .harness/evidence/M51zd-T1-worker.log, not used as evidence). Orphaned background runs (pids 4601, 6568) were killed unfinished and are not evidence. Verifier on diff fingerprint a7086af6 (.harness/evidence/M51zd-T1-verifier.log, .harness/evidence/M51zd-T1-verifier-full.log): focused `bun test src/jobs/scenarios.test.ts src/http/jobsProposalRules.test.ts src/http/jobsProposals.test.ts` 72 pass / 0 fail EXIT=0; `bun run typecheck` EXIT=0; full suite as 7 foreground groups of explicit files, union set-equal to all 111 test files, 1232 pass / 0 fail, every EXIT=0; changed files only scenarios.ts, jobs.ts (scenarios import + proposalRequest system text), jobsProposalRules.test.ts; Tests Weakened NO. Red-first order not establishable from the final tree. Accepted and committed 8875675.
- M51zd-AC1: server/src/http/jobsProposalRules.test.ts it("M51zd-AC1: the request says a new step carries its own values...") (~l.189).
- M51zd-AC2: server/src/http/jobsProposalRules.test.ts it("M51zd-AC2: the request says a library When step that ignores the new detail...") (~l.206). Prompt only: shows the request states it, not that a model obeys it.
- M51zd-AC3: typecheck EXIT=0 and full suite 1232 / 0 across 111 files (.harness/evidence/M51zd-T1-verifier-full.log).

### Validation

- Milestone validation for the reviewer: `cd server && bun test && bun run typecheck`. The full suite takes ~16 minutes, over the 10-minute per-call limit: run it as foreground groups of explicit files (the verifier's 7 group lists covered all 111 files), never as a background run. Last result: PASS, 1232 pass / 0 fail, typecheck clean (.harness/evidence/M51zd-T1-verifier-full.log).

### Review

- Cycle 1: PASS (tier Cheap -> reviewer sonnet, review floor; reason BOUNDED_LOW_RISK; diff 622bcb8..5c160df; whole-milestone scope). Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran typecheck and full suite (7 foreground groups, 111 files, 1232 pass / 0 fail): .harness/evidence/M51zd-review.log.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the server API with the scripted fake Ollama); complexity signals for this part: none named; part 1 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.
- Continuation 2 (2026-10-18): T1 accepted on a fresh verifier full-suite run; status REVIEW. milestones.md ~1990 lines: nothing further archivable (bulk is M51 IN_PROGRESS and TODO milestones; M51zc is most recently settled).
