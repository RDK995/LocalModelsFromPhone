TASK M63zzzzzzbb-T2b — make route cases (c) and (e) in jobsScreenKitFallback.test.ts prove their trigger was reached

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — adding stated assertions to one new test file written in T2; no production code.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzbb-rules.txt and follow it exactly.

Goal:
In server/src/http/jobsScreenKitFallback.test.ts (new in this milestone, commit dddffbf8), cases (c) (line ~214) and (e) (line ~252) assert only that nothing was done (expectNothingDone). A verifier noted they would also pass if their trigger path never ran. Add assertions so each case shows its trigger was reached, keeping every existing assertion in the file unchanged:
- (c) html-only task: the guarded code (server/src/jobs/jobs.ts climbLadder, FR240 (1)(b), runs before task 1's first worker turn) was reached — assert that the job reached task 1's first worker turn, using whatever the job record holds for that (for example: a worker turn / worker_command / task check entry with task index 0, or the src/index.html edit applied in the job's worktree/commit, or the worker reply for src/index.html consumed from `replies`). Pick the most direct field from the job record; read jobs.ts to find it.
- (e) red test importing Testing Library: assert the red gate was reached — `ofKind(job, "red_passed").length > 0` or the job's red-test check for src/loud.test.ts present (whichever the job record really has; read jobs.ts around the red gate / testSetupPlan ~:4883 to choose). The test-setup preload decision (setUpDomTestPreload) runs on that path.
Both new assertions must pass with the current code (the guards are in place). Do not change the until-predicates unless the new assertion needs the job to run one step further; if so, explain.

Relevant Requirements:
FR242 (4), milestone criterion M63zzzzzzbb-AC2 ("on a kit project the React tsconfig repair, the DOM lib path and the happy-dom preload make no edit, no commit and no install (route tests)").

Acceptance Criteria:
- (c) and (e) each have at least one new expect proving the trigger was reached; all 6 cases in the file pass.
- No other file changes; no existing expect line in the file is changed or removed.

Relevant Files:
- server/src/http/jobsScreenKitFallback.test.ts
- server/src/jobs/jobs.ts (read only)

Files Allowed To Change:
- server/src/http/jobsScreenKitFallback.test.ts

Constraints:
- Follow the file's existing helpers (ofKind, kinds, waitUntil).
- Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsScreenKitFallback.test.ts

Return:
- Summary (the exact new expect lines)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
