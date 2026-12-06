TASK M63zs-C2 — Cycle 1 correction F3: build/review sessions may use the milestone's own work branch

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: prompt-rule change on the unattended sessions' git limits, with a sessions test as oracle.

Context: read finding F3 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle1.md. server/scripts/e2e-driver-sessions.ts builds each headless session's prompt; commonRules (~lines 120-135) tells every session to work and commit only on the branch checked out now, but implementPrompt (~195-215, build and review) runs the harness implement skill, whose orchestrator creates the milestone branch with `git checkout -b m<n>-<slug>` at a milestone's first implementation phase.

Acceptance Criteria:
- The build and review prompts allow the session to create and switch to the milestone's own work branch as the implement skill directs, never main or master, and to commit only on that branch; they still forbid push, merge into main, committing on main/master, and everything else commonRules forbids.
- The diagnose and plan-fix prompts keep "only the branch checked out now".
- No prompt ever contradicts itself on branches: the build/review prompt does not also contain the unqualified "only on the branch that is checked out now" rule.
- SESSION_DENY_RULES and refuseMain are not loosened.
- New/changed tests in e2e-driver-sessions.test.ts assert: the build prompt (and review prompt) allows the milestone branch and still forbids main and push; the diagnose and plan-fix prompts still say the checked-out branch only.
- All commands under Tests exit 0 with 0 fail.

Files Allowed To Change:
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts

Constraints:
- Red, green, refactor: write or change the failing test first, then the code. Do not weaken, delete or loosen any existing assertion; an existing test may only change where this packet says its expected text changes.
- Never send a real alert (tests use --alert-to-file or an injected sender). Never read ~/.config/harness-e2e/alert.json. Never contact 127.0.0.1:7789. Never write any ntfy topic or phone number into the repo, logs or output.
- Do not run the whole server suite; run only the commands under Tests, in the foreground (never background a test run).
- The project PreToolUse hook rejects Bash commands containing the words `while` or `until`.
- Do not commit. Never push. Never `git stash`. Never `git add -A`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-sessions.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bunx tsc --noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --types bun-types scripts/e2e-alert.ts scripts/e2e-alert.test.ts scripts/e2e-driver-core.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-sessions.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver.ts scripts/e2e-driver.test.ts scripts/e2e-driver-practice.ts scripts/e2e-driver-practice.test.ts scripts/e2e-round-log.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
