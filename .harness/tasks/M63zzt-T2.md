TASK M63zzt-T2 — Start the e2e driver once and record its first run

Tier: Mid (sonnet). Routing: reason_code NOT_LOW_RISK — starts a long-lived live process on the owner's Mac; it must be started exactly once.

Common rules: read .harness/tasks/M63zzt-common.txt first and obey it. No code changes in this task.

Goal:
Start the fix-loop driver once, with no owner OK asked (FR137 standing OK), confirm it is running, wait for its first run to be recorded, and write the evidence to .harness/evidence/M63zzt/driver-start.md (UTC timestamps, commands and verbatim output, trimmed where long).

Relevant Requirements:
AC164 (.harness/requirements.md lines 3853-3859), FR137 (lines 1572-1643). Driver usage: server/scripts/e2e-driver.ts lines 7-30 (`start` detaches, writes .harness/evidence/e2e/driver/driver.pid, prints `driver started: pid <n>`, exits 1 if one is alive; `status` prints `running: pid <n>, current step: ...`). Round log writer: server/scripts/e2e-round-log.ts:64-80 (`## Run <n>` entries). Pre-check already recorded in .harness/evidence/M63zzt/precheck.md (test server restarted via the trial wrapper).

Acceptance Criteria (M63zzt-AC2):
1. Before starting: `cd server && bun run scripts/e2e-driver.ts status` shows `not running`. Record `grep -c '^## Run ' .harness/evidence/e2e/round-log.md` (currently 19; last `## Run 19`). If status shows running, do NOT start: record and return BLOCKED.
2. Start exactly ONCE, from /Users/ryankenny/Projects/CodingHarnessv2/server:
   bun run scripts/e2e-driver.ts start --round 0 --feature e2e-front-end-screen --test-server-cmd "bash /Users/ryankenny/.phone-models-trial/test-server.sh"
   Record exit status and output. If it exits non-zero (e.g. sign-in or harness check failed), do NOT retry: record the output and the tail of .harness/evidence/e2e/driver/driver.log and return FAIL.
3. Right after: `bun run scripts/e2e-driver.ts status` shows `running: pid <n>, current step: ...`; record it plus .harness/evidence/e2e/driver/current-step.json and the last ~10 lines of driver.log.
4. Wait for the first run's round-log entry: one blocking command per Bash call, e.g. `perl -e 'alarm 580; exec @ARGV' sh -c "tail -n0 -F .harness/evidence/e2e/round-log.md | grep -m1 -E '^## Run 2[0-9]'"` (Bash timeout 600000; macOS has no `timeout` command; exit 142 = alarm fired, no entry yet). Before each wait, first check whether it already appeared (`grep -n '^## Run ' ... | tail -2`). A run usually takes 20-40 minutes. Between waits also record `status` once. Use at most 8 wait calls in total. If the entry has still not appeared after them, write what you have to driver-start.md and return CONTINUE with a handoff file .harness/evidence/M63zzt/T2-handoff.md stating driver pid, round-log count, current step, and that the driver must NOT be started again.
5. Once the new `## Run <n>` entry exists: record it verbatim (`sed -n '/^## Run <n>$/,$p'`); it must name Feature e2e-front-end-screen. From its `Run folder:` record `ls` of the folder and of its jobs/ subfolder, and from the job event files there (find the format by looking at them) show either (a) a `checks_frozen` event and confirm there is NO `step_definitions` model call event for that job (grep counts), or (b) the recorded stop reason (Runner's reason line / report.md stop line). Record which of (a)/(b) holds; both may.
6. Final `status` line at the end (the driver is expected to still be running its later runs — leave it running; never stop it).

Relevant Files:
- server/scripts/e2e-driver.ts, server/scripts/e2e-round-log.ts (read only)
- .harness/evidence/e2e/ (read only — the driver writes there; never edit or stage those files)

Files Allowed To Change:
- .harness/evidence/M63zzt/driver-start.md (new)
- .harness/evidence/M63zzt/T2-handoff.md (new, only if CONTINUE)

Tests:
cd server && bun run scripts/e2e-driver.ts status; grep -n '^## Run ' ../.harness/evidence/e2e/round-log.md | tail -1

Return: the worker return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues). In Summary give: start output, driver pid, new run number and run id, which of (a)/(b) holds with the grep counts.
