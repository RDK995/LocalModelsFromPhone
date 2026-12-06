## M51za — A plan whose new step holds a {placeholder} is sent back, and a new step that no step definition matches is named to the writer before the red gate

Status: DONE

### Outcome

F-brace (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis b options F2 and F3, feedback only). Run 6 job 01 froze new steps holding the literal text `{string}` (`When I call farewell with {string}`); new steps are free text with no values, so no Cucumber expression can match them and all four red-gate attempts failed "Step ... is undefined". The proposal check now sends back a new step that holds { or }, telling the model to write the actual value in quotes; and before the red gate the job checks that each new feature step is matched by a step definition, and names an unmatched line to the writer, counted as the red-gate failure it replaces. No literal brace is escaped into the step library (FR72 unchanged), no cap changes. First of three milestones planned from that decision (M51za F-brace, M51zb F-prompt, M51zc F-pytest), split on MULTIPLE_OUTCOMES. Signals counted for this part: none named (one subsystem, server/src/jobs; about 2-4 production files; about 2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC46, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51za.md — RECORDED - 9/9 files attributed; component C16; 3 edges (2 pre-existing type-only C16->C6, C16->C7; 1 test-only C16 tests->C4); claim mismatches NONE

### Acceptance Criteria

- [x] **M51za-AC1**: Through the server API with a scripted fake Ollama, a scenario proposal whose new step contains `{` or `}` (run 6 job 01's `I call farewell with {string}`) is rejected with a reason that tells the model to write the actual value in quotes and gives a concrete example (such as `I call farewell with "Ken"`); the retry request carries that reason, and a following proposal whose new step writes the value in quotes is accepted. Library phrases whose `{placeholders}` are filled by args are not affected.
- [x] **M51za-AC2**: Run 6 job 01's stored approved proposal (from `.harness/evidence/M51/run6/records/01-ts-farewell.json`) is rejected by the proposal check with the AC1 reason, in an offline test that reads the stored proposal (no model call).
- [x] **M51za-AC3**: Through the server API with a scripted fake Ollama, for a TypeScript job and for a Python job whose step-definition reply leaves a new feature step with no matching definition, the job finds this before the red gate runs, and the writer's next request names the unmatched feature line and the step expressions it was compared against; the attempt counts against the same cap as the red-gate "undefined" failure it replaces (no added attempts, no cap changed), and a reply whose definitions match all new steps goes on to the red gate as before. Nothing containing a literal brace is escaped into the step library.
- [x] **M51za-AC4**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

e3b82c8bd400bce516db497f0bc75ad77292958a on m51za-brace-check

### Evidence

- T1 (Cheap, attempt 1, PASS; 780b059): `NEW_STEP_BRACE_REASON` in server/src/jobs/scenarios.ts; a `new_step` holding { or } is rejected. AC1 API test in server/src/http/jobsProposalRules.test.ts, AC1/AC2 unit tests in server/src/jobs/scenarios.test.ts (AC2 reads the stored run-6 record). Verifier: .harness/evidence/M51za-T1-verifier.log.
- T2 (Mid, attempt 3, FAIL on two existing fixtures the packet forbade editing; work kept): `unmatchedNewSteps`/`markedSteps` in server/src/jobs/stepDefinitions.ts, wired in server/src/jobs/jobs.ts after the step-file checks and before the review and red gate (event `step_match_check`, failing_check red_gate, cap unchanged at 4). AC3 API tests in jobsRedGate.test.ts and jobsRedGatePython.test.ts, unit tests in stepDefinitions.test.ts.
- T3 (Cheap, attempt 1, PASS) and T4 (Cheap, attempt 1, PASS): three existing red-gate-failure fixtures (jobsRedGate, jobsRedGatePython, jobsStepFileChecks) use the check's conservative fallback form so they still reach the red gate; assertions unchanged. T2-T4 committed together as ba811ec. Verifiers: .harness/evidence/M51za-T2-verifier.log (full suite 1214 pass / 2 fail before T4), .harness/evidence/M51za-T4-verifier.log (121 pass, typecheck 0), .harness/evidence/M51za-T4-orchestrator-rerun.log (contradiction resolved, 7/7).

### Validation

`cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test && bun run typecheck` - for the reviewer to run once in full (about 16 minutes; run in background or in file groups). Last evidence: full suite 1214 pass / 2 fail at T2+T3, both fixed by T4 (test file only); typecheck exit 0.

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason_code ORDINARY_IMPLEMENTATION (highest routed task T2 Mid; T1, T3, T4 Cheap); diff e3b82c8bd400bce516db497f0bc75ad77292958a..614af59, whole milestone, every criterion graded; per-criterion AC1=PASS, AC2=PASS, AC3=PASS, AC4=PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer ran typecheck (clean) and the full suite in four file groups, 1216 pass / 0 fail (.harness/evidence/M51za-review-a.log, -b.log, -c.log).

### Review Cycles

0

### Follow-ups

- Python fixture `reachesGateUndefined` relies on the matcher not reading a non-literal decorator argument; if the extractor learns variables it needs another fallback form.
- jobs.ts review block was wrapped in an extra else without re-indentation (style only).
- Planning note: Planned 2026-10-17 (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md)). Size/shape: 4 criteria (run it); shape OK (AC1 and AC3 through the server API with the scripted fake Ollama); complexity signals for this part: none named; first part of a three-way plan split on MULTIPLE_OUTCOMES. Not planned here (needs the requirements step): F-values, letting new steps carry values properly (FR66, FR67/FR72).
- Ordering: inserted before M51 by the owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md): M51za F-brace (diagnosis b options F2 + F3 feedback only: a new step holding { or } is sent back; an unmatched new feature step is named to the writer before the red gate) -> M51zb F-prompt (diagnosis a options A + B with minItems only: a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1) -> M51zc F-pytest (diagnosis c option A: a bare Python tool in a task's unit command runs as `uv run <tool>`) -> M51 resumes for run 7 only with a fresh owner OK for one restart and one run. Split three ways: the decision carries three independently demonstrable outcomes (MULTIPLE_OUTCOMES), each a separate seam in server/src/jobs (proposal check + pre-red-gate check; proposal prompt/schema; task check runner), as M51j-M51l were. Ordered as a job meets them, and F-brace before F-prompt so the prompt's example obeys the brace rule. Code and offline tests only: nothing on the Mac changes. Owns no requirement: these make FR63, FR66, FR67, FR69, FR70 and FR72 work as agreed; no requirement is amended.
