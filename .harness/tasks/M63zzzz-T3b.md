TASK M63zzzz-T3b — a task-1 rewind keeps the server's "checks frozen" commit

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one branch of one pure function (planRewind) plus new test cases in a test file created by this milestone; settled by a test with a real git repo.

Goal:
In server/scripts/e2e-checkpoint.ts `planRewind`, the `index === 0` branch (around line 262) sets task 1's starting commit to `job.worktree.base_commit`. The server makes a later commit on the job branch before task 1 starts, `ken-code: checks frozen` (server/src/jobs/jobs.ts ~2265 and ~2441, stored as `job.frozen_checks.commit`), so resetting to base_commit throws the frozen check files away while the job record still says they are frozen; the resumed task then fails every scenario check. FR198 (2)(d) says frozen checks are kept. Fix: for task 1, when `job.frozen_checks?.commit` is a string, the starting commit is that commit resolved through `input.resolveCommit` to exactly one commit (0 or 2+ matches -> not ok with a plain reason, like the task_committed branch); when `frozen_checks` is null or has no commit, keep today's base_commit behaviour. First read server/src/jobs/jobs.ts around 2200-2460 and the start of the task loop (runJob ~2654) to confirm no other commit lands on the job branch between the frozen-checks commit and task 1's first work; if one does (e.g. a dependency install commit recorded elsewhere in the job record), say so under Unresolved issues rather than guessing — do not invent a rule for it.

Relevant Requirements:
FR198 (2)(d) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR198]"): "frozen checks and the plan kept". Criterion M63zzzz-AC2 in .harness/milestones.md.

Acceptance Criteria:
- New test cases (add to server/scripts/e2e-checkpoint.test.ts, which this milestone created; do not change or remove any existing expect line in it): (1) planRewind for a job stuck at task 1 whose frozen_checks.commit resolves to one commit returns ok with point.startCommit equal to that full sha; (2) a frozen_checks.commit resolving to 0 commits returns not ok; (3) frozen_checks null keeps base_commit. If an existing expect in that file asserts base_commit for a task-1 job that HAS a frozen_checks.commit, do not edit it — stop and report it under Unresolved issues.
- Existing tests unchanged and passing.
- Update the RESUME_JOB_FIELDS note for `worktree`/`frozen_checks` to say which commit task 1 starts from (comment/note text only).

Relevant Files:
- server/scripts/e2e-checkpoint.ts (planRewind, RESUME_JOB_FIELDS)
- server/scripts/e2e-checkpoint.test.ts
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts (FrozenChecks type) — read only

Files Allowed To Change:
- server/scripts/e2e-checkpoint.ts
- server/scripts/e2e-checkpoint.test.ts (add tests only)

Constraints:
- Follow existing patterns. No new dependencies. Do not weaken or edit any existing test's assertions.
- Do not change anything under server/src/**. Do not touch ~/.phone-models-test, ~/.phone-models or .harness/evidence/**.
- Never push, commit, switch branches, git stash / reset --hard / checkout -- / restore / clean in the repository (temp repos are fine). No shell polling loops; run commands once in the foreground. Never copy tokens anywhere. Never contact 127.0.0.1:7789 except GET; never restart com.harness.server or use launchctl.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-checkpoint.test.ts scripts/e2e-runner-resume.test.ts && bun run typecheck

Return:
- Summary (what commits, if any, land between frozen-checks and task 1)
- Files changed
- Tests run
- Test result
- Unresolved issues
