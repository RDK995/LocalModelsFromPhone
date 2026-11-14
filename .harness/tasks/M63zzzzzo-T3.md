TASK M63zzzzzo-T3   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK)

Read first: .harness/tasks/_M63zzzzzo-rules.txt (session rules, test groups).

Goal:
Collect AC3 evidence for M63zzzzzo. No source change at all: this task only runs commands and writes one log file.

Relevant Requirements:
AC230 in .harness/requirements.md; M63zzzzzo-AC3 below.

Acceptance Criteria (M63zzzzzo-AC3):
Git diff of existing test files from Baseline 84178c16 changes no expect line (setup-only edits listed); prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded.

Steps (from /Users/ryankenny/Projects/CodingHarnessv2 unless stated; each a separate foreground call with a timeout):
1. `git diff --name-status 84178c16 HEAD -- server` — list every file. Mark which are new (A) and which are existing (M).
2. For every existing (M) test file (*.test.ts) in that list: `git diff 84178c16 HEAD -- <file> | grep -E '^[-+].*expect'` and record the output (expected: none, since no existing test file should be modified).
3. `git diff --name-only 84178c16 HEAD | grep -iE 'prompt|schema'` — record the output (expected: none).
4. From server/: group V1 `bun test scripts/e2e-runner-resume-holders.test.ts scripts/e2e-driver-resume-fallback-retry.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts`
5. From server/: group V2 `bun test scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-code-changed.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-checkpoint.test.ts scripts/e2e-checkpoint-other-project.test.ts`
6. From server/: group R `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts` (record also the replay summary lines it prints, e.g. "accepted N of M").
7. From server/: `bun run typecheck`.

Record for each command: the command verbatim, exit status, and the bun summary lines (pass / fail / expect counts / "Ran N tests across M files"); for any failure, the failing test names and first error lines.

Files Allowed To Change:
- .harness/evidence/M63zzzzzo-T3-validation.log (new; write all the above here)

Constraints:
- Do not edit any source or test file. Do not fix anything you find failing: report it. All session rules apply (foreground only, never background, macOS has no `timeout` binary, use the tool's timeout).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-resume-holders.test.ts scripts/e2e-driver-resume-fallback-retry.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-resume-loop.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-code-changed.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-checkpoint.test.ts scripts/e2e-checkpoint-other-project.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (per-step results)
- Files changed
- Tests run (commands, verbatim bun summary lines, exit statuses)
- Test result (PASS only if every command exited 0 and steps 2-3 found nothing)
- Unresolved issues
