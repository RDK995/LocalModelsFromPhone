TASK M63zzzh-T1 — pure helper that fills a red/green task's missing or invalid test_file and a command that does not run it

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK - a small isolated pure function in a new file with fully stated inputs and outputs, settled by unit tests; nothing calls it yet.

Repository: /Users/ryankenny/Projects/CodingHarnessv2 (TypeScript, Bun; server code under server/). Branch m63zzzh-fill-test-file.

Goal:
Create server/src/jobs/taskPlanFillTestFile.ts exporting:

```ts
export interface TestFileFill { index: number; test_file?: string; unit_test_command?: string } // only the fields that changed, with their NEW values
export function fillRedGreenTestFiles(tasks: readonly unknown[], opts: { worktreePath: string; runner: string }): { tasks: unknown[]; changes: TestFileFill[] }
export function fillRedGreenReply(reply: string, opts: { worktreePath: string; runner: string }): { reply: unknown; changes: TestFileFill[] }
export function testFileAddedDetail(changes: readonly TestFileFill[]): string
```

Rules for fillRedGreenTestFiles (FR178 (1)-(2)); never mutates its input (copy a task before changing it; unchanged tasks may be returned as the same object):
- Skip (leave unchanged) any entry that is not well formed: not a plain object, or goal not a non-empty string, files not a string array, unit_test_command not a string, scenarios not a string array (same shape test validatePlan in server/src/jobs/taskPlan.ts ~lines 152-162 uses). Skip a task where isConfigOnlyTask(task.files) is true (server/src/jobs/taskPlan.ts:71).
- Step 1, test file. If task.test_file is not a string, or is empty/blank, or pathInsideWorktree(test_file, opts.worktreePath) is false (taskPlan.ts:83), or isTestFile(test_file) is false (server/src/jobs/taskGuards.ts): derive a name from the task's FIRST file (after stripping leading "./") for which isTestFile is false. If that file ends in ".py": `tests/test_<base>.py` where base is the file name without folder and without ".py" (src/kit/farewell.py -> tests/test_farewell.py). Otherwise use testNameFor (server/src/jobs/taskPlanPlaceholder.ts, currently a private function: add `export` to it, change nothing else there) (src/main.tsx -> src/main.test.tsx). If there is no non-test file, or the derived name (stripped of "./") equals one of the task's files (stripped of "./"), leave the task wholly unchanged (no step 2 either). Otherwise set test_file to the derived name, remembering the old test_file value (if it was a non-empty string) as `old`.
- Step 2, command. Let words = unit_test_command.trim().split(/\s+/).filter(w => w !== ""); let named = unitTestFilesInCommand(words) (taskPlan.ts:105). If named (each stripped of "./") includes the (possibly new) test_file (stripped), the command is fine. Otherwise:
  - if step 1 replaced the test file and some word, stripped of "./", equals `old` stripped of "./": replace every such word with the new test_file;
  - else if words is empty: command = `${opts.runner} ${test_file}`;
  - else if named is empty (only a runner and flags, e.g. "bun test" or "uv run pytest -q"): append the test file (`bun test` -> `bun test src/main.test.tsx`);
  - else (the command names a different test file): leave the command unchanged.
  Commands are rebuilt as words.join(" ").
- A task with a valid test_file whose command already runs it is unchanged. A task whose test_file is valid but whose command names no file gets only the command filled.
- changes: one entry per changed task, index = 0-based position, with only the changed fields.

fillRedGreenReply: JSON.parse the reply; if it throws, or the value is not an object with a `tasks` array, return { reply, changes: [] } (the original string, untouched, so validatePlan reports it as today). Otherwise return { reply: { ...value, tasks: filled.tasks }, changes } (when changes is empty, returning the parsed value is fine).

testFileAddedDetail: one clause per change joined with "; ", task numbers 1-based: `task 2: test_file src/main.test.tsx, command bun test src/main.test.tsx`; with only a command change `task 1: command bun test kit-placeholder.test.ts`; with only a test_file change `task 3: test_file tests/test_x.py`.

Relevant Requirements:
FR178 (1), (2), (5); AC177 (a)-(c). Read .harness/requirements.md lines 2850-2895 and 4318-4332.

Acceptance Criteria:
- M63zzzh-AC1: The pure fill helper on run eufiln's attempt-1 plan (task 1 package.json, src/App.tsx, test_file kit-placeholder.test.ts, command `bun test`; task 2 src/main.tsx, test_file "", command "") gives task 1 the command `bun test kit-placeholder.test.ts` with its test file unchanged and task 2 test_file src/main.test.tsx with command `bun test src/main.test.tsx`, and validatePlan with redGreen accepts the result; a not-a-test or outside-project test_file is replaced by the derived name with a command word naming the old file swapped; a Python task src/kit/farewell.py with no test_file gets tests/test_farewell.py; a runner-and-flags command gets the test file appended.
- M63zzzh-AC2: The fill helper leaves unchanged an already-valid task, a config-only task, a task whose command names a different test file, a task whose derived name is in its own files, and a task with only test files, and does not mutate its input.

Tests required — new file server/src/jobs/taskPlanFillTestFile.test.ts (bun:test, follow server/src/jobs/taskPlanPlaceholder.test.ts's style; use a temp dir from mkdtempSync as worktreePath). Test names contain "M63zzzh-AC1" or "M63zzzh-AC2":
AC1: (a) eufiln attempt 1 exactly as above, runner "bun test", both scenarios lists e.g. ["S1"]; assert both tasks and the changes; then validatePlan({tasks: filled}, { approvedScenarioNames: ["S1"], worktreePath, redGreen: true }) returns ok (create kit-placeholder.test.ts in the temp worktree if validatePlan needs the test file to exist — read validatePlan to see; do NOT pass checkUnitCommand). (b) test_file "features/steps/ken-menu.steps.ts" with files ["src/App.tsx"] and command "bun test features/steps/ken-menu.steps.ts" -> test_file src/App.test.tsx, command "bun test src/App.test.tsx". (c) test_file "../outside.test.ts" (outside) -> replaced by derived name. (d) Python files ["src/kit/farewell.py"], no test_file key, command "uv run pytest tests/test_farewell.py" -> test_file tests/test_farewell.py, command unchanged (changes entry has only test_file). (e) command "bun test --bail" with a valid test_file -> "bun test --bail <test_file>". (f) empty command with runner "uv run pytest" for a Python task -> "uv run pytest tests/test_<base>.py". (g) testFileAddedDetail strings as above. (h) fillRedGreenReply: non-JSON "not json" returned as the same string with no changes; a JSON reply is filled.
AC2: unchanged cases — already valid task (same output, no change), config-only task ["package.json"] with test_file "", a task whose command names a different test file (test_file valid, command `bun test src/other.test.ts`), a task whose derived name is in its own files (files ["src/a.ts","src/a.test.ts"] with test_file ""), a task with only test files (files ["src/a.test.ts"], test_file ""), a malformed entry (e.g. missing goal) left as is; and non-mutation: deep-copy input with structuredClone before the call and assert toEqual afterwards.

Relevant Files:
- server/src/jobs/taskPlan.ts (validatePlan ~118-190, isConfigOnlyTask 71, pathInsideWorktree 83, unitTestFilesInCommand 105) — do not change
- server/src/jobs/taskPlanPlaceholder.ts (testNameFor, ~line 20) — only add `export`
- server/src/jobs/taskGuards.ts (isTestFile) — do not change
- server/src/jobs/taskPlanPlaceholder.test.ts (style) — do not change

Files Allowed To Change:
- server/src/jobs/taskPlanFillTestFile.ts (new)
- server/src/jobs/taskPlanFillTestFile.test.ts (new)
- server/src/jobs/taskPlanPlaceholder.ts (add `export` to testNameFor only)

Constraints:
- Red -> Green -> Refactor: write the test file first and see it fail, then implement.
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not modify any existing test file. validatePlan and its reasons are unchanged.
- Never git stash/reset --hard/checkout -- <path>/restore/clean; others' uncommitted changes exist in the tree — leave them alone. Do not commit. Never switch branch, never push. Do not touch .harness/ except your log .harness/evidence/M63zzzh-T1-worker.log. Never contact 127.0.0.1:7789; no launchctl. Never copy tokens anywhere.
- Run each command once in the foreground; never background; no polling loops; no full suite.

Tests (foreground, from server/):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanPlaceholder.test.ts src/jobs/taskGuardsTestFileExt.test.ts src/jobs/taskChecksBlankUnit.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Unresolved issues
