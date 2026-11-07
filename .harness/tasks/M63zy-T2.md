TASK M63zy-T2 — live check: one real `check` run on the Mac reports harness:implement visible

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run one existing command once and record its output; settled by the exit status and output text.

Goal:
Run the driver's `check` command once for real (one one-turn Claude session through sessionCommand, with the default plugin folder) and record the result as evidence.

Relevant Requirements:
- FR145 (5), AC143 ("A real start-up check on the Mac (the one-turn check session only) reports the skill visible"); FR142 (no secret written).

Acceptance Criteria:
- M63zy-AC4 (live part): one real `check` run on the Mac reports the skill visible, recorded under evidence.

Relevant Files:
- server/scripts/e2e-driver.ts (`check` command: stdout "signed in", stderr "harness:implement visible" on success; otherwise the plain message, exit 1)

Files Allowed To Change:
- .harness/evidence/M63zy/live-check.md (new)

Constraints:
- Run exactly once, in the foreground, timeout 180 s:
  cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts check --plugin-dir /Users/ryankenny/Tools/AgenticCodingHarness ; echo "EXIT_STATUS=$?"
- Do NOT run `start` or `run`, do not start the driver, do not touch 127.0.0.1:7789, do not run any other claude session. No shell while/until loops, no backgrounding.
- Record in .harness/evidence/M63zy/live-check.md: date/time, the exact command, stdout, stderr, EXIT_STATUS, the HEAD commit, and the check session's args line from .harness/evidence/e2e/driver/commands.log (last "check" line, showing --plugin-dir). Copy no token or secret; if any output line looks like a credential, replace it with [redacted] and say so.
- If it exits non-zero or stderr lacks "harness:implement visible", record that faithfully and return FAIL; do not retry or change code.
- Do not stage or commit; do not touch git stash or any other file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run scripts/e2e-driver.ts check --plugin-dir /Users/ryankenny/Tools/AgenticCodingHarness

Return:
- Summary
- Files changed
- Tests run
- Test result (exit status, stdout, stderr)
- Unresolved issues
