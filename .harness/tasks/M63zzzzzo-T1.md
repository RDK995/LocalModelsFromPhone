TASK M63zzzzzo-T1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzo-rules.txt (session rules, test groups).

Goal:
FR231 (1). (a) Move the driver's queueHolders scan to ONE exported function next to holdsQueue in server/scripts/e2e-runner.ts; the driver uses it. (b) In resumeRun's fresh-fallback branch, move aside other projects' queue holders before the test server starts. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR231 (1) and AC230 in .harness/requirements.md (grep -n 'FR231' / 'AC230'). Background: .harness/evidence/e2e/2026-11-14T16-27-59-452Z-29pdjm/diagnosis.md.

Exact behaviour:
(a) New exported function in server/scripts/e2e-runner.ts, placed right after `export const holdsQueue` (~line 236):
    export function queueHoldersIn(jobsDir: string, ownProject: string): Array<{ project: string; id: string; state: string }>
    Same rules as the driver's current queueHolders (server/scripts/e2e-driver.ts ~395-416): readdirSync(jobsDir) filtered to *.json and sorted (unreadable dir -> []); each file JSON-parsed, unreadable/invalid skipped; skip when project is not a string, equals ownProject, is already found, or !holdsQueue(j); id = String(j.id ?? filename without .json); state = String(j.state); result sorted by project name. Move the code, do not keep a second copy.
    The driver's local queueHolders(feature) becomes `cfg.testJobsDir ? queueHoldersIn(cfg.testJobsDir, feature) : []` (or call sites call queueHoldersIn directly). Driver behaviour and log lines are unchanged.
(b) In resumeRun (e2e-runner.ts ~695-735), fallback branch only (prepared.status !== "ready"): after the existing own-project move-aside block and BEFORE `await start(server)`, call queueHoldersIn(testServerPaths(opts.home).jobs, opts.runner.feature.name); for each holder call moveAside({ home: opts.home, realHome: opts.realHome, project: h.project }) and console.log(`moved aside leftover queue holder: ${h.project} (job ${h.id}, ${h.state})`). The really-resumed branch (prepared.status === "ready") is unchanged and moves nothing. Note the server is stopped at this point (stop() at the top of resumeRun), which is why job files are read and not GET /v1/jobs.

Acceptance Criteria (M63zzzzzo-AC1):
- resumeRun with a run id whose saved point cannot be restored and a test home holding an interrupted job of another project moves that project aside before the server starts, logs "moved aside leftover queue holder: <project> (job <id>, <state>)", and the fresh run's queue check passes;
- a non-holding job (e.g. state "done") of another project and the feature's own project are not moved by this step;
- a run that really resumes moves nothing aside;
- the holder scan is one exported function used by both runner and driver.

Tests (new file server/scripts/e2e-runner-resume-holders.test.ts):
Model the setup on server/scripts/e2e-runner-resume.test.ts (its AC3 (b) fallback cases: how it builds a test home, an unrestorable run id, a stand-in server, and how it observes moveAside / start). Cover: fallback + another project's interrupted job -> that project moved aside (its job no longer holds the queue / it is listed as moved, whatever moveAside observably does), the log line printed (capture console.log), start happens after the move, and the run's queue check does not fail with "the test server was not cleared"; a "done" job of another project not moved; the feature's own project not moved by this step (own-project move-aside behaviour as today); really-resumed path: another project's interrupted job present but nothing moved and no such line. Plus direct unit tests of queueHoldersIn (sorted, skip unreadable, skip own project, first holding job per project). If driving resumeRun end to end is not feasible without the real test server, say exactly why in your return and test the narrowest exported seam that still exercises resumeRun's fallback branch; do not start the real test server on 7799 and never touch 7789.

Relevant Files:
- server/scripts/e2e-runner.ts (holdsQueue ~236, queue check ~404-410, resumeRun ~695-735, moveAside, testServerPaths)
- server/scripts/e2e-driver.ts (queueHolders ~395-416, its call in steps.run ~446)
- server/scripts/e2e-runner-resume.test.ts, server/scripts/e2e-driver-queue-holders.test.ts, server/scripts/e2e-driver-queue-retry.test.ts (must keep passing; do not change their expect lines)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-runner-resume-holders.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (prompts, schemas, queue rules, moveAside itself, the runner's queue check, round log unchanged). Do not touch steps.run's retry logic (that is task T2). No new dependencies. Do not weaken tests. All session rules apply.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-resume-holders.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-leftover.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new tests failing before the change: the failing test names)
- Unresolved issues
