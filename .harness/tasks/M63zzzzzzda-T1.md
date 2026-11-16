TASK M63zzzzzzda-T1

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "small isolated pure function (path normalisation) with stated input/output and a unit-test oracle; one source file plus its test file".

Session rules (follow exactly):
- Working directory /Users/ryankenny/Projects/CodingHarnessv2, branch m63zzzzzze-replay-known-good (already checked out). Baseline 09e8916edbd87be8b679ae8369f6d98095e04fe6. Do NOT switch or create branches.
- Unattended run: nobody can be asked anything. If something needs the owner, return BLOCKED and say why.
- Never commit, push, stash, reset, rebase, restore, clean, `git checkout -- <path>` in this repository. The orchestrator commits.
- Leave every pre-existing modified/untracked file alone. In particular the uncommitted M63zzzzzze work (server/scripts/e2e-replay.ts, server/scripts/e2e-replay.test.ts, server/scripts/e2e-scripted-model.ts, server/scripts/e2e-scripted-model.test.ts, .harness/e2e/known-good/) and the untracked server/src/jobs/orkerTurn.ts: do not edit, stage, revert or delete them. Do not edit anything under .harness/ except the red log file named below. (The replay run in Tests writes its own run folder under .harness/evidence/e2e/; that is expected.)
- Never restart the owner's real server (no launchctl); 127.0.0.1:7789 is read-only. Never start the e2e fix-loop driver.
- No shell polling loops, no sleep-and-check. Never background a test run. Focused tests only — `bun test` with no file list is forbidden. Run from server/, each group below its own foreground call.
- Existing `expect` lines (present at the Baseline) must stay byte-for-byte unchanged. You may ADD new test cases to server/src/jobs/offLimits.test.ts. If an existing expect would need to change, STOP and return BLOCKED naming file:line and old/new expect.
- Deterministic code only; no prompt or model-facing text changes.

Goal:
The off-limits path normalisation in server/src/jobs/offLimits.ts recognises a path under the symlink-resolved real path of the project root (e.g. /private/tmp/x/... when projectRoot is /tmp/x, or /private/var/folders/... for /var/folders/...) exactly as it recognises a path under the literal root, so a task's own file printed by bun under the resolved path is project-relative and not off limits, while off-limits files stay off limits under either name.

Relevant Requirements:
- .harness/requirements.md line 5097 onward (FR243), lines 7049-7054 (AC242).
- .harness/milestones.md section "## M63zzzzzzda" (Outcome and Acceptance Criteria).

Background (verified by the orchestrator):
- normalisePath (server/src/jobs/offLimits.ts:24-32) strips only the literal `${projectRoot}/` prefix. isOffLimits (:37), failurePointers (:66, uses normalisePath on every file it extracts) and blockDecision (:153, normalises ctx.lockedRedTest) all go through it, and jobs.ts passes the job worktree as projectRoot (jobs.ts ~5380-5390, `blockDecision({... projectRoot ...})`). So fixing normalisePath fixes every caller; no jobs.ts change should be needed.
- Real failure: replay run .harness/evidence/e2e/replay-2026-11-16T18-24-54-321Z-iyl7wq refused the task's own red test src/wordCount.test.ts because bun printed /private/var/folders/.../src/wordCount.test.ts while projectRoot was /var/folders/....

Required fix shape:
- In normalisePath, when projectRoot is given, strip the prefix if the path is under EITHER the literal root OR `fs.realpathSync(root)` (normalised to forward slashes, trailing slashes removed). realpathSync must be guarded (try/catch): a root that does not exist falls back to the literal root only, and the function must still never throw (file header says "Pure; never throws"). Caching the resolved root per root string in a small Map is fine but optional.
- Also consider the reverse: a path given under the literal root when only the resolved form was passed as projectRoot is out of scope; do not add it unless trivial.
- Job-file / locked-check / server-file entries are normalised through the same function already (`norm` in isOffLimits), so absolute entries under either name become relative too.
- No other behaviour change. Keep the change small.

Acceptance Criteria (this task covers all four milestone criteria):
- AC1: New cases in server/src/jobs/offLimits.test.ts using a real temp directory created with fs.mkdtempSync plus a symlink to it (fs.symlinkSync) so the literal root and the resolved root differ; and, when process.platform === "darwin" and /tmp is a symlink, the /tmp vs /private/tmp case. Show: a task's own file (in jobFiles) reported under the resolved path is NOT off limits; an off-limits file (tsconfig.json not in jobFiles, and a lockedRedTest / lockedChecks entry) IS off limits under both the literal and the resolved path. Clean up temp dirs.
- AC2: A new blockDecision case: output of a bun test failure (match the bun header format already used in the existing blockDecision tests in offLimits.test.ts, e.g. `<abs path>/src/wordCount.test.ts:` followed by an `error:` line of a non-assertion kind, or an import/crash failure) printed under the RESOLVED worktree path, projectRoot the literal (symlinked) path, the file being the task's own test (in jobFiles, and/or ctx.lockedRedTest with the kind being an assertion during an attempt) -> `blocked` is false. Pick the case that reproduces the real refusal: the task's own red test reported under the resolved path must resolve to the relative path so it is matched.
- Red first: write the new tests, run `cd server && bun test src/jobs/offLimits.test.ts` BEFORE changing offLimits.ts, and save the full output to /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzzzda-T1-red.log (e.g. `bun test src/jobs/offLimits.test.ts > ../.harness/evidence/M63zzzzzzda-T1-red.log 2>&1`). Every new test must fail there (state which in your return). Then make the fix.
- AC3: All groups in Tests pass, typecheck passes; report pass/fail counts per group.
- AC4: Run the replay command once and report its exit status, the run folder it printed/wrote, and whether its listing contains off_limits_block. If it fails for any reason OTHER than off_limits_block, just report it — do not fix it and do not touch the M63zzzzzze files.

Relevant Files:
- server/src/jobs/offLimits.ts
- server/src/jobs/offLimits.test.ts
- server/src/jobs/jobs.ts (read only, ~5375-5400, offLimitsBlock)

Files Allowed To Change:
- server/src/jobs/offLimits.ts
- server/src/jobs/offLimits.test.ts
- .harness/evidence/M63zzzzzzda-T1-red.log (new)

Constraints:
- Follow existing repository patterns.
- Do not change unrelated behaviour.
- Do not introduce dependencies.
- Do not weaken tests.

Tests (each line its own foreground call, from /Users/ryankenny/Projects/CodingHarnessv2/server):
1. bun test src/jobs/offLimits.test.ts src/jobs/offLimitsDecision.test.ts src/jobs/gateCorpus.test.ts
2. bun test src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsDecisionRed.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsStale.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsOffLimitsRepair.test.ts
3. bun run typecheck
4. bun scripts/e2e-replay.ts --feature e2e-word-count   (default TMPDIR; check only, ~10 s)

Return:
- Summary
- Files changed
- Tests run
- Test result (counts per group; replay exit status, run folder, whether off_limits_block listed)
- Unresolved issues
