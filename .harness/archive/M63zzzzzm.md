## M63zzzzzm — Before a fresh e2e run the driver also moves aside other projects whose jobs hold the test server's queue, so a leftover job from an earlier test feature no longer stops every later fresh run at once

Status: DONE

### Outcome

FR229 (AC228). Fix loop round 3's fix (FR137 steps 3 and 4). Run 2026-11-14T15-38-37-064Z-u1rc9c, diagnosis `.harness/evidence/e2e/2026-11-14T15-38-37-064Z-u1rc9c/diagnosis.md` (commit 46b6963f), its proposed fixes 1-4 (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-front-end-screen, fresh run, failed 0.3 s in, before POST /v1/projects: the runner's FR228 (3) queue check (--queue-check, server/scripts/e2e-runner.ts ~404-410) found job b0f9f5a3-1971-4784-9cd9-76ccd2aaf8e2 of project e2e-word-count (made 2026-11-12, last changed 2026-11-14 11:40Z) interrupted and holding the queue; real server idle. The driver's fresh-run step (steps.run in server/scripts/e2e-driver.ts ~419-428, the branch with no resumeFrom) only checks leftoverListed(feature) and calls restartServer(feature, true), which moves aside the feature's own project; nothing looks for other projects' queue holders. Fix (FR229 (1)): export holdsQueue from e2e-runner.ts (one function, the runner's own check reuses it); a new optional StepsConfig field testJobsDir (absent: never checked; paths() CLI default testServerPaths(defaultTestHome()).jobs, override --test-jobs-dir) from which the fresh-run step reads every <id>.json job file (unreadable / invalid skipped) and collects the projects, other than the feature's own, that have a job holding the queue. Fix (FR229 (2)): restartServer is widened to take a list of projects (one stop, status, move-aside per project, one start, status); the fresh-run step calls it when leftoverListed(feature) or any holder project exists, with the feature first when listed; one log line per holder project "moved aside leftover queue holder: <project> (job <id>, <state>)" through cfg.log / stdout as today. Fix (FR229 (3)): the runner's --queue-check stays on as the last guard, unchanged. Fix (FR229 (4)): the resumeFrom branch does no holder clean-up. Unchanged: every prompt and schema, the runner's behaviour, move-aside, the queue rules, the real server. Existing tests' assertions unchanged (checked at planning: driver tests build StepsConfig without testJobsDir, so their fresh-run command lists stay; e2e-driver-leftover.test.ts checks paths([]).cfg.testProjectsFile only, not the whole cfg; the resume step's restartServer(feature, moveAside, runId) call keeps its behaviour through the widened signature). Any existing expect line changing is a stop for the owner. Planned tasks: T1 FR229 (1)-(4) in e2e-driver.ts and the holdsQueue export in e2e-runner.ts, new test scripts/e2e-driver-queue-holders.test.ts (fake test-server command recording its arguments; interrupted, stopped and package-waiting holders of another project moved aside before the runner; done / queued jobs and the feature's own project not holders; resumeFrom untouched; no testJobsDir as today) (Mid); T2 AC checks and focused groups (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR229. Traces to: FR229, AC228, FR168, FR228, FR137, FR150. Depends on: M63zzzzzl.

### Architecture

C16

### As-Built

`.harness/as-built/M63zzzzzm.md` — RECORDED: 27 of 35 files attributed; components C9 (C16 claimed but not observed); 2 edges; 2 claim mismatches (C16 claimed but no committed file under server/src/jobs/; C9 observed but not claimed)

### Acceptance Criteria

- [x] **M63zzzzzm-AC1**: The fresh-run clean-up: with testJobsDir set to a folder holding an interrupted job of another project, the run step stops the test server, calls move-aside --project <that project>, starts it again and checks status, logs "moved aside leftover queue holder: <project> (job <id>, interrupted)" and then calls the runner; a stopped job and a job waiting for a package answer are moved aside the same way; with the feature's own project also listed, both are moved aside in one stop / start (AC228, FR229 (1), (2)).
- [x] **M63zzzzzm-AC2**: What is left alone: a done or queued job of another project, a job of the feature's own project (handled only by the existing leftover rule), an unreadable job file, a resumed run (resumeFrom) and a run with no testJobsDir each give the run step's commands as today; holdsQueue is exported from e2e-runner.ts and used by both runner and driver, with no second copy (AC228, FR229 (1), (3), (4)).
- [x] **M63zzzzzm-AC3**: Git diff of existing test files from Baseline changes no expect line (any change is a stop for the owner; setup-only edits listed in Evidence); prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded (AC228).

### Baseline

422932a2c9926eae9f6640cd25a9a80142db5370 on m63zzzzzm-queue-holders-moved-aside

### Evidence

- T1 (FR229 (1)-(4)) commit 95702374 — routed Mid (sonnet), ORDINARY_IMPLEMENTATION; attempt 3 PASS, verifier PASS. Red: `.harness/evidence/M63zzzzzm-T1-red.log` (new test file failed: holdsQueue not exported). Worker log `.harness/evidence/M63zzzzzm-T1-worker.log`; verifier log `.harness/evidence/M63zzzzzm-T1-verifier.log` (exit 0).
- M63zzzzzm-AC1: server/scripts/e2e-driver-queue-holders.test.ts (a) interrupted holder: calls stop, status, move-aside --project other, start, status, runner; log "moved aside leftover queue holder: other (job j1, interrupted)"; (b) stopped, same sequence and log; (c) waiting_for package, same sequence; (d) feature listed + holder: one stop/start, move-aside f1 then other.
- M63zzzzzm-AC2: same file (e) done/queued not holders, (f) feature's own job not a holder, (g) invalid job file skipped, (i) no testJobsDir: status, start, runner as today; (h) resumeFrom: runner only; (j) paths() default testServerPaths(defaultTestHome()).jobs and --test-jobs-dir override; (k) holdsQueue exported from e2e-runner.ts; the driver imports it (single definition in e2e-runner.ts).
- M63zzzzzm-AC3: `git diff --name-only 422932a2 -- '*.test.ts'` empty (no existing test file changed, no setup-only edits); milestone diff touches only server/scripts/e2e-driver.ts, e2e-runner.ts (export + doc comment), the new test file — no prompt or schema. Verifier run: group 1 112 pass 0 fail (5 files), group 2 77 pass 0 fail (5 files), typecheck no errors, planReplay 5 pass, redReplay 11 pass, exit 0.
- Planned T2 (AC checks) not dispatched: T1's verifier already ran every validation command and the test-file diff check independently; the reviewer re-runs them.

### Validation

- `cd server && bun test scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-resume-run.test.ts scripts/e2e-driver-resume.test.ts`
- `cd server && bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-driver-core.test.ts scripts/e2e-driver-helped.test.ts scripts/e2e-driver-resume-loop.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: PASS — tier Mid, model sonnet, reason MID_ROUTED_TASK_IN_DIFF, diff 422932a2..47097227, full milestone scope; AC1-AC3 PASS; findings 0 BLOCKER / 0 IMPORTANT / 0 OPTIONAL. Reviewer re-ran groups 112/0 and 77/0, planReplay 5/0, redReplay 11/0, typecheck clean; no existing test file changed.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-14 from fix loop round 3 (FR137 steps 3 and 4), run 2026-11-14T15-38-37-064Z-u1rc9c, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). 3 criteria; signals none; one outcome (a fresh run starts on a clear test queue), so not split.
- Existing test assertions: none to change (checked at planning: the new testJobsDir setting is absent in every existing driver test's StepsConfig, so the fresh-run step behaves as today there; paths() tests check single fields). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): diagnosis fixes 1-4 all taken; holders read from the test home's job files rather than GET /v1/jobs (works while the server is stopped and adds no request to existing driver tests); one stop / start for all moved projects. No plan-reply or red-test fixtures from this run: no feature, job or model call was made.
- Pre-existing untracked/modified files left alone and not committed (ownership unclear), as at M63zzzzzl planning.
- Verifier notes (T1, not acted on): holder log lines are written after restartServer returns (after start/status), still before the runner; the fresh-run branch calls queueHolders(feature) twice (reads the jobs folder twice). Test (c) does not assert the log line.
- Archived M63zzzzzk to `.harness/archive/M63zzzzzk.md` this phase (state file past 400 lines).
