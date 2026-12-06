TASK M63zzzzzl-T4 — Acceptance-criteria checks for M63zzzzzl (AC4 evidence and focused groups); run and record, change no code

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run stated commands, record exact counts and diffs.

Goal:
Produce the evidence file .harness/evidence/M63zzzzzl-T4-checks.md with the raw output summary of each step below. Change no source or test file. Baseline is b0c336b4f7fdf73e8773f838a3908c9366cc0d5b; HEAD is the milestone branch m63zzzzzl-queue-wait-reason.

1. Existing test files' expect lines: `git diff b0c336b4 HEAD --stat -- '*.test.ts'`, then for every test file that EXISTED at the baseline (`git cat-file -e b0c336b4:<path>`), list every removed or added line containing `expect(` as file:line old -> new. The only allowed changes are in server/src/http/jobsRestart.test.ts (owner OK 2026-11-14 "Adjust test (Recommended)"): the comparison at ~405 and ~409 wrapped in withoutWaitReason, the new check at ~413 `waiting_to_start_because` ... `is interrupted`, and the new helper withoutWaitReason ~36-39. Report any other expect-line change in an existing test file as a VIOLATION (do not fix it). Also list setup-only (non-expect) changes in existing test files.
2. New test files added since baseline: list them (expected: server/src/http/jobsQueueWaitReason.test.ts, server/src/http/jobsStartCheckTimeout.test.ts, server/scripts/e2e-runner-queue-check.test.ts).
3. Prompts and schemas unchanged: `git diff b0c336b4 HEAD --stat` in full; then state whether any file under a prompts directory, any file whose name contains "prompt" or "schema", or any `*_SCHEMA` / prompt-text constant in a changed file's diff changed (`git diff b0c336b4 HEAD | grep -n '^[+-].*\(SCHEMA\|PROMPT\|prompt\)'`). Report what you find verbatim.
4. Focused groups, each a separate foreground run from server/, recording pass/fail counts and exit status:
   a. `bun test src/http/jobsQueueWaitReason.test.ts src/http/jobsStartCheckTimeout.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts`
   b. `bun test src/http/jobsRestart.test.ts src/http/jobsStop.test.ts src/http/jobsPackages.test.ts src/http/featureRecord.test.ts src/http/featureStop.test.ts`
   c. `bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-busy.test.ts scripts/e2e-runner-resume.test.ts`
   d. `bun run typecheck`
   e. `bun test src/jobs/planReplay.test.ts`
   f. `bun test src/jobs/redReplay.test.ts`
   Known pre-existing failures, not this milestone's (they fail identically at fc8024a9): 2 in scripts/e2e-runner-busy.test.ts (M63zk-AC4, "checks fix-up ... did not fit the expected form 3 times"). For every failing test, record its name; if any failure is NOT one of those two, record it as NEW FAILURE (do not fix).

Relevant Requirements: .harness/requirements.md FR228 lines 4596-4625; AC227 line 6439. Criterion M63zzzzzl-AC4: "Git diff of existing test files from Baseline changes no expect line (any change is a stop for the owner; setup-only edits listed in Evidence); prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded."

Acceptance Criteria:
- .harness/evidence/M63zzzzzl-T4-checks.md exists with sections 1-4, each with the command and its result; counts per group; any VIOLATION / NEW FAILURE stated plainly.
- No file other than .harness/evidence/M63zzzzzl-T4-*.md/.log is created or changed.

Files Allowed To Change:
- .harness/evidence/M63zzzzzl-T4-checks.md
- .harness/evidence/M63zzzzzl-T4-*.log

Constraints:
- Unattended run: never ask questions — if blocked, return FAIL with the reason. Never push; never commit. Never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it). No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, never backgrounded, at most ~8 files per bun test run. No full suite.
- Ignore working-tree noise not this milestone's: .harness/evidence/e2e/**, untracked server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsQueueWaitReason.test.ts src/http/jobsStartCheckTimeout.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts && bun test src/http/jobsRestart.test.ts src/http/jobsStop.test.ts src/http/jobsPackages.test.ts src/http/featureRecord.test.ts src/http/featureStop.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts
(group c is run separately; its 2 known failures are expected)

Return: Summary; Files changed; per-step results with counts; VIOLATIONS (or NONE); NEW FAILURES (or NONE); Test result (PASS if no violation and no new failure); Unresolved issues.
