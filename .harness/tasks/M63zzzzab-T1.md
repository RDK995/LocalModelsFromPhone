TASK M63zzzzab-T1 — one resumed run from the latest checkpoint on M63zzzzaa's code (HEAD 6833d50d, branch m63zzzzab-resumed-run), through the test server only, with its evidence recorded

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a live operation on the test server whose outcome is not a fixed test oracle but is checkable from files (run folder, report line, job record events); no code change.

Background (facts already established, do not re-derive):
- M63zzzz-T5 (evidence .harness/evidence/M63zzzz/T5-resume.md) ran `--resume-from 2026-11-10T10-31-13-818Z-9hursh` on older code (ae2e43fa). Its run folder is .harness/evidence/e2e/2026-11-10T16-56-56-580Z-6dqbvh; it moved 9hursh's state into ~/.phone-models-test/moved-aside/2026-11-10T16-54-39-492Z-e2e-front-end-screen/ (run.json run_id 9hursh). The LIVE test-home state is therefore now run 6dqbvh's (the newest chained run): job f88d18c6 stopped waiting_for_you / task_question at current_task 1 (task 2), worktree HEAD 32bdf6e.
- M63zzzzaa (now HEAD) added the path tidier (server/src/jobs/projectPath.ts) so the red tests should no longer be turned down for src/main.tsx. This run checks that on the live system.
- The flag forms are in server/scripts/e2e-runner.ts lines ~616-626; read-only helpers liveRunId (line ~96) and previewResume (line ~502) are in server/scripts/e2e-checkpoint.ts.

Goal:
1. Before running (read-only): GET-only check that 127.0.0.1:7799 answers; determine the live run id in ~/.phone-models-test (liveRunId, called read-only e.g. via a `bun -e` one-liner from server/ importing ./scripts/e2e-checkpoint.ts, with home ~/.phone-models-test, evidenceRoot <repo>/.harness/evidence/e2e, project e2e-front-end-screen); call previewResume read-only for run id 2026-11-10T16-56-56-580Z-6dqbvh and record its verbatim result. previewResume and liveRunId must not copy, move or reset anything — read their code first to confirm; if either writes, do not call it and say so.
2. Choose the run id: 2026-11-10T16-56-56-580Z-6dqbvh if previewResume says it is resumable; otherwise previewResume for 2026-11-10T10-31-13-818Z-9hursh, and use it if resumable. If neither is resumable, do NOT run anything: record both verbatim preview results and return FAIL.
3. From /Users/ryankenny/Projects/CodingHarnessv2/server run ONCE, in the foreground, Bash tool timeout 600000 ms (never background it):
     bun scripts/e2e-runner.ts --resume-from <chosen run id> --features /Users/ryankenny/Projects/CodingHarnessv2/.harness/e2e/test-features.json --name e2e-front-end-screen
   No --port, --home, --real-url or --real-token-file (defaults: port 7799, ~/.phone-models-test). If the runner's defaults would point at port 7789 or ~/.phone-models, STOP and return FAIL without running.
   If it prints a `fresh run: ...` line, that is a FAIL of this task (the run fell back instead of resuming): let the command finish, record the line verbatim and what was not resumable.
   Any stop of the resumed job (a task question, a stuck task, final checks failing, a timeout, or a pass) is acceptable and is recorded — the proof is the resume and the facts below, not the job passing.
4. After the run, from the job record of f88d18c6 in ~/.phone-models-test (jobs/ folder) and the new run folder, determine — using ONLY events after the newest `rewound_for_resume` event — whether task 2 had any red test turned down for src/main.tsx: search those events' details for `src/main.tsx` together with the out-of-task reason text (grep server/src/jobs for the reason wording, e.g. "is not one of this task's files" or the outOfTaskDecision reason strings, to know what to look for) and quote every matching event verbatim, or state "no such event" with the grep command used. Also quote any red-stage accept/turn-down events for task 2 after the rewind (kinds containing "red").

Write /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzab/T1-resume.md (new file; plain facts, verbatim excerpts, no tokens) with sections:
- Before: 7799 status, live run id, previewResume results (verbatim), the chosen run id and why, job f88d18c6 state/current_task/stage and worktree HEAD (`git -C <worktree> rev-parse HEAD`), and the code commit (`git -C /Users/ryankenny/Projects/CodingHarnessv2 rev-parse HEAD`).
- Command: exact command, exit status, start time, wall time, full stdout/stderr (or last ~40 lines).
- New run folder: absolute path; the verbatim `- Resumed from: ...` line, `- Code commit:` line, `- Result:` and `- Where it stopped:` / `The server's reason` lines from its report.md; runner.log tail (~15 lines).
- Rewind: the rewound_for_resume and resumed events verbatim.
- src/main.tsx turn-down: YES or NO, with the matching events quoted or the grep commands and "no such event"; the red-stage events for task 2 after the rewind.
- Where it stopped: job state, waiting_for, current_task, stage (job record), the waiting request's text if one is pending (task_question text verbatim, unless it contains a token), and the job worktree's `git log --oneline -5`.
- Snapshot: the new moved-aside snapshot path under ~/.phone-models-test/moved-aside/ and its run.json verbatim.
- After: 7799 still answers (GET only); 127.0.0.1:7789 never contacted.
If the command exceeds 600000 ms, record what is on disk at that moment and return CONTINUE with that as the handoff; do not re-run.

Relevant Requirements:
FR196 (6) last step and AC195 (e) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR196 lines ~3507-3578, AC195 ~5268-5275); FR198 (2)-(4) (~3607-3672). Criterion M63zzzza-AC6 in .harness/milestones.md section "## M63zzzzab".

Acceptance Criteria:
- One resumed run (no `fresh run:` fallback) on HEAD 6833d50d from the latest checkpoint; its report.md `- Resumed from:` line quoted verbatim.
- The run folder path is recorded.
- Whether job f88d18c6 task 2 is still turned down for src/main.tsx (YES/NO) is recorded with the events or grep that show it.
- Where the run stopped is recorded.
- Only the test server (7799) and the test home were used.

Relevant Files (read only):
- server/scripts/e2e-runner.ts, server/scripts/e2e-checkpoint.ts, server/scripts/test-server.ts
- server/src/jobs/redPaths.ts, server/src/jobs/jobs.ts (out-of-task reason wording)
- .harness/evidence/M63zzzz/T5-resume.md (the format of the previous resume's evidence)

Files Allowed To Change:
- .harness/evidence/M63zzzzab/T1-resume.md (new)
- the runner's own outputs: the new run folder under .harness/evidence/e2e/, and files under ~/.phone-models-test (written by the runner/test server, not by you by hand)

Constraints:
- No code change anywhere. Do not edit any file under server/ or any test.
- Never restart com.harness.server, never use launchctl; no requests to 127.0.0.1:7789 at all. 127.0.0.1:7799 is the test server. Never touch ~/.phone-models.
- Never push, never commit, never switch branches. Never git stash / reset --hard / checkout -- <path> / restore / clean in the repository. Leave others' uncommitted files (.harness/evidence/e2e/**, reports/**, research_notes/**, server/fixtures/**, server/scripts/e2e-runner-package.test.ts, server/src/jobs/orkerTurn.ts) alone.
- No shell polling (no while/until loops, no sleep-and-check). Run the runner once in the foreground with an explicit 600000 ms timeout; never background any command. Do not start the e2e fix-loop driver (scripts/e2e-driver.ts).
- Never copy tokens into any file, log or message.
- Do not hand-edit job/feature records. If the runner refuses to start, record why verbatim and return FAIL.

Tests:
The live command above (no test files). Read-only checks afterwards: `grep -n "Resumed from" <new run folder>/report.md`, `cat <snapshot>/run.json`, and the src/main.tsx grep over the job record events after the rewind.

Return:
- Summary (resumed or not; the Resumed from line; src/main.tsx turn-down YES/NO; where it stopped)
- Files changed (the evidence file; the new run folder path; snapshot path)
- Command, exit status, wall time
- Result: PASS | FAIL | CONTINUE
- Unresolved issues
