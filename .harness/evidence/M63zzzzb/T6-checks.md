# M63zzzzb T6 checks (AC196 (e), FR197 (5))

Baseline: 62f134af5495188ec767d1ea3adf0a90621950b3. Milestone diff: `git diff 62f134af HEAD`.
HEAD at time of checks: 16f47cc758fff0a0d3303e775ce7ed25d3d3e7c1.
Read-only: no repository files changed, no git commands that change state. Test runs were from `/Users/ryankenny/Projects/CodingHarnessv2/server` against the working tree, which also contains other agents' uncommitted files (not touched).

---

## 1. Existing test files

Command: `git --no-pager diff --name-status 62f134af HEAD -- server`
Exit status: 0

Output (full, server scope):
```
M	server/fixtures/red-tests/labels.json
A	server/scripts/e2e-runner-warnings.test.ts
M	server/scripts/e2e-runner.ts
M	server/src/http/jobRoutes.ts
A	server/src/http/jobsRedOutOfTaskWarning.test.ts
M	server/src/jobs/jobs.ts
M	server/src/jobs/redContent.ts
A	server/src/jobs/redOutOfTaskCertain.test.ts
M	server/src/jobs/redReplay.ts
A	server/src/jobs/redReplayCertain.test.ts
M	server/src/jobs/redTestShape.ts
M	server/src/jobs/taskRedGreen.ts
```

`*.test.ts` files in the server diff:
- `server/scripts/e2e-runner-warnings.test.ts`: A (new)
- `server/src/http/jobsRedOutOfTaskWarning.test.ts`: A (new)
- `server/src/jobs/redOutOfTaskCertain.test.ts`: A (new)
- `server/src/jobs/redReplayCertain.test.ts`: A (new)
- No test file has status M or D.

Command: `git --no-pager diff 62f134af HEAD -- server | grep -E '^-.*expect\('`
Exit status: 1 (grep found no match; output empty)

Verdict: no changed or removed expect line in an existing test file. (No existing test file was modified or deleted, so there are no removed expect lines.)

---

## 2. Made-up model answer edits (fixtures)

Command: `git --no-pager diff --stat 62f134af HEAD -- server/fixtures`
Exit status: 0
Output:
```
 server/fixtures/red-tests/labels.json | 25 +++++++++++++++++++++++
 1 file changed, 25 insertions(+)
```

Command: `git --no-pager diff 62f134af HEAD -- server/fixtures | grep -E '^-[^-]'`
Exit status: 1 (no removed lines; output empty)

Command used to count labels: `jq` on `server/fixtures/red-tests/labels.json` and on the baseline version (`git show 62f134af:...`)
- Baseline: `good` 1, `fake` 4
- HEAD: `good` 6, `fake` 4
- Ids present in baseline and missing at HEAD: 0

Verdict: one file under server/fixtures was edited, `server/fixtures/red-tests/labels.json`. The change is an append of 5 new `good` labels (`2026-11-10T09-50-36-124Z-q4z53o__0005d750__t0-a1`, `...__t0-a2`, `2026-11-10T10-31-13-818Z-9hursh__f88d18c6__t1-a1`, `...__t1-a2`, `...__t1-a3`). No existing label was edited or removed. No other fixture file changed (no plan fixture changed).

No scripted test model reply was edited elsewhere in the diff; the only test-file changes are the four new `A` files listed in section 1.

---

## 3. Prompts and schemas unchanged

Locating prompt/schema sources: `grep -rlE 'prompt|Prompt|schema|Schema' server/src server/scripts --include='*.ts'`, excluding `*.test.ts`, gave 29 non-test source files (exit 0).
`server/prompts` does not exist. No `*.schema.json` file exists under `server`.

Command: `git --no-pager diff --stat 62f134af HEAD -- <those 29 files>`
Exit status: 0
Output: empty (none of the 29 prompt/schema-bearing non-test files changed in the milestone diff).

Keyword check on added/removed lines of the changed source files:
`git --no-pager diff -U0 62f134af HEAD -- <7 changed non-test source files> | grep -nE '^[+-][^+-].*([Pp]rompt|[Ss]chema|JSON|json_schema|format:)'`
Exit status: 1 (no matches)

Per-file verdict for the 12 changed non-.harness files (hunks read):
- `server/fixtures/red-tests/labels.json`: fixture data, append-only (see section 2). No prompt text, no schema.
- `server/scripts/e2e-runner-warnings.test.ts`: new test file. Not prompt text.
- `server/scripts/e2e-runner.ts`: adds an "Out-of-task warnings" section to the run report. No model prompt or schema.
- `server/src/http/jobRoutes.ts`: adds a `laterJobRequests` callback that reads the feature plan. No prompt text.
- `server/src/http/jobsRedOutOfTaskWarning.test.ts`: new test file.
- `server/src/jobs/jobs.ts`: passes `outOfTask: "certain_only"` and `laterJobFiles` into the red check; records a `red_out_of_task_warning` event. No prompt text or schema.
- `server/src/jobs/redContent.ts`: adds a `certain_only` branch and warning field. No prompt text or schema.
- `server/src/jobs/redOutOfTaskCertain.test.ts`: new test file.
- `server/src/jobs/redReplay.ts`: one added line `outOfTask: "certain_only"`. No prompt text or schema.
- `server/src/jobs/redReplayCertain.test.ts`: new test file.
- `server/src/jobs/redTestShape.ts`: 82 added lines, pure additions (`outOfTaskVerdict`, `laterJobFileOwners`); no removed lines. No prompt text or schema.
- `server/src/jobs/taskRedGreen.ts`: passes the new option and warnings through. No prompt text or schema.

Verdict: no prompt text sent to a model and no schema changed in the milestone diff.

---

## 4. Plan replay keeps every accepted id

Command: `cd server && bun test src/jobs/planReplay.test.ts`
Exit status: 0
Output (relevant lines, verbatim):
```
src/jobs/planReplay.test.ts:
accepted 40 of 103, 58 context incomplete
 5 pass
 0 fail
 12 expect() calls
Ran 5 tests across 1 file. [146.00ms]
```
Score line (printed by `console.log(scoreLine(results))` inside `planReplay.test.ts`, `src/jobs/planReplay.ts` `scoreLine`): `accepted 40 of 103, 58 context incomplete`.
Accepted-id gate (`gateLost(results, accepted)` in the same test): passes, so no accepted id is lost.

No separate script prints the plan replay score. `server/scripts/plan-replay-collect.ts` prints fixture-collection counts and was not run, because it writes fixture files.

Command: `git --no-pager diff 62f134af HEAD -- server/src/jobs/planReplay.ts server/fixtures`
Result: `server/src/jobs/planReplay.ts` is not in the milestone diff. Under `server/fixtures`, the only change is `red-tests/labels.json` (append only, section 2). No plan fixture changed.

Verdict: the plan replay test passes; no accepted id is lost; no plan fixture changed.

---

## 5. Focused test groups and typecheck

All commands run once in the foreground from `/Users/ryankenny/Projects/CodingHarnessv2/server`. Nothing was fixed.

Group 1: `bun test src/jobs/redTestShape.test.ts src/jobs/redTestShapeDotSlash.test.ts src/jobs/redTestShapeBareName.test.ts src/jobs/redContent.test.ts src/jobs/taskRedGreen.test.ts src/jobs/projectPath.test.ts src/jobs/redOutOfTaskCertain.test.ts`
- Exit status: 0
- Counts: 222 pass, 0 fail, 357 expect() calls
- Summary line: `Ran 222 tests across 7 files. [2.80s]`

Group 2: `bun test src/http/jobsRedTestShape.test.ts src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedOutOfTaskWarning.test.ts`
- Exit status: 0
- Counts: 51 pass, 0 fail, 502 expect() calls
- Summary line: `Ran 51 tests across 6 files. [206.50s]`

Group 3: `bun test src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts scripts/red-test-collect.test.ts src/jobs/redReplayCertain.test.ts`
- Exit status: 0
- Counts: 30 pass, 0 fail, 87 expect() calls
- Summary line: `Ran 30 tests across 4 files. [206.00ms]`

Group 4: `bun test scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-warnings.test.ts`
- Exit status: 0
- Counts: 19 pass, 0 fail, 1883 expect() calls
- Summary line: `Ran 19 tests across 3 files. [13.49s]`

Typecheck: `bun run typecheck`
- Exit status: 0
- Output: `$ tsc --noEmit` (no errors)

No failing group, so no failing test names to record.

---

## Verdicts summary

1. No changed or removed expect line in an existing test file.
2. One fixture file edited: `server/fixtures/red-tests/labels.json`, append only (5 new good labels, 0 removed).
3. No prompt or schema changed in the milestone diff.
4. Plan replay: `accepted 40 of 103, 58 context incomplete`; no accepted id lost; no plan fixture changed.
5. All four focused groups and typecheck exit 0 with 0 failures.

## Verifier note (orchestrator)

Verifier re-run of group 4 recorded `19 pass, 0 fail, 1815 expect() calls` (exit 0) against this file's 1883; pass/fail/exit match, the expect() total varies between runs of the e2e-runner tests. Both counts recorded; see .harness/evidence/M63zzzzb-T6-verifier.log.
