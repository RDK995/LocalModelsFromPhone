TASK M63zs-T3b — Build/review session prompt states its inputs and output

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one added sentence in a prompt string plus a test asserting it; correction found by the T3 verifier.

Goal:
In server/scripts/e2e-driver-sessions.ts (uncommitted T3 work, already on disk — keep everything else as it is), the build/review prompt (`implementPrompt` or equivalent) states its only input (the one milestone named, as recorded in `.harness/milestones.md` and `.harness/state.json`) and its output: "Expected output: none beyond the milestone's Status in .harness/state.json, which the driver reads after this session." (wording may differ slightly but must name `.harness/state.json` and the milestone Status).

Relevant Requirements:
.harness/tasks/M63zs-T3.md acceptance criteria "Every prompt is self-contained ... the outputs it must write" and "build / review: ... Expected output: none beyond the milestone Status in `.harness/state.json` (driver reads it)".

Acceptance Criteria:
- Build and review prompts both contain the input and output sentence above; the prompt still starts with `/harness:implement <milestone>`.
- New tests in server/scripts/e2e-driver-sessions.test.ts (red first; additions only): for "build" and "review", the prompt contains `.harness/state.json` and the word "Status" in the expected-output sentence; also `refuseMain("")` and `refuseMain("HEAD")` are refused.
- All existing tests in the file still pass unchanged.

Relevant Files:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts (additions only)

Constraints:
- Do not change any other prompt, flag or deny rule. No new dependencies. Do not weaken tests. Red, green, refactor.
- Do not start any Claude session. Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-sessions.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
