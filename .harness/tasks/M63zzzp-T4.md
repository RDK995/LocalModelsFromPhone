TASK M63zzzp-T4 — the e2e driver adds a run's new red tests after each run; session prompts name the red-test folder and the red replay test

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "mirror the existing addPlanReplies hook and append to two prompt lines; settled by focused driver tests".

Goal:
(1) server/scripts/e2e-driver.ts createSteps adds the run's new red tests (unlabelled) beside the existing plan-reply hook (search for addPlanReplies, ~lines 321 and 470), using addRedTests from server/scripts/red-test-collect.ts (exported; read its signature: addRedTests(evidenceDir, outDir, opts?) -> { added, skipped }; it is idempotent by id and never writes labels.json or known-wrong.json; opts.runIds may limit it to the run). Add StepsConfig redTestsDir, defaulted in paths() to server/fixtures/red-tests (same way the plan-replies dir is defaulted), with a CLI flag --red-tests-dir; when redTestsDir is unset nothing is written. A failure (throw) is caught and logged as exactly one line `red tests not added: <msg>` and never changes the step result.
(2) server/scripts/e2e-driver-sessions.ts: planFixPrompt step 5 also names server/fixtures/red-tests/ (beside the plan-replies folder it names today); implementPrompt's "Tests:" line names `cd server && bun test src/jobs/redReplay.test.ts` together with the plan replay test it names today.

Relevant Requirements:
- .harness/requirements.md FR186 (5) and AC185 (e) (grep -n 'FR186\|AC185' .harness/requirements.md).
- .harness/milestones.md section "## M63zzzp", "### Outcome" part (f) driver hook, and criterion M63zzzp-AC4.

Acceptance Criteria:
- New tests appended in server/scripts/e2e-driver.test.ts: with a fake run folder (temp dir with jobs/<id>.json holding one red finish, in the shape server/scripts/red-test-collect.test.ts builds) the step writes <redTestsDir>/tests/<id>.json, a second run adds nothing (idempotent), labels.json and known-wrong.json are not created or changed, unset redTestsDir writes nothing, and a failing addRedTests logs one `red tests not added: ` line and leaves the step result unchanged. Mirror how the existing addPlanReplies tests are written.
- New tests appended in server/scripts/e2e-driver-sessions.test.ts: planFixPrompt names server/fixtures/red-tests/; implementPrompt's Tests line contains `cd server && bun test src/jobs/redReplay.test.ts` and still the plan replay test.
- Existing tests pass with assertions unchanged. Make the prompt changes additive so existing expect lines keep passing. If an existing expect line fails because it checks the exact old text, do not edit it: stop and return FAIL naming the file, line and expect text.

Relevant Files:
- server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts
- server/scripts/e2e-driver-sessions.ts, server/scripts/e2e-driver-sessions.test.ts
- server/scripts/red-test-collect.ts (read only), server/scripts/red-test-collect.test.ts (read only, fake-folder shape)

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver.test.ts (add tests only)
- server/scripts/e2e-driver-sessions.ts
- server/scripts/e2e-driver-sessions.test.ts (add tests only)

Constraints:
- Follow existing repository patterns. No new dependencies. Never start the real driver or a real run.
- Another task (T3, server/src/jobs/redReplay*.ts, server/fixtures/red-tests/known-wrong.json) runs at the same time in the same tree. Do not touch its files and do not undo them.
- Hard rules (unattended run): never push; never commit, merge into or switch to main/master (do not commit at all and do not switch branches; the orchestrator commits); never restart com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (127.0.0.1:7799 is a test server); never git stash, git reset --hard, git checkout -- <path>, git restore, git clean; leave other uncommitted files (e.g. .harness/evidence/e2e/**, round-log.md, untracked evidence, server/fixtures/plan-replies/replies/*, reports/, research_notes/) untouched; no shell polling loops (no while/until, no sleep-and-check); run every command once in the foreground with a timeout, never backgrounded; never copy tokens into any file, log or message. Package downloads from the normal registry are allowed if needed (none expected).
- Tests: only the focused tests named under Tests, each bun test group in the foreground (about 8 files at most per command). Never run the whole server suite.
- Existing tests' assertions must stay unchanged (no expect line changed or removed in an existing test file). Adding new tests is fine. If the fix seems to need an existing assertion changed, stop and return BLOCKED with the reason.
- Build Red -> Green -> Refactor: write the new tests first and see them fail, then implement.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver.test.ts scripts/e2e-driver-sessions.test.ts scripts/e2e-driver-core.test.ts scripts/red-test-collect.test.ts scripts/plan-replay-collect.test.ts src/jobs/planReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts, typecheck exit)
- Unresolved issues
