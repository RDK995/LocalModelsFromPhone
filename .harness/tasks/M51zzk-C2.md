TASK M51zzk-C2 (review cycle 1, findings 2 and 3, both OPTIONAL)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: add an existing no-op-safe helper call at a listed set of setup exits, one map delete in throwAway, and a test-comment correction; existing focused tests are the oracle.

Goal:
(F2) When a job leaves setup by any way other than the existing pause points, end its setup-clock stretch: its in-memory `setupSince` entry is removed and `job.setup_ms` includes the last stretch. (F3) Correct a misleading comment in the AC4 budget test.

Review findings (read them in full): .harness/reviews/M51zzk-cycle1.md, "### 2" (lines 78-93) and "### 3" (lines 95-110).

Relevant Requirements:
- .harness/requirements.md FR87 (locate with `grep -n 'FR87' .harness/requirements.md`): time waiting for the owner is not counted; setup work time is.

Acceptance Criteria (verbatim, regression only - behaviour must not change):
- M51zzk-AC3: Time *waiting for you* is not counted (a job that waits 2 hours for an answer and has 10 minutes of setup work is not stopped), and FR82 model-swap time is counted.
- M51zzk-AC4: A job finishing setup in under 30 minutes is unaffected, and FR71's job time budget still starts at planning.

Current state of the tree (committed on branch m51zzk-setup-time-limit, plus correction C1 which added a red-gate limit check):
- server/src/jobs/jobs.ts: `pauseSetupClock(job)` (~:460) adds the current stretch to `job.setup_ms` and deletes `this.setupSince` entry; it is a no-op when there is no entry, so it is safe to call on any path. Callers must save the job afterwards (most exit paths below already call `this.save(job)` right after).

Decision already taken (do this):
F2 - call `this.pauseSetupClock(job)` (BEFORE the job is saved) at these setup exits, and nowhere else:
  1. `reject` -> the `not_agreed` branch (~:1196-1199).
  2. the local `stuck` helper in `createWorktree` (~:1213).
  3. the local `stuck` helper in `writeAndProveChecks` (~:1245) (this also covers the MAX_STEP_DEFINITION_ATTEMPTS stuck and the frozen-checks commit failure).
  4. `sendBackMislabelled`: the two `markStuck` branches (~:1596 the MAX_MISLABEL_SEND_BACKS branch, ~:1616 the worktree-removal failure). NOT the successful send-back path (setup continues there).
  5. The proposal-failure `markStuck` (~:2591) and the questions-failure `markStuck` (~:2961), if they are setup exits that make the job stuck (read the code to confirm; they are in proposeScenarios / askQuestions).
  6. `throwAway`: after the job becomes thrown_away, `this.setupSince.delete(job.id)` (or pauseSetupClock before save).
  Do NOT touch the `runJob` stuck helper or markStuck itself. Add a short `// FR87: setup ends here` style comment where it helps.
F3 - in server/src/http/jobsSetupLimit.test.ts, the AC4 budget tests (~:406-436): the comment "Were the budget counted from creation, the first turn would start at 25 >= 20" is wrong, because `advance` is replaced by `{ worker: 15 * MIN }` before approval, so the step-definition and review stages advance 0 and setup is 15 minutes. Fix it ONLY by correcting the comment(s) (to: setup is 15 minutes here; counted from creation the second turn would start at 30 >= 20), at both places (~:410-415 and ~:426-428). Do not change test code or assertions.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/http/jobsSetupLimit.test.ts (comments only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSetupLimit.test.ts (comment lines only)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. Do not edit test code or assertions, only the named comments.
- Fake clock / fake Ollama tests only; nothing live.
- Focused tests only, in the FOREGROUND. NEVER run the full server suite (`bun test` with no file list); never background anything.
- Do not commit; do not git stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsThrowAway.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsRedGate.test.ts src/http/jobsChecks.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
