TASK M63zs-T6 — Rewrite the loop routine for the driver

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: documentation change describing already-built commands; checked by stated content.

Goal:
`.harness/e2e/routine.md` describes the loop as run by the driver (FR141), not by a session the owner drives, with every judgement step's session given only its own inputs.

Relevant Requirements:
.harness/requirements.md FR137 as amended 2026-11-07 (lines 1572-1609), FR141 (1668-1698). Milestone M63zs-AC4.

Acceptance Criteria:
- A new section near the top, "## Who runs this: the driver", says: the loop is run by `cd server && bun run scripts/e2e-driver.ts start` (background, survives the terminal closing, keeps the Mac awake with caffeinate), `... stop` (ends the current step cleanly, keeps commits and the round log), `... status`; the options for a first job already planned (`--round <n> --start-at build --milestone <id> --feature <name>`); where its files live (`.harness/evidence/e2e/driver/`: driver.log, driver.pid, commands.log, current-step.json, outcome.json); and that no step waits for the owner to type a command.
- Each of (1)-(5) says which part the driver does itself (runner launch and wait, test-server stop/move-aside/start, round-log result fields) and which is a fresh headless Claude session, naming that session's only inputs and its outputs, exactly as in server/scripts/e2e-driver-sessions.ts (read `sessionPrompt` and `expectedOutputs` there): diagnose (run folder + named code paths -> diagnosis.md and diagnosis.json), plan-fix (diagnosis -> amendment, milestone, round-log agreement/note, fix-plan.json), build and review (`/harness:implement` on the one milestone, one phase per session; the driver reads the milestone Status).
- Every "ask the owner" / "tell the owner" becomes: the round log, plus a phone alert (server/scripts/e2e-alert.ts; channel as recorded in `.harness/e2e/driver-alert.md`) only at a stop or the end condition. Stops listed as in Stop, plus "a step fails to finish twice in a row (crash, no result or its time limit)" and "a step would run on main". The step time limits (from SESSION_TIME_LIMITS_MS and the driver's 3 h run limit) are listed.
- Rules that apply throughout gain: sessions never push, never commit on, merge into or switch to main; they run with permission prompts off and deny rules (name the file where they are set).
- Practice run section: `cd server && bun run scripts/e2e-driver-practice.ts`, output `.harness/evidence/e2e/practice/`, the four scenarios.
- The existing Dry run, Round log format, Fixed facts and counters stay (edit only what the driver changes). Monitor/until-loop waiting instructions in (1).5 are replaced by "the driver waits for the runner itself".

Relevant Files:
- .harness/e2e/routine.md
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-core.ts, server/scripts/e2e-alert.ts, .harness/e2e/driver-alert.md, server/scripts/e2e-driver-practice.ts (read their header comments and exports)

Files Allowed To Change:
- .harness/e2e/routine.md

Constraints:
- server/scripts/e2e-driver-practice.ts is being built at the same time and may not exist yet; describe the practice run from this packet's wording (command, output folder, four scenarios: full, no-fix, failed-twice, stop-command).
- Do not write the owner's ntfy topic, server URL from alert.json, or phone address into the routine; name only the config file path ~/.config/harness-e2e/alert.json.
- Follow the file's existing style (plain numbered steps). Do not change any code. Never push; never `git stash`. Do not commit.
- The project's PreToolUse hook rejects Bash commands containing the words `while` or `until`; use the Edit tool for text containing them.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && grep -c 'e2e-driver.ts' .harness/e2e/routine.md && grep -n 'diagnosis.json\|fix-plan.json\|harness:implement\|e2e-alert\|fails to finish twice\|e2e-driver-practice' .harness/e2e/routine.md

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
