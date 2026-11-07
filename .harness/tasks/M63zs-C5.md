TASK M63zs-C5 — Cycle 2 corrections N2 and O-a (routine part): the routine's branch rule matches the session prompts, and the stop list names the driver-error stop

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: wording change in one documentation file, checked against the prompt code and by grep.

Context: read findings N2 and O-a in /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zs-cycle2.md. The rule to change is in /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/routine.md "## Rules that apply throughout" (~lines 257-258: "Sessions never push. ... They commit only on the branch that is checked out now. ..."). The stop list is "## Stop" (~lines 230-250). What the prompts actually say: server/scripts/e2e-driver-sessions.ts commonRules (~lines 120-135; ownBranch=true for build and review via implementPrompt ~line 215, false for diagnose and plan-fix). Read it, do not change it. The driver-error alert text is in server/scripts/e2e-driver.ts run()'s catch block: "The test loop stopped because of an unexpected problem in the driver itself."

Acceptance Criteria:
- The single branch rule is split: diagnose and plan-fix sessions commit only on the branch checked out now; build and review sessions may create and switch to the milestone's own work branch as the implement skill directs (`git checkout -b m<n>-<slug>`) and commit only there; all sessions never push, never merge, never commit on or switch to main or master, never run `git stash`, never discard uncommitted work in the shared tree. The wording must agree with commonRules in e2e-driver-sessions.ts.
- The routine no longer contains an unqualified "commit only on the branch that is checked out now" rule applying to every session.
- Optionally, in (4) the step that starts the build gets one sentence: the loop may carry on on that work branch afterwards; the driver's branch check refuses only main/master or no branch.
- The "## Stop" list gains one bullet: the driver itself hits an unexpected error (alert: "unexpected problem in the driver itself"); the round log gets its end line only if the loop had already started.
- No other section changes. Do not add a "Step:" or any new "Label:" line inside a round-log entry field list (the round-log parser in server/scripts/e2e-round-log.ts reads those).
- All commands under Tests exit 0 with 0 fail.

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- Never read ~/.config/harness-e2e/alert.json. Never write any ntfy topic or phone number. Never contact 127.0.0.1:7789.
- Run only the commands under Tests, in the foreground. The project PreToolUse hook rejects any Bash command containing the shell loop keywords (the words spelled w-h-i-l-e and u-n-t-i-l), even inside quotes; use the Edit tool for the file change.
- Do not commit. Never push. Never `git stash`. Never `git add -A`.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-round-log.test.ts scripts/e2e-round-log-standing-ok.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -n "checked out now" .harness/e2e/routine.md ; grep -n "unexpected problem in the driver itself" .harness/e2e/routine.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
