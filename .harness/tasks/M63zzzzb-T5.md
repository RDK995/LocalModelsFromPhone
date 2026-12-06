TASK M63zzzzb-T5 — one resumed run (FR198 / M63zzzz `e2e-runner --resume-from`) from the latest checkpoint on M63zzzzb's code (HEAD 85ab79af or later on branch m63zzzzb-certain-only-out-of-task), through the test server only, recording any red_out_of_task_warning events and where it stopped

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "live operation on the test server; outcome checkable from files (run folder, report.md, job record events); no code change".

Background (facts already established, do not re-derive):
- The previous resumed run (M63zzzzab T1, evidence .harness/evidence/M63zzzzab/T1-resume.md — read it for format and facts) ran `--resume-from 2026-11-10T10-31-13-818Z-9hursh` and produced run folder .harness/evidence/e2e/2026-11-10T20-36-09-686Z-62e7n2. It recorded a chain gap: the chained run 6dqbvh had no resolvable checkpoint (liveRunId found 2 evidence runs for the live feature), and its move-aside wrote no run.json. The live test-home state (~/.phone-models-test) is now run 62e7n2's: job f88d18c6 stopped waiting_for_you / task_question at task 2.
- This milestone (M63zzzzb) made the red stage turn a test down for an out-of-task path only when certain; unsure cases are let through and recorded as a job event of kind `red_out_of_task_warning` (detail `task N: <test file> reads <paths>, which no task owns; let through`, pushed in server/src/jobs/jobs.ts ~4003), and the runner's report.md lists them under "## Out-of-task warnings" only when at least one exists.
- Flag forms are in server/scripts/e2e-runner.ts (~616-626); read-only helpers liveRunId and previewResume are in server/scripts/e2e-checkpoint.ts.

Goal:
1. Before running (read-only): GET-only check that 127.0.0.1:7799 answers; read the code of liveRunId and previewResume to confirm they copy/move/reset nothing (if either writes, do not call it, say so); call liveRunId read-only (bun -e one-liner from server/ importing ./scripts/e2e-checkpoint.ts; home ~/.phone-models-test, evidenceRoot <repo>/.harness/evidence/e2e, project e2e-front-end-screen) and previewResume for, in order: 2026-11-10T20-36-09-686Z-62e7n2, 2026-11-10T16-56-56-580Z-6dqbvh, 2026-11-10T10-31-13-818Z-9hursh. Record every result verbatim.
2. Choose the first of those three that previewResume says is resumable (that is the latest resolvable checkpoint). If none is, do NOT run anything: record the verbatim results and return FAIL.
3. From /Users/ryankenny/Projects/CodingHarnessv2/server run ONCE, in the foreground, Bash tool timeout 600000 ms (never background it):
     bun scripts/e2e-runner.ts --resume-from <chosen run id> --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen
   No --port, --home, --real-url or --real-token-file (defaults: port 7799, ~/.phone-models-test). If the defaults would point at port 7789 or ~/.phone-models, STOP and return FAIL without running.
   A `fresh run: ...` line means it fell back instead of resuming: let it finish, record the line verbatim, return FAIL.
   Any stop of the resumed job (task question, stuck task, final checks failing, timeout, or pass) is acceptable and recorded.
4. After the run, using ONLY job events after the newest `rewound_for_resume` event in each job record of the run (run folder jobs/ and ~/.phone-models-test/jobs/):
   - quote every `red_out_of_task_warning` event verbatim (or "none", with the grep used);
   - quote every red-stage event (kinds containing "red", plus check_failed events whose detail contains "may not create") verbatim;
   - quote any `out_of_task_checker_fault` event verbatim;
   - from the new run folder's report.md, quote the "## Out-of-task warnings" section verbatim, or state it is absent (it must be present if and only if a warning event exists; say whether that holds).

Write /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzb/T5-resume.md (new; plain facts, verbatim excerpts, no tokens) with sections:
- Before: 7799 status, live run id, previewResume results (verbatim), chosen run id and why, job state/current_task/stage, job worktree HEAD (`git -C <worktree> rev-parse HEAD`), code commit (`git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD`).
- Command: exact command, exit status, start time, wall time, last ~40 lines of output.
- New run folder: absolute path; verbatim `- Resumed from:`, `- Code commit:`, `- Result:` and `- Where it stopped:` / reason lines of report.md; runner.log tail (~15 lines).
- Rewind: rewound_for_resume and resumed events verbatim.
- Out-of-task warnings: events and report section as in step 4, and whether report section presence matches events.
- Red-stage events after the rewind.
- Where it stopped: job state, waiting_for, current_task, stage; pending request text if any (verbatim unless it contains a token); worktree `git log --oneline -5`.
- Snapshot: the new moved-aside snapshot path under ~/.phone-models-test/moved-aside/ and its run.json verbatim (or that none was written).
- After: 7799 still answers (GET only); 127.0.0.1:7789 never contacted.
If the command exceeds 600000 ms, record what is on disk and return CONTINUE with that as the handoff; do not re-run.

Relevant Requirements:
FR197 (4) last sentence and AC196 (e): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3579-3606 and 5276-5283; FR198 (~3607-3672). Criterion M63zzzzb-AC5 (live part) in .harness/milestones.md section "## M63zzzzb —".

Acceptance Criteria:
- One resumed run (no `fresh run:` fallback) on the branch's HEAD from the latest resolvable checkpoint; its report.md `- Resumed from:` line quoted verbatim.
- The run folder path is recorded.
- Every red_out_of_task_warning event after the rewind is quoted (or "none" with the grep), and report.md's "## Out-of-task warnings" presence is checked against them.
- Where the run stopped is recorded.
- Only the test server (7799) and the test home were used.

Relevant Files (read only):
- server/scripts/e2e-runner.ts, server/scripts/e2e-checkpoint.ts, server/scripts/test-server.ts
- server/src/jobs/jobs.ts (event kinds), .harness/evidence/M63zzzzab/T1-resume.md (format)

Files Allowed To Change:
- .harness/evidence/M63zzzzb/T5-resume.md (new)
- the runner's own outputs: the new run folder under .harness/evidence/e2e/, and files under ~/.phone-models-test (written by the runner/test server, not by hand)

Constraints:
- No code change anywhere. Do not edit any file under server/ or any test.
- Never restart com.harness.server, never use launchctl; no requests to 127.0.0.1:7789 at all. Never touch ~/.phone-models.
- Never push, never commit, never switch branches. Never git stash / reset --hard / checkout -- <path> / restore / clean. Leave others' uncommitted files alone.
- No shell polling (no while/until loops, no sleep-and-check). Run the runner once in the foreground with an explicit 600000 ms timeout; never background any command. Do not start the e2e fix-loop driver (scripts/e2e-driver.ts).
- Never copy tokens into any file, log or message. Do not hand-edit job/feature records. If the runner refuses to start, record why verbatim and return FAIL.

Tests:
The live command above (no test files). Read-only checks afterwards: `grep -n "Resumed from\|Out-of-task warnings" <new run folder>/report.md`, and `grep -c red_out_of_task_warning` over the run folder's jobs/*.json and ~/.phone-models-test/jobs/ records.

Return:
- Summary (resumed or not; Resumed from line; warning events count; where it stopped)
- Files changed (evidence file; new run folder path; snapshot path)
- Command, exit status, wall time
- Result: PASS | FAIL | CONTINUE
- Unresolved issues
