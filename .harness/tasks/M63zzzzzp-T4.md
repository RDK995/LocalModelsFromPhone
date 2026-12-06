TASK M63zzzzzp-T4   (tier: Cheap, model haiku, reason BOUNDED_LOW_RISK)

Read first: .harness/tasks/_M63zzzzzp-rules.txt (session rules).

Goal:
Produce the AC4 evidence for milestone M63zzzzzp. No code changes: this task only runs checks and writes one evidence file.

Acceptance Criteria (M63zzzzzp-AC4):
Git diff of existing test files from Baseline changes no expect line (setup-only edits listed); prompts and schemas unchanged; server typecheck and the focused test groups pass with counts recorded.

Steps (all from /Users/ryankenny/Projects/CodingHarnessv2; Baseline = fd27e5ca5c0546e0d55962e6636a15d598b6ec51):
1. `git diff --stat fd27e5ca HEAD` and `git diff --name-status fd27e5ca HEAD -- server` (record verbatim).
2. Existing test files changed: `git diff --name-status --diff-filter=MD fd27e5ca HEAD -- '*.test.ts'` (record verbatim; expected empty). For any listed file, `git diff fd27e5ca HEAD -- <file> | grep -E '^[-+].*expect'` and record.
3. Prompts and schemas: `git diff fd27e5ca HEAD -- server/src/jobs/jobs.ts server/src/jobs/interactionDeps.ts | grep -nE '^[-].*(prompt|Prompt|schema|Schema)'` and `git diff --name-only fd27e5ca HEAD | grep -iE 'prompt|schema'` (record verbatim, expected empty), plus `git diff fd27e5ca HEAD | grep -c '^-[^-]'` (removed lines count, record).
4. Run each of these as its own foreground call (never background; each under ~180 s) and record the verbatim bun summary lines (pass/fail/Ran) and exit status:
   G1a: cd server && bun test src/http/jobsRedScenariosClashWorkerRuns.test.ts
   G1b: cd server && bun test src/http/jobsRedScenariosClash.test.ts src/http/jobsRedSendBack.test.ts src/jobs/redRules.test.ts src/http/jobsRedGreen.test.ts
   G1c: cd server && bun test src/http/jobsWorkerActions.test.ts src/http/jobsTurnCapFinish.test.ts
   G2a: cd server && bun test src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts
   G2b: cd server && bun test src/http/jobsWorkerEdits.test.ts src/http/jobsLoopGuards.test.ts src/http/jobsAllowList.test.ts
   G3: cd server && bun test src/http/scenarioReviewRenderStep.test.ts src/http/scenarioReviewMenuInteraction.test.ts src/http/scenarioReviewUnanswerableObjection.test.ts src/http/featureCheckReviewSendBack.test.ts src/http/jobsUntestableSendBack.test.ts src/http/featureRetryKeepsChecks.test.ts src/http/jobsPutInImpossibleStep.test.ts
   R:  cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
   TC: cd server && bun run typecheck
   If a group call times out at the shell limit, split it into smaller foreground calls and say so.
5. Write everything (commands, verbatim output summaries, exit statuses) to .harness/evidence/M63zzzzzp-T4-ac4.log.

Files Allowed To Change:
- .harness/evidence/M63zzzzzp-T4-ac4.log (new)

Constraints:
- Change no source or test file. Never git stash/reset/restore/clean/checkout. Do not commit. If any test fails, do not fix it: report FAIL with the failing test names.

Tests:
The G1a-TC commands in step 4 (they are this task's validation).

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines, exit status)
- Step 1-3 outputs (verbatim)
- Test result
- Unresolved issues
