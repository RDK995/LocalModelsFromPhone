TASK M63zzzzzp-T2   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzp-rules.txt (session rules, test groups).

Goal:
FR232 A3. When a new red test is locked for a task or for a split's sub-task, and the previously locked test at the same path has the same shape, the scenarios-clash memory (and the once-per-task mark) moves to the new task and hash, so a half learned before a split is kept; otherwise memory starts empty as today. Built red -> green -> refactor, cases added to the test file T1 created.

Relevant Requirements:
FR232 (A3) and AC231 in .harness/requirements.md (grep -n 'FR232' / 'AC231'; read the full FR232 bullet, line ~4706). Milestone M63zzzzzp ### Outcome in .harness/milestones.md (grep -n '^## M63zzzzzp').

Already done (T1, commit e1a212d9 - read its diff: `git show e1a212d9 -- server/src/jobs/jobs.ts`):
- RunContext.clashMemory: Map<PlannedTask, ClashMemory> (entry valid only while its sha256 equals the locked test's sha256; see clashMemoryFor ~4133), ctx.tree counter, ctx.scenarioClashes: Set<PlannedTask> (once-per-task mark), recordClashRun, clashIfComplete, the shared send-back method, worker-run pairing in the green stage.

Exact behaviour (server/src/jobs/jobs.ts):
A3. Where a new red test is locked for a task (the red-stage pass at ~4026: `ctx.redTests.set(task, redTest); job.protected_tests = lockRedTest(...)`), including a split's sub-task (splitTask ~3533 produces the sub-tasks, which then lock their own red test), find the old locked test at the same path (the test content that was locked before: e.g. the previous task's ctx.redTests entry / the parent task's entry for that path, or the protected test's previous content). If the old and new test have:
  - the same import lines (lines starting with `import`, trimmed, as a set or in order - pick one and say which), and
  - the same calls of the task files' names (trimmed): the occurrences in the test text of calls whose callee is a name taken from the task's files (e.g. `App` for src/App.tsx: `new App()`, `App(`, `render(<App`...); compare the trimmed call expressions/lines that mention those names),
  then move the clash memory entry (with its learned halves, re-keyed to the new task and the new sha256) and the once-per-task mark (scenarioClashes membership) from the old task to the new task. Otherwise the new task starts with no clash memory, as today.
Keep the shape comparison a small pure helper (exported only if the test needs it). Run memory tied to ctx.tree still applies: a split resets the worktree, so the moved halves are the already-learned unitFailScenariosPass / unitPassScenariosFail, not the pending same-tree runs.
Unchanged: every prompt and schema, FR200 (2) texts and once-per-task rule, FR201, refactor stage, T1's pairing behaviour.

Acceptance Criteria (M63zzzzzp-AC2):
- A half learned before a split is kept when the sub-task's new locked test at the same path has the same import lines and task-file calls, so the other half after the split fires the send-back (one red_test_scenarios_clash event, "scenarios-clash" feedback quoting both first lines);
- a re-locked test of a different shape (different imports or different task-file calls) starts with no memory (the other half alone after the split does not fire).

Tests (add cases to server/src/http/jobsRedScenariosClashWorkerRuns.test.ts; reuse its harness and the split approach of server/src/http/jobsSplitNewTest.test.ts / jobsSplitReset.test.ts):
- same-shape re-lock: learn one half (e.g. scenarios pass + unit fail on one tree) on the task, force a split (as those split tests do), the sub-task's red stage locks a test with the same imports and calls (content may differ elsewhere, so the sha differs), then the other half on one tree -> send-back fires once.
- different-shape re-lock: same, but the re-locked test calls a different form (e.g. `App()` vs `new App().render()`) or has different imports -> no clash event from the second half alone.
Show these new cases failing before the change (red evidence).

Relevant Files:
- server/src/jobs/jobs.ts (RunContext ~561; red lock ~4005-4030; splitTask ~3533; clashMemoryFor ~4133; recordClashRun; clashIfComplete)
- server/src/http/jobsRedScenariosClashWorkerRuns.test.ts (T1's file; keep its existing cases and their expect lines unchanged)
- server/src/http/jobsSplitNewTest.test.ts, jobsSplitReset.test.ts (read only; must keep passing)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedScenariosClashWorkerRuns.test.ts

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests; do not change any existing expect line. All session rules apply. Do not do FR232 B1/B2 (task T3).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedScenariosClashWorkerRuns.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: the failing test names)
- Interpretations made (shape rule details)
- Unresolved issues
