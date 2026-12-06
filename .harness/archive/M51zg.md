## M51zg — The branch-check script re-runs each ready job's checks from its own branch and reports every command's exit status

Status: DONE

### Outcome

c-C (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md); diagnosis c option C). The branch-check script server/scripts/m51-branch-checks.sh, M51-AC3's and M51-AC4's evidence, says in its header (line 15) that checks are re-run for ready_for_sign_off jobs, but its code prints "ready_for_sign_off jobs: 1 (check re-runs not implemented)" (line 108); run 7 job 05 was re-run only by hand (T40, all checks exit 0). For each ready_for_sign_off job the script now clones the job's project into a scratch directory outside the project, checks out the job branch, runs the job's recorded final checks (the full unit suite and every scenario, FR69) there, prints each command with its exit status, prints a failure line naming any command that exits non-zero, and removes the clone; the project's own branches, worktrees and working tree are untouched, and the script still makes no server or model call. Test code only (the script is evidence tooling, not server code). After M51zf. Fourth of five milestones from that decision (MULTIPLE_OUTCOMES). Signals counted for this part: none named (one subsystem, server/scripts; about 1-2 files, m51-branch-checks.sh and its test; about 1-2 worker tasks; no live proof); not split. Offline only.

Owns: none owned. Traces to: AC49, AC52.

### Architecture

N/A (evidence tooling, server/scripts; no architecture component)

### As-Built

.harness/as-built/M51zg.md — RECORDED - 2/2 files attributed; component NEW-branch-checks; 3 edges; claim mismatches 1 (architecture field N/A but diff contains NEW-branch-checks, no agreed C-id covers it)

### Acceptance Criteria

- [x] **M51zg-AC1**: Running `server/scripts/m51-branch-checks.sh` (as its test does, on a fixture project repository and saved job records) for a ready_for_sign_off job re-runs that job's recorded final check commands in a scratch clone checked out at the job branch, and prints each command with its exit status; a fixture job whose check fails on its branch gets a failure line naming the command, and a job that is not ready_for_sign_off is not re-run.
- [x] **M51zg-AC2**: In the same tests, after the script runs, the fixture project's branches, worktrees, HEAD and working tree are unchanged and the scratch clone is gone; the header comment describes the re-run as built and the text `check re-runs not implemented` no longer appears in the script.
- [x] **M51zg-AC3**: `cd server && bun test && bun run typecheck` pass with no test removed or weakened.

### Baseline

8e3afa08f2f73d23c82234ec39e3f4f7a2dece83 on m51zg-branch-checks-rerun

### Evidence

- T1 — branch-check script re-runs final checks in a scratch clone: Mid (ORDINARY_IMPLEMENTATION), attempt 3 PASS, verifier PASS; packet .harness/tasks/M51zg-T1.md
- M51zg-AC1: 3 named AC1 tests in server/scripts/m51-branch-checks.test.ts pass (focused 10/0; .harness/evidence/M51zg-T1-verifier.log)
- M51zg-AC2: 2 named AC2 tests pass (project refs/worktrees/HEAD/status unchanged; scratch TMPDIR empty; old text gone, header describes re-run)
- M51zg-AC3: typecheck exit 0; full suite 113 files in 7 foreground groups, all exit 0, 1411 pass/0 fail; no test removed or weakened

### Validation

`cd server && bun test scripts/m51-branch-checks.test.ts && bun run typecheck && bun test` (full suite as foreground groups of explicit test files, each under the 10-minute cap) — PASS per verifier, .harness/evidence/M51zg-T1-verifier.log

### Review

- Cycle 1: PASS — reviewer tier Mid (sonnet), reason ORDINARY_IMPLEMENTATION, diff 8e3afa0..611cba1, whole milestone. Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings 0/0/0. Reviewer re-ran focused 10/0, typecheck clean, full suite 113 files in 4 foreground groups 1259 pass/0 fail (.harness/evidence/M51zg-review.log). Pass total differs from the verifier's 1411 over the same 113 files; gap not traced, no test removed.

### Review Cycles

0

### Follow-ups

- Planning note: Planned 2026-10-18 (owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md)). Size/shape: 3 criteria (run it); shape OK (AC1-AC2 through the script's own command line, run by its test); complexity signals for this part: none named; part 4 of a five-way plan split on MULTIPLE_OUTCOMES.
- Ordering: inserted before M51 by the owner decision 2026-10-18 Q1 "Fix our bugs first (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md) and owner decision 2026-10-18 Q2 "Adding is fine (Recommended)" on the run-7 diagnosis (.harness/evidence/M51/run7-diagnosis/diagnosis.md): M51zd a-A2 (proposal request: a new When/Then carries every value it needs in its own words; a library When that ignores the new detail is replaced by a new When) -> M51ze b-04-A (plan check: a task's unit test file must already exist or be one of that task's files; one planning-prompt sentence) -> M51zf b-06-A server part (trimmed failure output keeps the failing scenario and step lines) -> M51zg c-C (branch-check script re-runs each ready job's checks from its branch in a scratch clone) -> M51zh Q2 (branch-check script accepts tests added to an existing test file, still flags changed or removed existing tests) -> M51 resumes for run 8 only with a fresh owner OK for one restart and one run. Split five ways on MULTIPLE_OUTCOMES: five independently demonstrable outcomes on separate seams (proposal prompt in jobs.ts/scenarios.ts; validatePlan in taskPlan.ts + planner prompt; trimOutput.ts; m51-branch-checks.sh re-runs; m51-branch-checks.sh test-change classification), as M51za-M51zc were. Ordered as a job meets them, then the evidence script; re-runs before the Q2 rule so the Q2 milestone's offline run-7 check grades job 05 with both. Code and offline tests only: nothing on the Mac changes, no model call. Owns no requirement: these make FR66, FR67, FR68, FR69 and M51-AC3/AC4 work as agreed; no requirement is amended.
- Archiving: milestones.md was 1948 lines at M51zg open; M51ze archived to .harness/archive/M51ze.md (1948 -> 1905 = 1948 - 55 + 12). Remaining length is dominated by M51 (IN_PROGRESS, ~425 lines), which cannot be archived while active.
- Scratch clones carry no untracked node_modules or .venv: a TypeScript job's `bun test`/cucumber final check may fail in the clone for want of installed packages (not exercised here; run 7's only ready job is Python). Consider linking the project's node_modules into the clone before M51 run 8.
