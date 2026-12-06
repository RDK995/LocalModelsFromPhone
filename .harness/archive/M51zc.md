## M51zc — A Python task's unit check written as a bare tool name runs through the project's own runner

Status: DONE

### Outcome

F-pytest (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md); diagnosis c option A). In run 6 job 05 the planner chose `pytest tests/test_greet.py`, which the allow-list and the planning prompt both offer, but the server ran it bare; the server's PATH has no pytest, so every unit check exited 127 "Executable not found" although the model's code passed `uv run pytest`, and the task hit its 5-attempt cap after refused pytest package requests (a partial repeat of run 4 job 06, fix 04e22e9). Wherever the server runs a task's unit test command, a command that starts with a bare Python tool the allow-list offers is run as `uv run <same words>` when the project's own commands use `uv run`. This is a runner fix, not a new allowance: the allow-list text is unchanged, commands already starting `uv run` and TypeScript commands are unchanged. After M51zb. Third of three milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem; about 1-2 production files, server/src/jobs/taskChecks.ts; about 1-2 worker tasks; no live proof); not split. Code and offline tests only.

Owns: none owned. Traces to: AC47, AC49, AC52.

### Architecture

C16 (jobs and projects, D-M36-1)

### As-Built

.harness/as-built/M51zc.md — RECORDED - 5/5 files attributed; component C16 (C4 context only, crossed by a test); 2 edges; claim mismatches NONE

### Acceptance Criteria

- [x] **M51zc-AC1**: Through the server API with a scripted fake Ollama, a Python job whose plan's task has the unit test command `pytest tests/test_greet.py` (run 6 job 05 form) runs its unit check as `uv run pytest tests/test_greet.py`, with a PATH that has no `pytest` on it (as the server's, per the diagnosis's reproduction); the check passes on code that passes its tests instead of exiting 127, and the task's check record names the command actually run.
- [x] **M51zc-AC2**: In tests, each bare Python tool the allow-list offers for a unit command is run as `uv run <same words>` for a Python project whose own commands use `uv run`; a command that already starts with `uv run` is run unchanged, a TypeScript project's unit command is run unchanged, and the allow-list (what a plan may name) is unchanged.
- [x] **M51zc-AC3**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

e4c038a4f3b8b4a08fcdb2d8cd88bd52e1e7ac0d on m51zc-uv-run-bare-python-tool

### Evidence

- T1 (bare Python tool in a task's unit command runs as `uv run <same words>`; packet .harness/tasks/M51zc-T1.md): Mid (sonnet), attempt 3, routed ORDINARY_IMPLEMENTATION, PASS. Worker PASS (.harness/evidence/M51zc-T1-worker.log). Verifier (.harness/evidence/M51zc-T1-verifier.log): focused `bun test src/jobs/taskChecks.test.ts src/jobs/allowList.test.ts src/http/jobsUnitCommandUvRun.test.ts` 67 pass / 0 fail EXIT=0; `bun run typecheck` EXIT=0; full `bun test` 1230 pass / 0 fail across 111 files [974.71s] EXIT=0; allowList.ts unchanged; changed files all within Files Allowed To Change; Tests Weakened NO. The worker's 74 counts taskFailFirst.test.ts as well. `tests/test_greet.py`, which the AC1 test's unit check runs, comes from the Python kit (kits/python/tests/test_greet.py). Accepted and committed 62862f1.
- M51zc-AC1: server/src/http/jobsUnitCommandUvRun.test.ts describe("a bare pytest in a Python plan runs as uv run pytest (M51zc-AC1)").
- M51zc-AC2: server/src/jobs/taskChecks.test.ts describe("a bare Python tool in a unit test command runs as `uv run` (M51zc-AC2)") (allow-list unchanged, `uv run` unchanged, TypeScript unchanged); server/src/jobs/taskFailFirst.test.ts describe("fail-first run of a bare Python tool (M51zc-AC2)"); `git diff e4c038a -- server/src/jobs/allowList.ts` empty.
- M51zc-AC3: full suite and typecheck above (.harness/evidence/M51zc-T1-verifier.log).

### Validation

`cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test && bun run typecheck` - for the reviewer to run once in full (about 16 minutes; run in background or in file groups). Last evidence: full suite 1230 pass / 0 fail at T1 (62862f1); typecheck exit 0.

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason_code ORDINARY_IMPLEMENTATION (only routed task T1 Mid); diff e4c038a4f3b8b4a08fcdb2d8cd88bd52e1e7ac0d..7635990, whole milestone, every criterion graded; per-criterion AC1=PASS, AC2=PASS, AC3=PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL; no report written. Reviewer re-ran `cd server && bun test && bun run typecheck` itself: 1230 pass / 0 fail across 111 files, typecheck clean, exit 0 (.harness/evidence/M51zc-review.log).

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-17 (owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md)). Size/shape: 3 criteria (run it); shape OK (AC1 through the server API with the scripted fake Ollama); complexity signals for this part: none named; third part of a three-way plan split on MULTIPLE_OUTCOMES. Watch on the next live run, not planned (inference, partly demonstrated in diagnosis c errata): split commands naming `::test_greet_loud`, a test that task 1 may not create.
- Ordering: inserted before M51 by the owner decision 2026-10-17 "Fix our small bugs (Recommended)" on the run-6 diagnosis (.harness/evidence/M51/run6-diagnosis/diagnosis.md): M51za F-brace (diagnosis b options F2 + F3 feedback only: a new step holding { or } is sent back; an unmatched new feature step is named to the writer before the red gate) -> M51zb F-prompt (diagnosis a options A + B with minItems only: a literal new-step example in the proposal request and the no-new-step send-back; Examples header/rows minItems 1) -> M51zc F-pytest (diagnosis c option A: a bare Python tool in a task's unit command runs as `uv run <tool>`) -> M51 resumes for run 7 only with a fresh owner OK for one restart and one run. Split three ways: the decision carries three independently demonstrable outcomes (MULTIPLE_OUTCOMES), each a separate seam in server/src/jobs (proposal check + pre-red-gate check; proposal prompt/schema; task check runner), as M51j-M51l were. Ordered as a job meets them, and F-brace before F-prompt so the prompt's example obeys the brace rule. Code and offline tests only: nothing on the Mac changes. Owns no requirement: these make FR63, FR66, FR67, FR69, FR70 and FR72 work as agreed; no requirement is amended.
