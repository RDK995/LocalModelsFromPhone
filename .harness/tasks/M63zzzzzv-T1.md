TASK M63zzzzzv-T1  (tier: Cheap, model haiku, reason_code BOUNDED_LOW_RISK)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzv-rules.txt (session rules; follow exactly).

Goal:
In deriveRedGreenSource (server/src/jobs/taskPlanDerive.ts), before the call to fillRedGreenTestFiles, a red/green source task whose
test_file is missing, empty or not valid (not a string / blank / not inside the worktree / not isTestFile) and whose `files` contain a
test file has that test file taken out of `files` and set as its `test_file`. Which test file: the one equal (pathKey) to the derived
test name of the task's first non-test file (derivedTestName rules: testNameFor(file), or tests/test_<base>.py for a .py file); failing
that, the only test file in files when there is exactly one. Two or more test files and none matching: task left as is (today's path).
Then the existing fill/command logic runs unchanged on the moved task, so unit_test_command becomes `<runner> <test_file>` (or the sent
command when commandUsable and it runs that file). Do NOT change fillRedGreenTestFiles' behaviour; you may add `export` to the
existing `derivedTestName` in server/src/jobs/taskPlanFillTestFile.ts to reuse it (that is the only allowed change in that file).
derivePlanFields' change record then carries the new test_file (+ command) as today, so the existing plan_test_file_added event
records it with its detail format unchanged. Note: derivePlanFields builds `jobFiles` from the reply's files (incl. the test file);
leave that as is.

Also add the three fixture ids
  2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-1
  2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-2
  2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-3
to server/fixtures/plan-replies/accepted.json (keep its existing order/format convention; read src/jobs/planReplay.test.ts to see
how accepted.json is used and what "accepted" asserts, and make sure planReplay passes with them).

Red -> Green -> Refactor: write the new tests first, see them fail, then implement.

Relevant Requirements:
FR238 (1) and (3) — .harness/requirements.md lines 4920-4954. AC237 lines 6846-6851. Milestone M63zzzzzv-AC1.

Acceptance Criteria:
- New test file server/src/jobs/taskPlanDeriveOwnTestInFiles.test.ts (bun:test), using derivePlanFields with redGreen true and the
  options style used in src/jobs/taskPlanDerive.test.ts (runner "bun test" for the TS case):
  (a) this run's reply task {"goal":"Create the App component with a header and verify it renders correctly","files":["src/App.tsx","src/App.test.tsx"],"scenarios":["Header is displayed on the screen"]}
      -> files ["src/App.tsx"], test_file "src/App.test.tsx", unit_test_command "bun test src/App.test.tsx", exactly one change
      (index 0, test_file "src/App.test.tsx"), and validatePlan (as planAccept / taskPlan.test.ts call it, red/green on) accepts the derived plan
      (or use acceptPlanReply from planAccept.ts on the JSON reply with mode "plan", redGreen true — whichever matches existing test helpers; prove ok).
  (b) Python: files ["src/kit/farewell.py","tests/test_farewell.py"] (runner as python tests use, e.g. "uv run pytest") -> files ["src/kit/farewell.py"], test_file "tests/test_farewell.py".
  (c) a task with files ["src/a.ts","src/x.test.ts","src/y.test.ts"] (two test files, neither the derived name src/a.test.ts) is left as is (no move; whatever today's code does with it — assert files unchanged and test_file not set to either).
  (d) a single non-matching test file case: files ["src/a.ts","tests/other.test.ts"] -> moved: files ["src/a.ts"], test_file "tests/other.test.ts".
  (e) fillRedGreenTestFiles called directly with files ["src/App.tsx","src/App.test.tsx"] still returns the task unchanged (the M63zzzh-AC2 rule).
- server/fixtures/plan-replies/accepted.json contains the three ids above; GR passes.
- G1 passes, GR passes, TC passes. Existing tests' expect lines unchanged.

Relevant Files:
- server/src/jobs/taskPlanDerive.ts (deriveRedGreenSource ~67-80, derivePlanFields ~111-127)
- server/src/jobs/taskPlanFillTestFile.ts (derivedTestName ~24-28, fillTask ~41-55) — read only, except adding `export` to derivedTestName
- server/src/jobs/taskGuards.ts (isTestFile), server/src/jobs/projectPath.ts (pathKey), server/src/jobs/taskPlan.ts (validatePlan, isConfigOnlyTask)
- server/src/jobs/taskPlanDerive.test.ts, server/src/jobs/taskPlanFillTestFile.test.ts (~158) — patterns; do not edit
- server/src/jobs/planReplay.test.ts, server/fixtures/plan-replies/accepted.json, server/fixtures/plan-replies/replies/2026-11-15T15-26-35-483Z-ot6gs3__2060e02b__plan-{1,2,3}.json

Files Allowed To Change:
- server/src/jobs/taskPlanDerive.ts
- server/src/jobs/taskPlanFillTestFile.ts (only adding `export` to derivedTestName)
- server/src/jobs/taskPlanDeriveOwnTestInFiles.test.ts (new)
- server/fixtures/plan-replies/accepted.json

Constraints:
- Follow existing repository patterns (comment style naming the FR, pure functions, never mutate input).
- Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- No prompt, schema, validatePlan or reason-text change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/taskPlanDeriveOwnTestInFiles.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/taskPlanFillTestFile.test.ts src/jobs/taskPlan.test.ts src/jobs/planAccept.test.ts src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Unresolved issues
