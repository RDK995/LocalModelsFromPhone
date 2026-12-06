TASK M63zzzz-T3 — `e2e-runner --resume-from <run id>`: restore + rewind, restart the test server, resume the job, drive the rest; report line; job tries after the rewind only

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary implementation in the runner script plus one small change in the run table; the oracle is a new fake-model test file against a real test server in a temp home.

Goal:
Give server/scripts/e2e-runner.ts a resume mode. `--resume-from <run id>` stops the test server, calls `prepareResume` (already built, in server/scripts/e2e-checkpoint.ts — use it as exported, do not change its behaviour), starts the test server again on the current code, POSTs the existing `/v1/jobs/{id}/resume` route for the rewound job, then drives the rest of the run exactly as a fresh run does (same answers, approvals, sign-offs, stops, never-retry rule), skipping only project and feature creation, the feature questions and plan approval. When prepareResume returns "fresh", print its one plain line and do an ordinary fresh run instead. The report gets `- Resumed from: <run id> at job N task M` on resumed runs only. Job-try counts (the run table's "Job tries" cell) cover only events after the rewind.

Relevant Requirements:
FR198 (2)(a),(e),(f),(g), (3), (4) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "- [FR198]"; read the whole bullet, lines ~3607-3672). Criterion M63zzzz-AC3 in .harness/milestones.md (search "M63zzzz-AC3").

Already built (read, do not change behaviour):
- server/scripts/e2e-checkpoint.ts: `prepareResume({ runId, home, evidenceRoot, project, realHome?, now? }): PrepareResult` — must be called with the test server STOPPED (it refuses with "fresh" when server.pid is a live process); on "ready" it has moved the live state aside (with run.json), copied the checkpoint back, rewound the job (state interrupted, stage kept/working, one `rewound_for_resume` event `{at, kind: "rewound_for_resume", detail}`), and returns `point: ResumePoint { jobId, jobIndex (1-based), task (1-based), startCommit, stage }`, `restoredFrom`, `movedAside?`, `kept: string[]`. On "fresh" it returns `{ status: "fresh", line }`. `liveRunId(...)` is also exported.
- server/scripts/test-server.ts: `start`, `stop`, `testServerPaths(home)` (token file at `.token`), `moveAside`, `defaultTestHome`, `DEFAULT_TEST_PORT`.

Interface to build (T4's driver will call the CLI; keep these names):
- `RunnerOptions` gains an optional `resume?: { runId: string; featureId: string; point: ResumePoint; kept?: string[] }`. When set, `runFeature` does not POST /v1/projects or /v1/features; it sets featureId from `resume.featureId` (projectFolder from GET /v1/projects or the feature record's project, whichever the existing code makes easy, so git-log.txt is still written), enters stage "jobs" directly, POSTs `/v1/jobs/${point.jobId}/resume` once (a refusal fails the run with the existing RunFailed message shape), then runs the existing poll loop unchanged. The existing fresh-run path must behave byte-for-byte as before when `resume` is absent.
- The report (writeRunFolder) gets one line `- Resumed from: <runId> at job <jobIndex> task <task>` placed directly after the `- Code commit:` line, only when `resume` is set. On resumed runs also write the `kept` list to runner.log as one "kept: ..." say() line. Fresh runs: no new line anywhere.
- `export async function resumeRun(opts: { runId: string; home: string; port: number; evidenceRoot: string; realHome?: string; ollamaUrl?: string; runner: Omit<RunnerOptions, "resume" | "baseUrl" | "token"> }): Promise<RunResult & { resumed: boolean; freshLine?: string }>` — stop(test server) (a "refused" stop -> fresh is NOT allowed: fail with a plain reason, change nothing); prepareResume({ runId, home, evidenceRoot, project: runner.feature.name, realHome }); start(test server); read the token from testServerPaths(home).token; on ready: runFeature with resume = { runId, featureId: the feature id from the restored records (the feature whose jobs include point.jobId — read <home>/features/*.json), point, kept }; on fresh: print the line (console.log, one line, prefixed "fresh run: "), make sure the project is not still listed in <home>/projects.json (if it is, moveAside it with the runId from liveRunId when found), start the server and runFeature as a fresh run. baseUrl is http://127.0.0.1:<port>.
- CLI: `--resume-from <run id>` with optional `--home <dir>` (default defaultTestHome()), `--port <n>` (default DEFAULT_TEST_PORT; refuse 7789), `--evidence-root <dir>` (default <repo>/.harness/evidence/e2e), plus the existing --feature / --features --name (the feature definition supplies the project name and answers), --out-dir, --poll-ms, --max-ms, --stall-ms, --real-url/--real-token-file. With --resume-from, --base-url and --token are not required (derived from port and the home's token file). Extend the usage string. Without --resume-from the CLI behaves exactly as today.
- Job tries after the rewind: in server/scripts/e2e-run-table.ts `jobTries`, when a job's `events` contain a `kind: "rewound_for_resume"` event, count only events after the LAST such event (by array position), and only `model_calls` whose time field (read the real shape: look at a saved job under /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/*/jobs/*.json, read only) is at or after that event's `at`. With no such event, counts are exactly as today. Do not change HEADERS or any other cell (T4 adds the column).

Acceptance Criteria (M63zzzz-AC3):
- New test file server/scripts/e2e-runner-resume.test.ts using a temp home (mkdtempSync), the fake model (server/scripts/fake-ollama.ts, same patterns as server/scripts/e2e-runner.test.ts) and a REAL test server started via test-server.ts start() on a free non-7789 port in that temp home, proving:
  (a) resume: given a checkpoint snapshot for a run id with job 1 in stage working at task N (build it however is most honest — e.g. run a fresh fake-model run to a stop or a pass, then shape the saved state into "stuck at task N" in a moved-aside snapshot with run.json and an evidence folder `<evidenceRoot>/<runId>/feature.json`), `resumeRun` stops/starts the test server, the request log shows POST /v1/jobs/<id>/resume and NO POST /v1/projects or /v1/features, the job runs again on the current code and the run reaches the result the fake model scripts (a pass is ideal), report.md contains exactly one `- Resumed from: <runId> at job 1 task N` line after `- Code commit:`;
  (b) fresh fallback: a checkpoint whose job 1 is not in stage working (stuck before job 1's tasks) and a run id with no checkpoint each print one plain line, do a fresh run (POST /v1/projects present), and the report has no "Resumed from" line;
  (c) the run table's job tries for a job file with a rewound_for_resume event count only events after it (a direct test of buildRunTable on a temp evidence folder, in the same new test file or a new scripts/e2e-run-table-resume.test.ts).
- Existing tests unchanged and passing (group 2 below plus scripts/e2e-run-table.test.ts and the checkpoint tests).

Relevant Files:
- server/scripts/e2e-runner.ts, server/scripts/e2e-run-table.ts, server/scripts/e2e-checkpoint.ts, server/scripts/test-server.ts
- server/scripts/e2e-runner.test.ts (fake model + test server pattern), server/scripts/e2e-checkpoint.test.ts (temp home + snapshot pattern), server/scripts/fake-ollama.ts, server/scripts/e2e-stub-model.ts
- server/src/jobs/jobs.ts resume (~1238) and server/src/http/jobRoutes.ts (~457) — read only

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-run-table.ts (jobTries only)
- server/scripts/e2e-runner-resume.test.ts (new)
- server/scripts/e2e-run-table-resume.test.ts (new, optional)
- server/scripts/e2e-checkpoint.ts (only if a small additive export is needed, e.g. a helper to find the feature id of a job; no behaviour change, its tests must still pass)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken or edit any existing test's assertions, and do not edit existing test files at all.
- Do not change anything under server/src/**. Do not touch ~/.phone-models-test, ~/.phone-models or .harness/evidence/** (read-only reads are fine). Tests use temp homes and temp evidence roots only.
- Never use port 7789 or contact 127.0.0.1:7789 except GET; tests must not use 7799 either (use a free port as the existing runner tests do). Never restart com.harness.server, never launchctl.
- Never push, never switch branches, never commit, never git stash / reset --hard / checkout -- / restore / clean in the repository itself (git operations inside temp repos you create are fine). No shell polling loops (no while/until, no sleep-and-check); run commands once in the foreground with a timeout. Never background a test run.
- Never copy tokens into any file, output or log.
- The existing tree has others' uncommitted changes (.harness/evidence/e2e/**, server/scripts/e2e-runner-package.test.ts, server/fixtures/**): leave them alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-resume.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-job-questions.test.ts scripts/e2e-run-table.test.ts scripts/e2e-checkpoint.test.ts && bun run typecheck
(If you add scripts/e2e-run-table-resume.test.ts, add it to the same command.)

Return:
- Summary (how the resume test builds its checkpoint; what the resumed run ended on)
- Files changed
- Tests run (command, pass/fail counts, exit status)
- Test result
- Unresolved issues
