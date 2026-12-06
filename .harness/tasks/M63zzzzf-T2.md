TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run fixed commands and record their output; no code change".

Goal:
Produce the evidence for M63zzzzf-AC4: existing test files unchanged since Baseline, and the focused tests plus server typecheck pass, with counts and exit statuses recorded in one evidence file.

Relevant Requirements:
- M63zzzzf-AC4 (.harness/milestones.md, section "## M63zzzzf"); AC201 (e), FR202 (4) in .harness/requirements.md.
- Baseline: 3418ab13a2929136ec601436e0c126b56c725b04.

Acceptance Criteria:
- .harness/evidence/M63zzzzf-T2-ac4.log exists and holds, for each command below, the exact command, its exit status (captured with `; echo "exit $?"` — never through a pipe that hides it) and the pass/fail/expect counts lines of its output.
- Command 1 shows the list of existing (not newly added) test files changed since Baseline, and a count of removed or changed `expect(` lines in them; both must be empty / 0.
- Commands 2-5 exit 0.

Relevant Files:
- server/scripts/*.test.ts, server/src/jobs/planReplay.test.ts, server/src/jobs/redReplay.test.ts (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzzf-T2-ac4.log (new)

Constraints:
- Do not change any source or test file. No git command that changes the repository (no add, commit, stash, checkout, reset, restore, clean).
- Run each command once, in the foreground, with no sleep/poll loops. Never start/stop servers, never use launchctl, never contact 127.0.0.1:7789.

Tests:
1. cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --diff-filter=MD --name-only 3418ab13a2929136ec601436e0c126b56c725b04 HEAD -- '*.test.ts' ; echo "exit $?" ; git diff --diff-filter=MD 3418ab13a2929136ec601436e0c126b56c725b04 HEAD -- '*.test.ts' | grep -c '^-.*expect(' ; echo "removed-expect-count-above"
2. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-checkpoint-other-project.test.ts scripts/e2e-checkpoint.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-resume.test.ts scripts/e2e-driver-resume-loop.test.ts scripts/test-server-move-aside.test.ts scripts/test-server-run-id.test.ts ; echo "exit $?"
3. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck ; echo "exit $?"
4. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts ; echo "exit $?"
5. cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/redReplay.test.ts ; echo "exit $?"

Return:
- Summary
- Files changed
- Tests run
- Test result (per command: exit status and counts)
- Unresolved issues
