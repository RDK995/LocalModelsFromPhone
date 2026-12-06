TASK M63zzzz-T2 — restore a checkpoint and rewind its stuck job (offline), with a fresh-run fallback

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation in one script module; the oracle is new temp-home tests with a real git repo; coupling to the job record shape is handled by an explicit field list and a refuse-to-fresh-run fallback.

Goal:
Add to server/scripts/e2e-checkpoint.ts (created by T1; keep its `resolveCheckpoint`/`CheckpointResolution`/`RunJson` exports unchanged) the functions that (1) find which run's state is live, (2) move the live state aside with run.json, (3) copy a checkpoint snapshot back into the test home at its original paths, and (4) rewind the stuck job's saved records and worktree to the start of the stuck task — all with the test server stopped, never touching server/src. Anything it cannot do exactly returns a "fresh" result with one plain line instead of guessing.

Relevant Requirements:
FR198 (2)(b)-(d) and (3) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR198]"; read the whole bullet). Milestone criterion M63zzzz-AC2 in .harness/milestones.md (search "M63zzzz-AC2"), and the M63zzzz Outcome paragraph's "Facts found at planning" (search "## M63zzzz —").

Interface (decided; T3 the runner will call these exactly):
- `export function liveRunId(opts: { home: string; evidenceRoot: string; project: string }): { status: "found"; runId: string } | { status: "none"; reason: string }` — the live feature(s) of `project` in `<home>/features/*.json`; the run is the single `<evidenceRoot>/<runId>/feature.json` whose `id` equals a live feature id. Zero or more than one -> none. Never timestamps.
- `export type ResumePoint = { jobId: string; jobIndex: number /* 1-based, order of the feature's jobs */; task: number /* 1-based task number as the job record counts it */; startCommit: string /* full sha */; stage: string }`
- `export type PrepareResult = { status: "ready"; point: ResumePoint; restoredFrom: string /* snapshot folder */; movedAside?: string /* folder the live state went to */; kept: string[] /* plain list of what was kept */ } | { status: "fresh"; line: string /* one plain sentence why a fresh run is done instead */ }`
- `export function prepareResume(opts: { runId: string; home: string; evidenceRoot: string; project: string; realHome?: string; now?: Date }): PrepareResult` — does, in order: refuse (fresh) if the test server's server.pid names a live process; (b) if the project has live state, `moveAside({ home, project, runId: <liveRunId result, or omit runId when none>, now, realHome })` from ./test-server.ts; (c) `resolveCheckpoint({ runId, home, evidenceRoot })`; none -> fresh; then plan the rewind from the snapshot's records (pure, below) BEFORE copying anything; not ok -> fresh; then copy the snapshot back; then apply the rewind (records + `git -C <worktree> reset --hard <startCommit>` then `git -C <worktree> clean -fd`); return ready.
- Pure planner (exported, unit-testable without IO except reading git): `export function planRewind(input: { job: any; jobIndex: number; feature: any; runId: string; resolveCommit: (shortOrFull: string) => string[] /* full shas of commits on the job branch matching */; protectedHashAt: (path: string, commit: string) => string | undefined; now: Date }): { ok: true; job: any; feature: any; point: ResumePoint } | { ok: false; reason: string }`.

Restore rules (FR198 (2)(c)): copy (macOS: `cp -c -R` APFS clone via Bun.spawnSync/child_process, falling back to fs.cpSync recursive; NEVER rename/move) the snapshot's projects.json-entry.json back into <home>/projects.json's `projects` array, projects/<project> -> <projectsRoot>/<project>, features/*.json -> <home>/features/, jobs/*.json -> <home>/jobs/, worktrees/<id> -> <home>/worktrees/<id>, step-library/<project>.json -> <home>/jobs/step-library/. Use `testServerPaths(home)` from ./test-server.ts for the destination paths (the same ones moveAside moved from). Refuse (fresh) when any destination already exists or the project entry is already listed, and when a job record's worktree path (absolute) is not under this home's worktrees folder (git worktree links are absolute, so a different home is refused). The snapshot folder must be byte-for-byte unchanged afterwards.

Rewind rules (FR198 (2)(d), (3)) — read server/src/jobs/jobs.ts (recover() ~817, resume ~1238, startJob/runJob ~2654 and the task loop), server/src/jobs/jobActions.ts (~87 jobActionRefusal), server/src/jobs/featureJobs.ts (pause fields) and the job/feature types to find the real field names; do not change any of them:
- The stuck job: the first job of the feature (feature's job order) that is not finished. If it is job 1 and job 1 is not in stage `working` (or has no task started) -> not ok ("stuck before job 1's tasks"). For job 2+ stuck in a planning or checking stage: set it interrupted with its stage kept (no worktree reset beyond its current commit; startCommit = the worktree's current HEAD).
- For a job in stage working at task M: startCommit = the commit of the previous task's `task_committed` event (short sha resolved via resolveCommit to exactly one commit; else not ok), or the job's worktree base commit (`worktree.base_commit` or the actual field name) for task 1. A split of task M (a `task_splits` entry whose sub-tasks replaced task M) is undone by replacing the sub-tasks in the plan with that entry's `original`; if it cannot be undone exactly -> not ok. Clear that task's attempts/ladder/red-green state and its stuck mark (`stuck` null); a pending task_question / package / library-step request is marked unanswered exactly as recover() does; `protected_tests` kept only where protectedHashAt(path, startCommit) equals the stored hash; job state `interrupted`, `waiting_for` null, stage `working`, current task M; append one event `{ type: "rewound_for_resume", ... }` naming the run id, task and commit (follow the existing event shape: look at how jobs.ts appends events).
- Feature: if paused on that job, back to `running` with its pause fields cleared; if it is neither running nor paused on that job -> not ok.
- FIELD LIST: write, as an exported const in e2e-checkpoint.ts, the list of job-record fields that startJob/runJob read on resume (found by reading the code), each marked how the rewind sets or keeps it. planRewind returns not ok ("the job has a field the rewind does not know: <name>") when the job record holds a top-level field outside the known list (known = the fields you listed plus fields you confirm are irrelevant to resume, listed too). Put a short comment above the list naming the jobs.ts functions it was read from.
- Earlier jobs, committed tasks, feature questions/answers, approved scenarios, frozen checks and the plan are kept.

Acceptance Criteria (M63zzzz-AC2, plus fresh-run fallbacks of FR198 (3)):
- New test file server/scripts/e2e-checkpoint.test.ts using a temp home (mkdtempSync under os.tmpdir()), a REAL git repo with a REAL `git worktree add` job worktree with two commits (task 1 committed, task 2 in progress with uncommitted junk and an untracked file), and job/feature records shaped like the real ones (build them from the real types; you may copy the shape of a real saved job such as /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-10T10-31-13-818Z-9hursh/jobs/ — read only, never modify evidence) proving: after prepareResume -> ready: earlier task's commit still on the branch; worktree HEAD == task 2's starting commit, clean (junk reset, untracked file gone); stuck mark, pending question and a stale protected test cleared (a matching one kept); a split of task 2 undone; job interrupted at task 2, waiting_for null, stage working; feature running with pause fields cleared; exactly one rewound_for_resume event; the snapshot folder unchanged (compare a recursive listing + file hashes before/after); the live state that was there first went to a new moved-aside folder with run.json naming the live run.
- Fallback tests (each -> status "fresh" with one line, and nothing copied into the home): no checkpoint; job 1 not in stage working; a starting short sha that resolves to 0 or 2 commits; a split that cannot be undone; feature not running/paused on that job; an unknown job field; a destination that already exists; a worktree path from a different home; test server pid alive (use the current process pid as a live pid in server.pid, following how test-server tests do it).
- A job 2 stuck in planning is set interrupted with stage kept.
- Existing tests unchanged and passing; T1's tests still pass.

Relevant Files:
- server/scripts/e2e-checkpoint.ts, server/scripts/test-server.ts (moveAside, testServerPaths, readPid/mayBeAlive), server/scripts/test-server-run-id.test.ts, server/scripts/test-server-move-aside.test.ts (temp-home patterns)
- server/src/jobs/jobs.ts, server/src/jobs/jobActions.ts, server/src/jobs/featureJobs.ts and the job/feature type files (read only)

Files Allowed To Change:
- server/scripts/e2e-checkpoint.ts
- server/scripts/e2e-checkpoint.test.ts (new)
- server/scripts/test-server.ts (only if you must export an existing helper such as readPid/mayBeAlive; no behaviour change)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit any existing test's assertions.
- Do not change anything under server/src/**. Do not touch ~/.phone-models-test, ~/.phone-models or .harness/evidence/** (read-only reads of evidence are fine). Do not start any server; only GET to 127.0.0.1:7789 if ever (not needed). Never restart com.harness.server or use launchctl.
- Never push, never switch branches, never commit, never git stash / reset --hard / checkout -- / restore / clean in the repository itself (running git reset/clean inside a TEMP test repo you created, and in the rewind code against a job worktree, is the feature and is fine). No shell polling loops; run commands once in the foreground.
- Never copy tokens into any file or output.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-checkpoint.test.ts scripts/test-server-run-id.test.ts scripts/test-server-move-aside.test.ts scripts/test-server.test.ts && bun run typecheck

Return:
- Summary (include the field list you wrote and which jobs.ts functions you read it from)
- Files changed
- Tests run
- Test result
- Unresolved issues
