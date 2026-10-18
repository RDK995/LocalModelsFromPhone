## M51zh — The branch-check script accepts tests added to an existing test file and still flags a changed or removed existing test

Status: DONE

### Outcome

Q2 ruling (owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis c option A as amended by the ruling). Run 7 job 05's commit 6b3fd18 added two new tests (8 lines) to tests/test_greet.py, which existed at the job's base commit; it changed and removed no existing test, and every check passes with or without the added lines (T40). The server allowed it (FR67 protects only tests the job created); the branch-check script flagged it. The owner ruled that adding new tests to an existing test file is allowed and changing or removing old tests still is not. The script now reports a commit whose change to a test file only adds new tests (no existing line removed or changed, and no line added inside an existing test's body) as an allowed test addition, not FROZEN-CHANGE; a commit that removes or changes an existing test, or adds lines inside one, is still FROZEN-CHANGE protected-test; a change to a test the job made protected under FR67, and every frozen `.feature` and step-definition rule, are unchanged. M51-AC4 is read test by test as recorded in M51 Evidence (no wording change, no requirements change); the server is unchanged. After M51zg, so its offline check of run 7 grades job 05 with the re-runs too. Fifth of five milestones from those decisions (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/scripts; about 1-2 files, m51-branch-checks.sh and its test, possibly one small helper; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC49, AC52.

### Architecture

N/A (evidence tooling, server/scripts; no architecture component)

### As-Built

.harness/as-built/M51zh.md — RECORDED - 2/2 files attributed; component NEW-branch-check-script; 2 edges; claim mismatches 1 (architecture field N/A but diff contains NEW-branch-check-script, no agreed C-id covers it)

### Acceptance Criteria

- [x] **M51zh-AC1**: In the script's tests on fixture repositories, a task commit that only appends new test functions to a test file that existed at the job's base commit (Python `def test_...` and TypeScript `test(...)`) is reported as an allowed test addition and not as FROZEN-CHANGE, and a task commit that adds a new test file is not reported as FROZEN-CHANGE.
- [x] **M51zh-AC2**: In the same tests, a commit that changes a line of an existing test, removes an existing test, or adds a line inside an existing test's body is reported as FROZEN-CHANGE protected-test; a change to a frozen `.feature` or step-definition file, or to a test the job created and made protected, is still FROZEN-CHANGE.
- [x] **M51zh-AC3**: Run read-only on run 7's saved job records and fixture projects (no server call, no model call, no change to the fixture projects), the script reports job 05's commit 6b3fd18 change to tests/test_greet.py as an allowed test addition, prints the OK no-frozen/protected-change line for 05, and re-runs 05's checks with every exit status 0; the output is saved under `.harness/evidence/M51zh/`.
- [x] **M51zh-AC4**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

c14795d7bcbf5a52026d9274c7a44c83f74a5c87 on m51zh-test-additions-allowed

### Evidence

- T1 — TEST-ADD rule for test-only additions; protected_tests and frozen rules unchanged: Mid (ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS; packet .harness/tasks/M51zh-T1.md; commit e501564
- T2 — run 7 read-only branch checks saved: Cheap (BOUNDED_LOW_RISK), attempt 1 PASS, verifier PASS (independent re-run, identical check lines); packet .harness/tasks/M51zh-T2.md; commit 9c927b0
- M51zh-AC1: 4 named AC1 tests in server/scripts/m51-branch-checks.test.ts (python append, python append + import, TS append, new py/ts test files status A) pass: TEST-ADD line, no FROZEN-CHANGE, OK line (focused 23/0; .harness/evidence/M51zh-T1-verifier.log)
- M51zh-AC2: named AC2 tests pass: changed line, removed test, line inserted in python body, line inserted in TS callback, skip decorator above existing test, import-only addition, job-protected test (protected_tests) gaining a test after its add, modified frozen .feature -> FROZEN-CHANGE (plus existing 'a modified frozen file is FROZEN-CHANGE')
- M51zh-AC3: .harness/evidence/M51zh/run7-branch-checks.log (exit 0): `TEST-ADD 05-py-greet-shout 6b3fd18 tests/test_greet.py (protected-test, status M, new tests only)`, no FROZEN-CHANGE 05 line, `OK no frozen/protected change 05-py-greet-shout`, `CHECK ... final_unit exit 0: uv run pytest`, `CHECK ... final_scenarios exit 0: uv run behave`, no CHECK-FAIL, `PROJECT TREES IDENTICAL before and after`; verifier re-run .harness/evidence/M51zh/run7-branch-checks.verifier.log identical except temp path/timing; ken-code m51-py and m51-ts status empty
- M51zh-AC4: typecheck exit 0; full suite 113 files in 8 foreground groups, all exit 0, 1272 pass/0 fail (verifier); test-file diff deletes only 2 helper-signature lines (fixture() gained optional baseFiles), no test removed or weakened

### Validation

`cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck && bun test` (full suite as foreground groups of explicit test files, each under the 10-minute cap) — PASS per verifier, .harness/evidence/M51zh-T1-verifier.log; `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run7/results.json` (read-only, run 7) — exit 0, .harness/evidence/M51zh/run7-branch-checks.log

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason ORDINARY_IMPLEMENTATION, diff c14795d..945a777, whole milestone. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS, AC4 PASS. Findings 0/0/0. Highest routed tier Mid (T1 sonnet; T2 Cheap haiku) -> reviewer sonnet. Reviewer re-ran focused m51-branch-checks.test.ts (23/0), typecheck exit 0, and the read-only run-7 branch check (05 TEST-ADD new tests only, OK line, pytest/behave exit 0, project trees identical, repo clean after); did not re-run the full suite (diff touches only the script and its test), relied on the verifier's 113 files in 8 foreground groups 1272/0.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 4 criteria (run it); shape OK (AC1-AC3 through the script's own command line; AC3 on run 7's real records); complexity signals for this part: none named; part 5 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.
- Archiving: milestones.md was 1920 lines at M51zh open; M51zf archived to .harness/archive/M51zf.md (1920 -> 1877 = 1920 - 55 + 12). Remaining length is dominated by ~125 archived stubs and M51 (IN_PROGRESS, ~425 lines), which cannot be archived while active.
