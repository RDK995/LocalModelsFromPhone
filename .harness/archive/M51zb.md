## M51zb — The scenario proposal request and the no-new-step send-back show a literal new-step example, and the proposal schema refuses an empty Examples table

Status: DONE

### Outcome

F-prompt (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis a options A and B with minItems only). In run 6, 0 of 9 rejected proposal replies wrote a `{"new_step": ...}` object and 4 of 9 used `new_step` as an Examples column name; M51j's sentence "The proposal MUST include at least one new step (new_step)" was not enough. The proposal request and the no-new-step rejection reason now carry a literal new-step object as an example, using a concrete quoted value that itself passes M51za's brace rule, and say that `new_step` is a step, never an Examples column; the model-facing proposal schema gives the Examples `header` and `rows` at least one item each (run 6 job 04 attempt 3 sent an empty `header: []` that the schema allowed and the validator forbids). Prompt and schema only; FR66's optional Examples table and the one-new-step rule are unchanged. Whether the model then complies needs Mac time and is not claimed here. After M51za. Second of three milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1-2 production files; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zb.md — RECORDED - 3/3 files attributed; component C16; 3 edges (2 pre-existing type-only C16->C6, C16->C7; 1 test-only C16 tests->C4); claim mismatches 1 (architecture.md ## Components has no C16 entry; C16 defined only in D-M36-1)

### Acceptance Criteria

- [x] **M51zb-AC1**: Through the server API with a scripted fake Ollama, the scenario proposal request the fake Ollama receives contains a literal example of a new step object (a `{"new_step": ...}` entry in a scenario's steps, with a concrete quoted value and no `{` or `}`) and states that `new_step` is a step in the steps list, never an Examples column name; the example step, put in a proposal, passes the proposal check.
- [x] **M51zb-AC2**: Through the server API with a scripted fake Ollama, a proposal sent back because it adds no new step carries a reason containing the same literal new-step example, and the retry request the fake Ollama receives contains that reason.
- [x] **M51zb-AC3**: The proposal format schema in the request the fake Ollama receives gives the Examples `header` and `rows` `minItems: 1`; a proposal with no Examples table is still accepted, and a proposal with an empty `header` (run 6 job 04 attempt 3 form) is still refused with its reason passed back on the retry.
- [x] **M51zb-AC4**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

bae14a890028efdf190214fc346816e9e2d74b11 on m51zb-new-step-example

### Evidence

- T1 (Mid, attempt 3, ORDINARY_IMPLEMENTATION, PASS, verified; commit 20e9bf7): `NEW_STEP_EXAMPLE` (`{"new_step": "farewell returns \"Goodbye, Ken!\""}`) and `NEW_STEP_PLACE` exported from server/src/jobs/scenarios.ts; both added to the proposal request system text (server/src/jobs/jobs.ts proposalRequest, existing sentences kept) and appended to NO_NEW_STEP_REASON (existing text kept as prefix); proposalSchema Examples `header` and `rows` get `minItems: 1`; validator unchanged. Continuation 1: the first verifier's background run completed - focused 70 pass / 0 fail, full `bun test` 1219 pass / 0 fail across 110 files (951.82 s), `tsc --noEmit` clean, EXIT=0 (`.harness/evidence/M51zb-T1-verifier.log`); sources last modified 15:27, before that run started, and the commits between its header (00d5597) and the accepted tree are .harness-only. A second verifier confirmed files changed are within Files Allowed To Change and Tests Weakened NO (test diff is additions only); its redundant full-suite re-run was stopped and its partial log removed.
- M51zb-AC1: `it("M51zb-AC1: ...")` in server/src/http/jobsProposalRules.test.ts - request system text contains NEW_STEP_EXAMPLE and "never an Examples column name"; a proposal with the example step is accepted with no proposal_rejected (`.harness/evidence/M51zb-T1-verifier.log`).
- M51zb-AC2: `it("M51zb-AC2: ...")` same file - the proposal_rejected reason contains NO_NEW_STEP_REASON with the example and the column statement; the retry request contains it (`.harness/evidence/M51zb-T1-verifier.log`).
- M51zb-AC3: `it("M51zb-AC3: ...")` same file - format Examples `header.minItems` and `rows.minItems` are 1; a proposal with no Examples is accepted; `header: []` is refused with '"header" must be a non-empty list of strings', carried on the retry (`.harness/evidence/M51zb-T1-verifier.log`).
- M51zb-AC4: full suite 1219 pass / 0 fail, typecheck clean, EXIT=0; no test removed or weakened (`.harness/evidence/M51zb-T1-verifier.log`).

### Validation

- `cd server && bun test && bun run typecheck` - PASS on the T1 tree (commit 20e9bf7): 1219 pass / 0 fail, typecheck clean, EXIT=0 (`.harness/evidence/M51zb-T1-verifier.log`). Full suite takes about 16 minutes; run it in the background or in file groups.

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason_code ORDINARY_IMPLEMENTATION (only routed task T1 Mid); diff bae14a890028efdf190214fc346816e9e2d74b11..6df8cc5, whole milestone, every criterion graded; per-criterion AC1=PASS, AC2=PASS, AC3=PASS, AC4=PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer ran typecheck (clean) and the jobs + proposal-rules test groups, 283 pass / 0 fail across 18 files (.harness/evidence/M51zb-review.log); it did not re-run the full suite, so AC4 rests on those runs, the additions-only test diff and the T1 verifier full run (1219 pass / 0 fail).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-17 (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md)). Size/shape: 4 criteria (run it); shape OK (AC1-AC3 through the server API with the scripted fake Ollama); complexity signals for this part: none named; second part of a three-way plan split on MULTIPLE_OUTCOMES. Not planned here (needs the requirements step): F-cap, more proposal tries (FR66, FR71, M51d-AC2); F-allowreuse, plans with no new step (FR67, owner decision 2026-10-12). Do not re-propose M51j's sentence alone (diagnosis a, "Repeat of an earlier run?").
- Ordering: inserted before M51 by the owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md): M51za F-brace (diagnosis b options F2 + F3 feedback only: a new step holding { or } is sent back; an unmatched new feature step is named to the writer before the red gate) -> M51zb F-prompt (diagnosis a options A + B with minItems only: a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1) -> M51zc F-pytest (diagnosis c option A: a bare Python tool in a task's unit command runs as `uv run <tool>`) -> M51 resumes for run 7 only with a fresh owner OK for one restart and one run. Split three ways: the decision carries three independently demonstrable outcomes (MULTIPLE_OUTCOMES), each a separate seam in server/src/jobs (proposal check + pre-red-gate check; proposal prompt/schema; task check runner), as M51j-M51l were. Ordered as a job meets them, and F-brace before F-prompt so the prompt's example obeys the brace rule. Code and offline tests only: nothing on the Mac changes. Owns no requirement: these make FR63, FR66, FR67, FR69, FR70 and FR72 work as agreed; no requirement is amended.

