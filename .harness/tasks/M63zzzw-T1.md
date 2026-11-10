TASK M63zzzw-T1 — re-install the packages right after a worker edit changes the manifest's dependency sections (FR193 (1), (4)(1); AC192 (a))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "ordinary implementation: one new step in the two worker edit branches of jobs.ts reusing the existing syncLockfile path, with job tests on the injected install runner as oracle; must not change the commit-time sync".

Context:
In run 7j7v7s a worker hand-edited package.json versions, but node_modules and bun.lock are only brought in line with package.json at commit time (FR176 (1): guardAndCommit in server/src/jobs/jobs.ts ~4038-4053 calls the private `syncLockfile` ~4077), and a commit needs the checks to pass first, so the fix never took effect and every unit check kept failing.
Existing pieces (server/src/jobs/lockfileSync.ts): manifestFile(language) ("package.json" / "pyproject.toml"), dependencySectionsChanged(language, before, after), lockfileToCommit. In jobs.ts: `syncLockfile(job, taskIndex, worktree, language)` returns null on success or a failure text, recording every command it runs as a "lockfile_sync" check via `this.limits.installRunner ?? runInstall`. After an owner-allowed install (workTask ~3449-3454) a success does `manifestFiles.push(...MANIFEST_FILES[registry])` so guardAndCommit lets the task commit the manifest and lockfile (and, because manifestFiles is non-empty, skips the commit-time sync).

Goal:
(1) In both worker turn loops of server/src/jobs/jobs.ts — workTask (edit branch ~3388) and refactorTask (edit branch ~3644) — when the action is an `edit` whose path (normalised, e.g. without "./") is the project's manifest (manifestFile(language) for the project's language, typescript or python), read the manifest's text from the worktree before applying the edit (null when absent) and after a successful apply; if dependencySectionsChanged(language, before, after) is true, call the existing this.syncLockfile(job, index, worktree, language) at once (before runFileChecks for that edit).
  - Failure (non-null text): append the failure text to that turn's feedback and mark the turn an error (in workTask set isError = true; in refactorTask use whatever that loop uses to mark an error turn, if it has one; if it has none, append the text only and say so in your return).
  - Success: append one line to the turn's feedback saying the packages were re-installed to match the edited package list (e.g. "The server ran the package install so node_modules and <lockfile> match the edited <manifest>."), and in workTask push MANIFEST_FILES for the language's registry ("npm" for typescript, "pypi" for python) onto manifestFiles so the task may commit the lockfile with it, exactly as after an allowed install. (In refactorTask there is no manifestFiles; if the refactor's own commit path would then reject or drop the lockfile, report how it behaves and leave its commit path unchanged.)
  - Edits that do not change the dependency sections, edits to other files, failed applies, and all other actions run nothing new.
(2) The commit-time sync in guardAndCommit stays byte-for-byte unchanged.
(3) Do not change installPackage, installCommand, the file guard, prompts or the Python path beyond (1).

Tests (new file server/src/http/jobsDependencyEditSync.test.ts, modelled on server/src/http/jobsLockfileSync.test.ts, which drives jobs with made-up model answers and an injected limits.installRunner): 
  (a) a worker edit changing package.json's dependencies (e.g. react-dom "^19.0.0" -> "19.0.0") records lockfile_sync check(s) (the frozen check, then bun install when the fake runner fails the frozen check) whose position in job.checks is before the next "unit" check of that task;
  (b) when the injected runner fails the sync, the worker's next request contains the failure text as the result of that turn (marked as an error in whatever way the turn loop reports errors to the model / in job records);
  (c) an edit changing only package.json's "scripts" runs no lockfile_sync check before the next unit check (the injected runner sees no lockfile command at that point);
  (d) one Python case: an edit adding a dependency to pyproject.toml runs `uv lock --check` (and on failure `uv lock`, `uv sync`) before the next unit check — only if the existing Python test setup in jobsLockfileSync.test.ts makes this cheap; otherwise skip (d) and say so.
  Each new test must fail before the change (Red) and pass after.

Relevant Files:
- server/src/jobs/jobs.ts (workTask ~3258-3560, refactorTask ~3574-3737, syncLockfile ~4077, guardAndCommit ~3997)
- server/src/jobs/lockfileSync.ts
- server/src/jobs/packageInstall.ts (MANIFEST_FILES)
- server/src/http/jobsLockfileSync.test.ts (model for the test setup; must keep passing unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts (only the two edit branches, plus a small private helper if you need one)
- server/src/http/jobsDependencyEditSync.test.ts (new)

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected; a test server on another port is fine); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (keep each bun test command to about 8 files; the shell backgrounds calls over ~180s); never copy tokens into any file, log or message.
- Other tasks of this milestone may be running at the same time in this working tree on other files. Touch only your own Files Allowed To Change.
- Tests: only the focused tests named under Tests, each bun test command in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests (new files) is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes (no change to any model prompt string).
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.
- Do not edit anything under .harness/ except where Files Allowed To Change says so.
- Downloads of a needed package from the normal npm registry are allowed.
- Existing tests that edit package.json through made-up answers (e.g. jobsLockfileSync.test.ts (a), (b)) must keep their assertions; if one now fails because the sync happens at edit time, report BLOCKED with the exact test and expect line rather than editing it.

Tests:
cd server && bun test src/http/jobsDependencyEditSync.test.ts src/http/jobsLockfileSync.test.ts src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues

Previous Attempt:
- Attempt 3 (Mid, sonnet): BLOCKED, not a coding failure. It added private helpers manifestTextBefore / syncAfterManifestEdit in server/src/jobs/jobs.ts and wired them into both edit branches, plus server/src/http/jobsDependencyEditSync.test.ts (5 pass; (a), (b), (d) were red before the change). Those changes are still uncommitted in the working tree; review them, keep what is right, fix what is not. Typecheck exit 0.
- Why it stopped: existing server/src/http/jobsLockfileSync.test.ts "M63zzzf-AC2 (b)" line 233 expects `job.checks.filter(c => c.check === "lockfile_sync").map(c => c.exit_status)` toEqual [1, 1] but got [1, 1, 1, 1]: the edit-time sync fails (frozen check, bun install), then — because a failed sync pushes no manifestFiles — the commit-time sync in guardAndCommit runs the same two failing commands again on the identical package.json.
- Escalated: tier (Mid -> Top), attempt 4.

Amendment for attempt 4 (orchestrator decision; the assertion stays unchanged):
- Within one workTask call (one attempt of the task), remember the most recent failed edit-time sync as { manifest text it ran against, failure text } (clear it on a later successful sync or when a later edit changes the manifest's dependency sections again and syncs). Pass it to guardAndCommit as a new optional trailing parameter. In guardAndCommit's FR176 (1) block, ONLY when that block would call this.syncLockfile and the worktree's manifest text is exactly the remembered text, use the remembered failure text instead of calling syncLockfile again; everything else in that block (the condition, the check_failed event, the returned { ok: false, output }, the success path and toCommit) stays as it is. With no remembered failure (every existing caller and every other case), guardAndCommit behaves exactly as at Baseline.
- Result wanted: jobsLockfileSync.test.ts (a)-(d) and every other existing test pass with assertions unchanged; the new tests (a)-(d) in jobsDependencyEditSync.test.ts pass; add one new test there showing a failed edit-time sync followed by finishing records exactly the two failing lockfile_sync checks (no repeat at commit) and nothing is committed.
- The success line in the turn result: keep it, but if only the frozen check ran (already in step) say the package list and lockfile are already in step instead of saying it re-installed (small wording fix; your choice of exact text, not a prompt).
- refactorTask: keep the append-only behaviour; do not change its commit path. Mention in your return that a refactor that changes dependencies would be thrown away by its guard (pre-existing; recorded as a follow-up by the orchestrator).
- Files Allowed To Change unchanged (server/src/jobs/jobs.ts: the two edit branches, the new private helpers, and guardAndCommit's new optional parameter plus the remembered-failure branch only; the new test file).
