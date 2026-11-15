TASK M63zzzzzy-T2  (tier: Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: per-task carry-over of allowed installs' manifest/set-up files on RunContext across no-reset attempts, plus a route test)

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzy-rules.txt (session rules; follow exactly).
Another worker may be editing server/src/http/jobsRedAlreadyDoneServerFiles.test.ts at the same time: do NOT touch that file.

Context: T1 (commit 137e28af) made checkRed's already-done guarded commit take serverFiles. Now FR241 (2).
Today in server/src/jobs/jobs.ts (attempt function, ~3780-3870):
  const afterReset = ctx.restorePackages;
  const restored = afterReset || ctx.restoreOnResume ? await this.restoreAllowedPackages(job, index, worktree) : { specs: [], files: [] };
  ...
  const manifestFiles: string[] = [...new Set([...restored.files, ...testSetup.files])];   (~3867)
During an attempt, an owner-allowed install pushes files: ~4052 `if (installed.ok) manifestFiles.push(...MANIFEST_FILES[answered.registry]);`
and ~4055-4056 `const setUp = await this.setUpAfterInstall(...); manifestFiles.push(...setUp.files);` (also resync ~3967 etc.).
A retry with no reset (step "task_retry" ~3234 / ~3300 — read which retry paths reset and which do not) starts the next attempt with
manifestFiles empty of those, so its red check (~4090 `checkRed(..., [...new Set(manifestFiles)], ...)`) and guarded commits reject bun.lock and package.json
the allowed install changed. (Real run: attempt 3 allowed @testing-library/react; attempt 4, a task_retry with no reset, red turned down for bun.lock, package.json.)

Goal: keep, on the RunContext (interface ~595-630, created ~2938), per task (e.g. `allowedInstallFiles: Map<number /*task index*/ , Set<string>>` or keyed by task object like ctx.redTests),
the files an owner-allowed successful install added to manifestFiles in an attempt of that task (MANIFEST_FILES[registry] plus the files set up after it, setUpAfterInstall /
domPreloadForTest results that follow the install). An attempt of the same task that starts WITHOUT a reset (afterReset false and ctx.restoreOnResume false at entry)
seeds its manifestFiles with them. When a reset path runs (afterReset or restoreOnResume true — restoreAllowedPackages), keep today's behaviour (the restore supplies the
files); clear/replace the carried set for that task so a reset does not double-count (restored files are already added). A resume creates a new ctx, so the carry-over
starts empty there (restoreAllowedPackages covers it). A manifest change with no allowed install in the task is still rejected (jobsPackages.test.ts:308 must keep passing).
Only files from owner-ALLOWED installs carry over (not a declined one, not a failed one).

Red -> Green -> Refactor: write the new route test first, see it fail, then implement.

Acceptance Criteria (new test file server/src/http/jobsRedInstallCarryOver.test.ts; copy a route-test harness from src/http/jobsRedInstall.test.ts and
src/http/jobsPackages.test.ts / jobsResumeRestorePackages.test.ts (read only); TypeScript kit, red/green on, stubbed installer as those tests do):
 (1) attempt N of a task: the worker asks for a package, the owner allows it (answer via the route as existing tests do), install succeeds and changes
     package.json and bun.lock; the attempt then fails in a way that leads to a retry WITHOUT a reset (a task_retry path that does not reset — find it; e.g.
     turn/limit failure that keeps the tree, as the real run did; say which you used and show from events that no reset happened);
     attempt N+1: the worker edits only the test file and finishes red: the red check does NOT turn it down with a reason naming bun.lock or package.json
     (assert no check_failed / red turn-down detail containing "bun.lock" or "package.json"; red passes / stage moves on).
 (2) control in the same file: a manifest change with no allowed install in the task (worker edits package.json itself) is still turned down by the file guard.
- V2, V1, GR, TC pass except the known pre-existing failure jobsRedPartlyDone.test.ts "M63zzzzzq-AC2 (b)" (fails at Baseline 4280aeb7; report its status, do not fix it);
  the new file passes. No existing test file edited; existing expect lines unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (RunContext ~595-630; ctx init ~2938; retry/task_retry ~3200-3320; attempt start ~3780-3870; allowed install ~4040-4060; red ~4085-4095; restoreAllowedPackages ~4739; setUpAfterInstall ~4670)
- server/src/http/jobsRedInstall.test.ts, jobsPackages.test.ts, jobsResumeRestorePackages.test.ts (patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsRedInstallCarryOver.test.ts (new)

Constraints: follow existing patterns; no unrelated behaviour change; no new dependencies; do not weaken tests; no prompt/schema change.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedInstallCarryOver.test.ts
then V2, V1, GR, TC from the rules file, each its own foreground call.

Return: Summary; Files changed; Tests run (command, pass/fail counts); Test result (PASS/FAIL/BLOCKED); Unresolved issues.
