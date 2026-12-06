TASK M63zzzzzm-T1 — FR229 (1)-(4): before a fresh e2e run the driver moves aside other projects whose jobs hold the test server's queue

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: driver run-step change plus restartServer widening and a shared export, with a new driver test using a fake test-server command.

Goal:
Today the driver's fresh-run step (steps.run in server/scripts/e2e-driver.ts ~410-430, the branch with no resumeFrom) only checks leftoverListed(feature) and calls restartServer(feature, true), which moves aside the feature's own project. A leftover job of ANOTHER project that holds the test server's queue (interrupted, stopped, running, or waiting for a package / library_step / task_question answer) makes the runner's FR228 (3) queue check (server/scripts/e2e-runner.ts ~404-410) fail every fresh run at once.

1. (FR229 (1)) In server/scripts/e2e-runner.ts, export the existing `holdsQueue` (~236) — `export const holdsQueue` (or export function), same rule, same doc comment updated to say it is shared with the driver. The runner's own queue check keeps using it unchanged. The driver imports it from "./e2e-runner" (the driver already imports newRunId from there; e2e-runner's main is guarded by import.meta.main). No second copy of the rule anywhere.
2. Add an optional StepsConfig field `testJobsDir?: string` (doc comment citing FR229: the test home's jobs folder, one <id>.json per job; absent: never checked). In paths() (the CLI config, ~711 next to testProjectsFile), default it to `testServerPaths(defaultTestHome()).jobs`, overridable with `--test-jobs-dir <path>` (resolve()d, same pattern as --test-projects-file). Register the flag wherever the driver's CLI flags are declared/validated, if there is such a list.
3. In the fresh-run branch only: when cfg.testJobsDir is set, read every `*.json` file in it (missing folder, unreadable or invalid JSON files are skipped silently). Inspect the real job file shape in server/src/jobs (the persisted job record: find the field holding the project name and the id, state, waiting_for) and use those fields. Collect holder projects: each distinct project, other than `feature` itself, that has at least one job for which holdsQueue(job) is true; keep the first holding job's id and state per project for the log line. Order holder projects deterministically (e.g. by project name).
4. (FR229 (2)) Widen restartServer to take a list of projects to move aside instead of (feature, moveAside: boolean): one stop + status check, then one `move-aside --project <name>` (with the existing `--run-id` only where it was passed today) per project in order, then one start + status check. Keep its return shape and movedLine behaviour for existing callers: the `restart` step (`steps.restart(feature, moveAside, runId)` ~512) must behave exactly as today (moveAside false → no move-aside call; true → move-aside for feature with --run-id when given). Keep the existing movedLine semantics (movedLine from the feature's own move-aside, as today).
5. The fresh-run step calls restartServer when leftoverListed(feature) OR any holder project exists, with the list = [feature if listed, ...holder projects]. When neither, the existing status/start branch runs exactly as today. For each holder project, write one log line `moved aside leftover queue holder: <project> (job <id>, <state>)` through the same log channel the driver uses for its other step lines (cfg.log or stdout as today — find the existing pattern and follow it), after its move-aside succeeds and before the runner is called.
6. (FR229 (3)) The runner's --queue-check and its behaviour stay unchanged. (FR229 (4)) The resumeFrom branch does no holder clean-up.
7. New test file server/scripts/e2e-driver-queue-holders.test.ts, following the style of server/scripts/e2e-driver-leftover.test.ts (fake test-server command recording its arguments, fake runner). Cases (each a named `it`):
   (a) testJobsDir holds an interrupted job of another project → the recorded commands are stop, status, move-aside --project <other>, start, status, then the runner; the log contains `moved aside leftover queue holder: <other> (job <id>, interrupted)`.
   (b) a stopped job of another project → moved aside the same way (log shows `stopped`).
   (c) a job waiting_for_you with waiting_for "package" of another project → moved aside the same way.
   (d) the feature's own project listed in projects.json AND an interrupted job of another project → one stop / start with move-aside for the feature first, then the other.
   (e) a done job and a queued job of another project → no holder: commands as today (status, then runner; no stop/move-aside).
   (f) an interrupted job of the feature's own project only (not listed in projects.json) → not a holder: commands as today.
   (g) an unreadable / invalid JSON job file → skipped: commands as today.
   (h) a resumed run (resumeFrom) with an interrupted job of another project in testJobsDir → no holder clean-up (commands as the existing resume tests show).
   (i) no testJobsDir with an interrupted other-project job present on disk → commands as today.
   (j) paths([]).cfg.testJobsDir defaults to testServerPaths(defaultTestHome()).jobs, and --test-jobs-dir overrides it.
   (k) holdsQueue is exported from e2e-runner.ts (import it and check e.g. interrupted → true, done → false).
   Write the tests first and record the red run in .harness/evidence/M63zzzzzm-T1-red.log.

Relevant Requirements: .harness/requirements.md FR229 at line 4624 onward (read through its (1)-(4)); AC228 at line 6470. Criteria M63zzzzzm-AC1 and M63zzzzzm-AC2 in .harness/milestones.md section `## M63zzzzzm` (line ~4064-4065).

Acceptance Criteria:
- M63zzzzzm-AC1: "The fresh-run clean-up: with testJobsDir set to a folder holding an interrupted job of another project, the run step stops the test server, calls move-aside --project <that project>, starts it again and checks status, logs "moved aside leftover queue holder: <project> (job <id>, interrupted)" and then calls the runner; a stopped job and a job waiting for a package answer are moved aside the same way; with the feature's own project also listed, both are moved aside in one stop / start."
- M63zzzzzm-AC2: "What is left alone: a done or queued job of another project, a job of the feature's own project (handled only by the existing leftover rule), an unreadable job file, a resumed run (resumeFrom) and a run with no testJobsDir each give the run step's commands as today; holdsQueue is exported from e2e-runner.ts and used by both runner and driver, with no second copy."
- Every case above has a named passing test; every command in Tests passes; typecheck exit 0.
- No existing test file is edited (git diff of existing test files empty). Prompts and schemas unchanged.

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-runner.ts (only the holdsQueue export and its doc comment)
- server/scripts/e2e-driver-queue-holders.test.ts (new)
- .harness/evidence/M63zzzzzm-T1-*.log

Constraints:
- Unattended run: never ask questions — if blocked, return FAIL with the reason. Never push; never commit; never switch branches. Never git stash, reset --hard, checkout -- <path>, restore, clean. Leave others' uncommitted files (e.g. .harness/evidence/e2e/driver/*) alone. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it). Do not start the real e2e driver or test server. No shell polling loops or sleep-and-check; never background test runs. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, at most ~8 files per bun test run. No full suite.
- Do not change any existing test's assertions; if the change cannot pass without that, stop and return FAIL naming the test and line.
- Built red, green, refactor.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts && bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-helped.test.ts scripts/e2e-driver-resume-loop.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts

Return: Summary; Files changed; Tests run (counts per command); Test result (PASS/FAIL); Red evidence path; Unresolved issues.
