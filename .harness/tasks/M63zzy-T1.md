TASK M63zzy-T1 — a blank unit_test_command makes planChecks use the project's own unit command

Tier: Cheap (haiku). Routing: tier=Cheap model=haiku reason_code=BOUNDED_LOW_RISK detail="one-line change in planChecks with stated input/output and a stated test oracle; one production file"

Goal:
In server/src/jobs/taskChecks.ts, planChecks currently builds the unit check as
`{ check: "unit", argv: unitTestArgv(task.unit_test_command, commands) }`. When task.unit_test_command is blank
("" or only whitespace), unitTestArgv returns [] and runTaskChecks records exit 127 "The unit command is empty." on
every try. Change planChecks so that when `task.unit_test_command.trim() === ""` the unit argv is
`unitTestArgv(commands.unit, commands)` (the project's own unit command, with `uv run` prefixed for a bare Python tool
exactly as unitTestArgv already does). A non-blank unit_test_command must give exactly today's argv.

Build it Red -> Green -> Refactor: write the new test first, run it and see it fail, then make the change.

Acceptance Criteria (from milestone M63zzy in .harness/milestones.md):
- AC1: planChecks for a config-only task (files ["src/index.css"]) with unit_test_command "" or only spaces gives a
  unit check whose argv is the project's unit command (["bun","test"] for the TypeScript commands; ["uv","run","pytest"]
  for Python commands whose unit is bare pytest while another command uses uv run), never an empty argv; a non-blank
  unit_test_command gives today's argv.
- AC2: A plan holding that task is accepted by validatePlan (server/src/jobs/taskPlan.ts), and runTaskChecks over it
  with a stub that passes runs the project's unit command for the unit check and records no "The unit command is empty."
  (Look at how existing tests in src/jobs/taskChecks.test.ts drive runTaskChecks in a temp worktree with stub commands
  and follow that pattern; e.g. a temp dir holding a fake `bun`/script on a commands object whose unit command passes
  the allow-list. Check the recorded CheckRecord for check "unit": its command equals the project's unit command, exit
  0, and no record's output contains "The unit command is empty.".)
- AC3: no existing test file's expect line is changed or removed; focused tests and typecheck pass.

Facts to rely on:
- Find the TypeScript project commands and PYTHON_COMMANDS in server/src/jobs/createProject.ts (taskChecks.test.ts already
  imports PYTHON_COMMANDS). If PYTHON_COMMANDS' unit is not bare pytest, build a Python-style commands object in the
  test whose unit is "pytest" and whose lint/typecheck use "uv run ...".
- unitTestArgv must stay unchanged: taskChecks.test.ts:139 expects unitTestArgv("  ", ...) to be [].
- validatePlan must stay unchanged: taskPlan.test.ts:75 expects a blank command's plan back as given.
- runTaskChecks' empty-argv branch, runFinalChecks, taskRedGreen.ts, taskFailFirst.ts, allowList.ts, prompts: unchanged.

Relevant Files:
- server/src/jobs/taskChecks.ts (planChecks ~line 60, unitTestArgv ~line 50, runTaskChecks ~line 174)
- server/src/jobs/taskChecks.test.ts, server/src/jobs/taskPlan.ts, server/src/jobs/createProject.ts

Files Allowed To Change:
- server/src/jobs/taskChecks.ts
- server/src/jobs/taskChecksBlankUnit.test.ts (new)

Constraints (no exceptions):
- Do not change any existing test file. Do not weaken tests. Follow existing repository patterns.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean, never switch branches.
  The tree holds other people's uncommitted changes (.harness/evidence/e2e/..., untracked reports/, untracked
  server/scripts/e2e-runner-package.test.ts): leave them alone.
- Never contact 127.0.0.1:7789 (the owner's real server), never use launchctl, never start the fix-loop driver.
- Run commands in the foreground once with a timeout; no polling or sleep loops; never background a command.
- Never run the full test suite. Never copy tokens into any file or output.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server, one foreground group, then typecheck):
bun test src/jobs/taskChecksBlankUnit.test.ts src/jobs/taskChecks.test.ts src/jobs/taskPlan.test.ts src/http/featureRetryKeepsChecks.test.ts src/http/impossibleChecksRemovedRoutes.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (command, pass/fail counts, exit status; red-run evidence of the new test failing before the change)
- Test result (PASS/FAIL)
- Unresolved issues
