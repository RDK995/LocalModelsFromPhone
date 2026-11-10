TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "one conditional report section in one function, stated text, stated tests".

Goal:
The end-to-end runner's report.md gains a "## Out-of-task warnings" section listing every `red_out_of_task_warning` event of the run's jobs, only when there is at least one (FR197 (3), AC196 (d)). A run with none writes exactly today's report.

Relevant Requirements:
- FR197 (3): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3579-3606. AC196 (d): lines 5276-5283.

Design (decided):
- In server/scripts/e2e-runner.ts, `writeRunFolder` (~line 488) builds `report` from an array. `jobRecords` (Map job id -> the job JSON last fetched from GET /v1/jobs/:id) holds each job's `events` array ({ at, kind, detail }). Collect, in job order then event order, every event with kind "red_out_of_task_warning" as lines `- <job id>: <detail>`. When there is at least one, insert right before the "## Jobs" heading:
  "## Out-of-task warnings", "", ...lines, ""
  When there are none, insert nothing (the report string must be byte-identical to today's).
- Treat a job record without an events array as having none.

Acceptance Criteria:
- New test file server/scripts/e2e-runner-warnings.test.ts (bun:test; copy the setup style of server/scripts/e2e-runner-failures.test.ts / e2e-runner.test.ts, which drive the runner against a fake server) proves: (a) with one job whose record has two red_out_of_task_warning events (and other events), report.md contains "## Out-of-task warnings" followed by exactly those two lines in order, placed before "## Jobs"; (b) with no such events, report.md has no "## Out-of-task warnings" heading.
- The existing runner tests in Tests pass with no edit to any existing test file.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/scripts/e2e-runner.ts (writeRunFolder ~488-535; jobRecords set ~229)
- server/scripts/e2e-runner-failures.test.ts, server/scripts/e2e-runner.test.ts (style and fake-server setup)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-warnings.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour.
- Do not edit any existing test file. Do not weaken tests. No new dependencies. Write the test first and see it fail.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Leave other uncommitted files alone (server/scripts/e2e-runner-package.test.ts and server/src/jobs/orkerTurn.ts are not yours). Another worker may be editing server/src/jobs/*.ts and server/src/http/* at the same time; do not touch them. If typecheck fails only in files you did not change, report that.
- Do not contact 127.0.0.1:7789. Run tests in the foreground only, never backgrounded.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-warnings.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
