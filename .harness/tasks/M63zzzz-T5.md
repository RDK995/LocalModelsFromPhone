TASK M63zzzz-T5 — one real resume of run 2026-11-10T10-31-13-818Z-9hursh on this milestone's code, through the test server only, with its evidence recorded

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a live operation on the test server whose outcome is not a fixed test oracle but is checkable from files (run folder, report line, snapshot run.json, job record); no code change.

Goal:
Prove FR198 (8) / M63zzzz-AC5. From /Users/ryankenny/Projects/CodingHarnessv2/server run, ONCE, in the foreground, with the Bash tool timeout set to 600000 ms:
  bun scripts/e2e-runner.ts --resume-from 2026-11-10T10-31-13-818Z-9hursh
(read the `--resume-from` handling in server/scripts/e2e-runner.ts first to confirm the flag names and defaults: test home ~/.phone-models-test, port 7799, default evidence root. Do not pass --port 7789 or any home other than the test home. If the runner's defaults would point at port 7789 or ~/.phone-models, STOP and report FAIL without running.)
Before running, record (read-only): whether the test server on 127.0.0.1:7799 is up (GET only), the live run id in the test home (liveRunId logic or the files it reads), and job f88d18c6's state/current_task/stage in the test home's job record, and `git -C <its worktree> rev-parse HEAD`.
Expected: the runner moves the live 9hursh state aside with run.json, restores/rewinds it (it is the live state, so it may resume in place per prepareResume), restarts job f88d18c6 at task 2 from commit 32bdf6e (task 1's commit) on the test server, drives the rest, and is expected to stop the same way as Run 48 did (a task question at task 2 the runner does not answer; the leading-"/" fix is a later milestone). Stopping that way is a PASS for this task — the proof is that the resume happened, not that the job passes. If the runner instead prints `fresh run: <line>` and does a fresh run, that is a FAIL of this task: report the line verbatim and what was not resumable.

After the run, collect and write into /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzz/T5-resume.md (new file; plain facts, verbatim excerpts, no tokens):
- the exact command, its exit status, wall time, and the last ~30 lines of its stdout/stderr;
- the new run folder path under the evidence root and the verbatim `- Resumed from: ...` line from its report.md (and that it names job 1 / task 2 or whatever N/M it names);
- where the resumed job stopped (job state, waiting_for, current_task, from the job record or report);
- evidence the worktree was at 32bdf6e when task 2 restarted (the rewound_for_resume event detail from the job record, and/or git log of the job branch showing task 1's commit 32bdf6e as the parent of any new task-2 work);
- the path and verbatim content of the run.json written into the new moved-aside snapshot for the live state that was moved aside (under <test home>/moved-aside/), if one was written;
- whether the test server on 7799 is still running afterwards (GET only), and confirmation that 127.0.0.1:7789 was never written to (only GETs, if any).
If the command exceeds the 600000 ms timeout, record what is on disk at that moment (run folder, report.md so far, job record) and return CONTINUE with that as the handoff; do not re-run.

Relevant Requirements:
FR198 (8) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (lines ~3646-3659). Criterion M63zzzz-AC5 in .harness/milestones.md section "## M63zzzz".

Acceptance Criteria:
- The runner resumed (no `fresh run:` fallback) and its report.md contains `- Resumed from: 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2` (or the job/task it names, reported verbatim).
- Job f88d18c6 restarted at task 2 from commit 32bdf6e (event or git evidence quoted).
- Where it stopped, the run folder path and the snapshot run.json are recorded in .harness/evidence/M63zzzz/T5-resume.md.
- Only the test server (7799) and test home were used.

Relevant Files:
- server/scripts/e2e-runner.ts (the --resume-from path; read only)
- server/scripts/e2e-checkpoint.ts (prepareResume, liveRunId; read only)
- server/scripts/test-server.ts (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzz/T5-resume.md (new)
- the runner's own outputs: the new run folder under the evidence root, and files under ~/.phone-models-test (written by the runner/test server, not by you by hand)

Constraints:
- No code change anywhere. Do not edit any file under server/ or any test.
- Never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (prefer none). 127.0.0.1:7799 is the test server. Never touch ~/.phone-models.
- Never push, never commit, never switch branches. Never git stash / reset --hard / checkout -- <path> / restore / clean in the repository. Leave others' uncommitted files (.harness/evidence/e2e/**, reports/**, research_notes/**, server/fixtures/**, server/scripts/e2e-runner-package.test.ts) alone.
- No shell polling loops (no while/until, no sleep-and-check). Run the runner once in the foreground. Do not start the e2e fix-loop driver (scripts/e2e-driver.ts).
- Never copy tokens into any file, log or message.
- Do not hand-edit job/feature records to make the resume work. If the runner refuses, record why and return FAIL.

Tests:
The live command above (no test files). Afterwards, read-only checks: `grep -n "Resumed from" <new run folder>/report.md` and `cat <snapshot>/run.json`.

Return:
- Summary (resumed or not; the Resumed from line; where it stopped)
- Files changed (the evidence file; the new run folder path; snapshot path)
- Command, exit status, wall time
- Result: PASS | FAIL | CONTINUE
- Unresolved issues
