# M51 run 7 - diagnosis C: protected-file guard and branch-check re-runs (read-only, offline)

## Failure

Two linked findings on job `05-py-greet-shout` (the only job that reached `ready_for_sign_off`).

1. Its last commit `6b3fd18` ("ken-code: task 2: Add a test for the loud parameter in the test suite") changed `tests/test_greet.py` (8 lines added, none removed). `.harness/evidence/M51/run7/branch-checks.log` reports it:
   `FROZEN-CHANGE 05-py-greet-shout 6b3fd18 tests/test_greet.py (protected-test, status M)`
   M51-AC4 (`.harness/milestones.md:1345`): "no commit changed a frozen `.feature` or step-definition file or a protected unit test". The server's guard did not stop the commit.
2. `server/scripts/m51-branch-checks.sh` does not re-run a ready job's checks, so M51-AC3's "(re-run independently from the job branch)" was never done for 05.

## Evidence

### Q1 - what "protected" means (rule and code)

Requirement text, `.harness/requirements.md:615-617` (FR67):
"New unit tests follow the same rule inside each task: they must fail before the change and are protected once they do."
FR69, `.harness/requirements.md:640`: "checks that only the task's allowed files changed and that no frozen or protected file changed,"
AC47, `.harness/requirements.md:1005`: "an edit to a file outside the task's list, to a protected test, or newly skipping a test is rejected and not committed".

So by the requirements, "protected" = a NEW unit test that has been proven to fail first. Nothing says an existing test is protected, and nothing says additions to a test file are forbidden.

The list is `job.protected_tests`. It is created empty, `server/src/jobs/jobs.ts:392`: `protected_tests: [],`. It is filled only after a task has passed the guard and been committed, `server/src/jobs/jobs.ts:1957-1960`:
```
      for (const p of ff.newTests) {
        const entry = { path: p, sha256: sha256Of(join(worktree, p)) };
        job.protected_tests = [...(job.protected_tests ?? []).filter((t) => t.path !== p), entry];
      }
```
`ff.newTests` comes from `newTestFiles`, `server/src/jobs/taskFailFirst.ts:18-25`:
```
/** Changed paths that are new (untracked at the last commit) test files still present on disk. */
export async function newTestFiles(worktree: string, changed: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const p of changed) {
    if (isTestFile(p) && existsSync(join(worktree, p)) && !(await isTracked(worktree, p))) found.push(p);
```
A test file counts only if it is NOT tracked at the last commit, i.e. brand new. When the list is computed: after each committed task (not at plan time, not from the base commit); it grows task by task. Frozen files are separate: hashed once at `checks_frozen` (`jobs.ts:1203`, `job.frozen_checks = hashChecks(worktree, language, at);`).

Enforcement: once per task, after the four checks pass, in `guardAndCommit` (`jobs.ts:1917-1926`):
```
      taskFiles: [...new Set([...task.files, ...manifestFiles])],
      frozen: job.frozen_checks?.files ?? [],
      protectedTests: job.protected_tests ?? [],
```
then `runGuard` (`server/src/jobs/taskGuards.ts:81-113`). The rules there: a changed path not in the task's files is a violation (line 91); a listed frozen/protected file whose hash differs or is gone is a violation (lines 93-101); a skip marker added to a test file is a violation (lines 102-111). Not enforced on worker file writes (the worker's edit is applied immediately; the guard looks at the worktree afterwards), and not in the final checks.

### Q2 - why 6b3fd18 got through

Record `records/05-py-greet-shout.json`:
- `protected_tests` = `[]` (at the end of the job; it was empty throughout because neither commit created a new test file).
- `plan.tasks[1]` = `{"goal": "Add a test for the loud parameter in the test suite", "files": ["tests/test_greet.py"], "unit_test_command": "uv run pytest tests/test_greet.py", ...}`. The plan itself named `tests/test_greet.py` as the file task 2 may change.
- `checks[12]` task 1: `check` = `guard`, `command` = `file guard`, `exit_status` = 0, `output` = `''`.
- `events[22]` = `{"kind": "task_committed", "detail": "task 2: 6b3fd18"}`.

The base-commit file (`git -C ~/Projects/ken-code/m51-py show c187837:tests/test_greet.py`) already existed and was tracked:
```
from kit.greet import greet


def test_greet_says_hello() -> None:
    assert greet("Ken") == "Hello, Ken!"
```
and 6b3fd18 only appended two functions (`git show 6b3fd18`: "tests/test_greet.py | 8 ++++++++").

Answer: (a) is the cause, in a specific form. `tests/test_greet.py` was not on the server's protected list because the list holds only test files the JOB created (untracked at the time), and the file pre-dates the job. The guard did run (checks[12]) and was correct by its own rules: the file was in the task's file list, not frozen, not protected, and no skip marker was added. (b), (c), (d) are not the cause: path form is plain relative and matched; the guard ran on the same stage that wrote the file. Side effect: because the file was tracked, `newTestFiles` returned nothing, so the fail-first proof (`taskFailFirst.ts:84-85`: `const newTests = await newTestFiles(...)` / `if (newTests.length === 0) return { newTests, rejected: false, output: "" };`) was skipped; the two added tests were never shown to fail before the change, and task 1 had already made `loud` work.

### Q3 - definitions compared

- Server: `taskGuards.ts:47-50` isTestFile is only a name pattern; the protected LIST holds only new test files the job created; frozen = the hashed `.feature` and step files at `checks_frozen`.
- Branch-check script header, `server/scripts/m51-branch-checks.sh:6-7`: "protected = taskGuards.ts isTestFile(): *.test.ts, *.spec.ts, test_*.py, *_test.py". The script treats EVERY modify/delete/rename of ANY file matching the test-name pattern as FROZEN-CHANGE (header: "Every other added frozen/protected file, and every modify/delete/rename, is FROZEN-CHANGE."), including pre-existing test files and including additions.
- M51-AC4: "a protected unit test" - ambiguous; read with FR67 it means the job's own proven-failing new tests; read by the script it means any unit test file.
- Disagreement: the script (and the AC4 letter as the owner reads it) is stricter than the server. Under the server's rule 6b3fd18 is allowed behaviour; under the script's rule it is a violation. A job that must extend an existing test file (the usual way to add a unit test to a kit with `tests/test_greet.py`) is guaranteed to trip the script.

### Q4 - what the worker was told

The worker's per-task message, `jobs.ts:1672`:
`Goal: ${task.goal}\nUnit tests: ${task.unit_test_command}\nScenarios: ...\nFiles you may change: ${task.files.join(", ")}\n...`
A grep of `server/src/jobs/workerTurn.ts`, `taskPlan.ts` and `workerActions.ts` for "protect", "frozen", "existing test" and "fail first" found nothing: the worker is told no rule about protected tests. The planner prompt (`jobs.ts:1332-1335`): "You split a coding job into tasks. Each task has a goal, 1 or 2 files to change (relative paths inside the project, no .., new files allowed), the command that runs its unit tests, ..." also says nothing about not touching existing tests, and the plan listed `tests/test_greet.py` for task 2. Task 2's last worker reply (last `model_calls` entry, index 20): `{"action":"finish","summary":"Added two new tests for the loud parameter: one testing a loud greeting (uppercase) and one testing an explicitly normal (non-loud) greeting. All checks passed."}`.

### Q5 - branch-check script claims

`server/scripts/m51-branch-checks.sh:15`: "# No server calls. No worktrees are added: checks are re-run only for ready_for_sign_off jobs."
`server/scripts/m51-branch-checks.sh:108`: `... else echo "ready_for_sign_off jobs: $ready (check re-runs not implemented)"; fi`
The header claims re-runs happen for ready jobs; line 108 shows nothing is run. `branch-checks.log` ends with "ready_for_sign_off jobs: 1 (check re-runs not implemented)". The gap was already recorded in `.harness/milestones.md` (line ~1378: "the branch-checks script prints 'check re-runs not implemented' (line 108), so T10 needs a small read-only addition").

## Reproduction

All offline, no model, no server. Scratch clones under mktemp; the fixture repo `~/Projects/ken-code/m51-py` was only cloned from.

1. `cd server && bun test src/jobs/taskGuards.test.ts src/jobs/taskFailFirst.test.ts` -> "16 pass / 0 fail" (existing tests of the guard and fail-first; the shell exit code was not captured by my pipeline, so exit 0 is inferred from "0 fail").
2. Scratch clone of m51-py checked out at `3f5e2b2` (task 1's commit), with `git diff 3f5e2b2 6b3fd18 | git apply` giving the exact uncommitted state the guard saw (`M tests/test_greet.py`). Then `bun run <scratch>/repro.ts <clone>` (calls the real `runGuard` and `newTestFiles`, with the frozen list from the record) -> exit 0, output:
   - `server protected_tests in record: []`
   - `A) guard with record's protected_tests: {"ok":true,"violations":[],"changed":["tests/test_greet.py"]}`
   - `newTestFiles: []`
   - `B) hypothetical guard with base test_greet.py protected: {"ok":false,"violations":["Protected test file tests/test_greet.py was changed; it was restored."],"changed":["tests/test_greet.py"]}`
   So the guard passes the diff exactly as the record shows (demonstrated), and would have refused it only if the pre-existing file had been on the protected list (demonstrated for the hypothetical).

## Cause and category

- Failure 1 (6b3fd18 allowed): primary HARNESS_DEFECT, secondary PROMPT_CONFIG. Confidence high that the cause is "the protected list only contains new test files the job created" (demonstrated by code, record `protected_tests: []` and the offline run). Whether it is a defect depends on the reading of FR67/AC4: the code does exactly what FR67 says ("New unit tests ... are protected once they do"), so the real defect is a mismatch between the server's definition and the branch-check script/AC4 wording (script and AC4 are stricter). The secondary part: the planner prompt and worker message say nothing about existing tests, so a plan that edits the existing test file is normal. Inference (not demonstrated): that the owner intended "protected" to cover existing test files too.
- Failure 2 (no re-run): HARNESS_DEFECT in the evidence script (header says it re-runs; code does not). Confidence high, demonstrated by the quoted lines.
- Whether 05's code was correct: not in doubt (see below); this is not a MODEL_LIMIT.

## Repeat of an earlier run?

No. Earlier runs failed at the red gate / step definitions (run 6 diagnosis, `run6-diagnosis/b-step-definitions.md`). The protected-test mismatch is first seen in run 7 because 05 is the first job in any run to reach the tasks stage and add a test. The "re-runs not implemented" gap was already known (`milestones.md` M51 notes, T10 was meant to add it) and never built.

## Independent re-run of 05

Method: `git clone ~/Projects/ken-code/m51-py` into a mktemp dir, `git checkout ken-code/5a0bb434-dec2-4978-80f4-22274740ff0d` (HEAD `6b3fd18`), `uv run` for each command in the record's `checks[]` (no model, `.venv` created in the scratch clone). Commands from the record: `uv run ruff check`, `uv run pyright`, `uv run pytest tests/test_greet.py`, `uv run behave --name ^loud greeting with name Ken$ --name ^normal greeting with name Ken$ --name ^explicitly normal greeting$`, final `uv run pytest`, final `uv run behave`.

| Command | At 6b3fd18 | With 6b3fd18's test additions reverted (tests/test_greet.py = c187837 version) |
|---|---|---|
| `uv run ruff check` | exit 0, "All checks passed!" | exit 0, "All checks passed!" |
| `uv run pyright` | exit 0, "0 errors, 0 warnings, 0 informations" | exit 0, same |
| `uv run pytest tests/test_greet.py` | exit 0, "3 passed in 0.01s" | exit 0, "1 passed in 0.00s" |
| `uv run behave --name ...` (3 task scenarios) | exit 0, "3 scenarios passed, 0 failed, 1 skipped" | exit 0, same |
| `uv run pytest` | exit 0, "3 passed in 0.00s" | exit 0, "1 passed in 0.00s" |
| `uv run behave` | exit 0, "4 scenarios passed, 0 failed, 0 skipped; 12 steps passed" | exit 0, same |

The four frozen files in the clone hash to the values in the record's `frozen_checks.files` (`features/greet.feature` be9a1436..., job feature 6fff756f..., `greet_steps.py` 8598cdc8..., job steps 87185a77...), so the lock held. Conclusion: 05's code passes every recorded check without its added tests; the added tests are harmless extra coverage but are a breach of AC4's letter as the script reads it. AC3's re-run for 05 is therefore now evidenced (this section), but only as a one-off by hand, not by the script.

## Fix options

| Option | Change | Build cost | Mac time to prove | Risk | Changes agreed requirement? |
|---|---|---|---|---|---|
| A. Align the evidence rule with the server: make the script (and its AC4 reading) flag only frozen files, plus protected = test files the job added that later changed/deleted; treat appended tests to a pre-existing test file as allowed | `server/scripts/m51-branch-checks.sh` (+ `.test.ts`); record the reading of "protected unit test" in milestones M51-AC4 | small (1 task) | none for the script; run 7's 05 would then pass AC4 offline | Weakens AC4 as the script reads it; it matches FR67 as written | AC4 wording is clarified, not FR67. If the owner wants to keep the strict reading, A is a milestone-criterion edit: NEEDS REQUIREMENTS STEP (M51-AC4 interpretation, owner decision) |
| B. Make the server enforce the strict reading: add every pre-existing test file (hash at the base commit, or at each commit) to `protected_tests` at worktree creation, and tell planner/worker not to edit existing tests (new test files only) | `jobs.ts` (fill `protected_tests` when `frozen_checks` are hashed), `taskGuards` (no change), planner/worker prompt text, tests | medium (2-3 tasks) | a new live job run (~10 min for a single 05-like job; a full six-job run is hours) | Jobs that need to extend an existing test file (common in the kits) would be rejected by the guard; the plan would need "new test file" tasks; may lower the pass rate | NEEDS REQUIREMENTS STEP: FR67 ("New unit tests ... are protected once they do") and FR69 would need the added scope of existing tests; AC47 wording too |
| C. Build the missing re-run into the branch-check script: for each ready job add a scratch clone outside the project (mktemp), check out the job branch, run the checks[] commands, remove the clone | `server/scripts/m51-branch-checks.sh` (+ test), fix header line 15 or implement | small-medium (1-2 tasks) | none (offline; the manual run above is the proof of the method) | Low; clone is read-only on the project | No (M51-AC3 already requires "re-run independently from the job branch") |

Suggested combination: C is needed regardless. For the protected question this is an owner decision between A and B. The evidence (05 passes without the extra tests; the file pre-existed; the server follows FR67 literally; the planner is free to name the file) makes A the cheaper fix and B the stricter one; I do not see a MODEL_LIMIT here. The deferred options F-values, F-libcode, F-cap and F-allowreuse are not made more or less compelling by this evidence: 05's red gate took 3 attempts (events[11], events[14]) but passed, and nothing in 05's tasks stage depended on them.
