TASK M63zzzw-C1 — review cycle 1 corrections: a failed edit-time lockfile sync is reused by the commit-time sync at most once; tighten tests (b) and (d) (FR193 (1), (5); M63zzzw-AC1, AC4)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "small change in workTask's finish path plus a multi-turn job test on the injected install runner; the OPTIONAL test-tightening finding is folded in because it edits the same new test file and needs a look at what the job record exposes for the error flag".

Review report: .harness/reviews/M63zzzw-cycle1.md (read Finding 1 IMPORTANT and Finding 2 OPTIONAL there; this packet answers both).

Context:
T1 of this milestone added an edit-time lockfile sync (server/src/jobs/jobs.ts workTask edit branch ~3389-3404). When it fails it sets `failedEditSync` (declared ~3331). On every finish whose checks pass, workTask calls `this.guardAndCommit(job, index, manifestFiles, redTest?.path, failedEditSync)` (~3537); inside guardAndCommit (~4083-4086) the commit-time sync (FR176 (1)) reuses that stored failure instead of calling syncLockfile when the manifest text is unchanged. That reuse exists to keep the existing test server/src/http/jobsLockfileSync.test.ts M63zzzf-AC2 (b) at lockfile_sync exits [1, 1] (it must stay passing, unchanged). The defect: `failedEditSync` is never cleared after being handed over, so every LATER finish in the same attempt also reuses the stale failure and syncLockfile never runs again (a transient failure like registry unreachable can never clear). Requirement: the commit-time sync is unchanged apart from that single reuse straight after an identical failure.

Goal:
(1) Make the stored failure single-use: once guardAndCommit has been handed a non-null failedEditSync (whether or not it ended up using it), later finishes in the same workTask attempt get null unless a new failing edit-time sync sets it again. Simplest acceptable shape: at the call site (~3537), capture the value, set `failedEditSync = null`, and pass the captured value. Do not change syncLockfile, lockfileSync.ts, or the guardAndCommit logic apart from what is strictly needed; update the doc comments at ~3330 and ~4026 to say "at most once". (Note: when the task's changed files include a lock file, guardAndCommit already skips the commit-time sync block entirely — that is pre-existing and stays as is.)
(2) New test in server/src/http/jobsDependencyEditSync.test.ts (a file added by this milestone, so its tests may be edited): the worker's edit changes package.json dependencies and the injected install runner fails the edit-time sync; the worker finishes (checks pass, commit-time reuse -> no new lockfile_sync run, finish rejected with the failure); the worker takes another turn (e.g. a non-manifest edit or an edit leaving package.json unchanged) and finishes again; the second finish must record a fresh lockfile_sync check run (a new runner invocation / new lockfile_sync check entries after the first finish), i.e. syncLockfile ran again. Use the same made-up-model-answer and limits.installRunner style as the existing tests in that file. Show it fails before the fix (Red) and passes after.
(3) Finding 2 (OPTIONAL), same file: in tests (b) and (d), replace the conditional `if (unit >= 0)` ordering checks with an unconditional `expect(unit).toBeGreaterThan(-1)` followed by the existing position comparison. In test (b) ("marked as an error"), add an assertion of the error marking through something the job record or API actually exposes for the worker turn (e.g. a recorded turn outcome / error field in history or model_calls). If nothing observable exposes it, do not add production code for it — instead say so in Unresolved issues, and leave the title as is.

Relevant Files:
- server/src/jobs/jobs.ts (workTask ~3325-3545; guardAndCommit ~4020-4100)
- server/src/http/jobsDependencyEditSync.test.ts (new in this milestone; extend)
- server/src/http/jobsLockfileSync.test.ts (existing; must pass unchanged — model for runner/check assertions)

Files Allowed To Change:
- server/src/jobs/jobs.ts (only the failedEditSync handling at the workTask finish call site and the two doc comments; guardAndCommit only if strictly needed)
- server/src/http/jobsDependencyEditSync.test.ts

Constraints:
- Hard rules (unattended run): never push; never commit, never switch branches (the orchestrator commits on m63zzzw-dependency-edit-reinstall); never touch main/master; never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (none expected); do not start the fix-loop driver; never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, .harness/as-built/M63zzzt.md, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded (≤8 files per bun test command); never copy tokens into any file, log or message.
- Tests: only the focused tests named under Tests, each in the foreground from server/. Never run the whole server suite.
- Existing tests' assertions must stay unchanged: no expect line changed or removed in any test file that existed at Baseline 4e1a4af3 (jobsLockfileSync.test.ts in particular). jobsDependencyEditSync.test.ts is new in this milestone and may be edited as described. If the fix seems to need an existing (Baseline) assertion changed, stop and return BLOCKED with the reason.
- No prompt text changes.
- Red -> Green -> Refactor.
- Do not edit anything under .harness/.

Tests:
cd server && bun test src/http/jobsDependencyEditSync.test.ts src/http/jobsLockfileSync.test.ts
cd server && bun test src/http/jobsPackages.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsReactPairInstall.test.ts src/http/jobsRedInstall.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (pass/fail counts and exit status per command)
- Unresolved issues
