TASK  M63zzzzzzx-T1   Tier: Mid (sonnet)   routing: tier=Mid model=sonnet reason_code=ORDINARY_IMPLEMENTATION detail="pass-rule change in runner finish() plus new fake-server test file"

Read first: /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzx-rules.txt (standing constraints; binding).

Goal:
The end-to-end runner's finish() (server/scripts/e2e-runner.ts, currently ~lines 617-629) accepts a feature job entry whose outcome is "already_done" when the server's record of that job agrees, keeps the pass strict elsewhere, and names the already-done jobs and the last check run's pass count in the pass reason (which report.md's "- Summary:" line already carries via outcome.reason). Covered by one NEW focused test file.

Relevant Requirements:
FR260 / AC259 in .harness/requirements.md (grep -n FR260 / AC259). Background: diagnosis at .harness/evidence/e2e/2026-11-20T19-21-09-914Z-nzyjhw/diagnosis.md (job 2 ended already_done; finish() threw "the feature is done but job <id> is already_done").

Server facts (do not change them; use them):
- feature.jobs[]: { id, outcome?: "approved" | "already_done" | "stuck" | "not_agreed" | "thrown_away" } (server/src/jobs/featureStore.ts:131).
- feature.check_runs[]: { at, after_job: number, commit, results, passed: number, total: number, summary: "<p> of <t> feature checks pass" } (server/src/jobs/featureChecks.ts:54). "Latest" = highest after_job. feature.base_check_run is NOT a check run for this rule.
- Job record (GET /v1/jobs/<id>): events[] with { kind, detail, ... }; the FR216 ending pushes kind "already_done" (server/src/jobs/jobs.ts ~2948); sign_off: object | null (jobStore.ts:278); decisions: Array<{ kind: "approve" | "send_back" | ... }> (jobStore.ts:287); state.

Acceptance Criteria:
- AC1: in finish(), an entry with outcome "already_done" is accepted when its job (GET /v1/jobs/<id>) has an event with kind "already_done", an empty sign_off (null/undefined), no decision with kind "approve", and state "approved". An entry whose job lacks the already_done event, or has a sign-off (or an approve decision, or a state other than approved), fails the run (RunFailed) with a plain reason naming the job id and what is missing/wrong (e.g. "the feature is done but job <id> is already_done and its record has no already_done event").
- AC2: only when at least one entry is already_done: at least one entry must be "approved", and the feature's latest check run (highest after_job) must exist and have passed === total (total > 0), else RunFailed with a plain reason (e.g. "... but no job was approved" / "... but the feature has no check run" / "... but the last check run passed 2 of 3"). Skipped jobs, a job-count mismatch, and outcomes stuck / not_agreed / thrown_away / none still fail exactly as today (same messages). With NO already_done entry, finish() behaves exactly as today, including the exact reason `the feature is done with all ${planned} planned jobs approved`.
- AC3: a pass with already-done jobs has a reason naming each already-done job and the last check run's pass count, in this shape: `the feature is done with ${approvedCount} approved, ${n} already done by earlier work (job <id>[, job <id2>]), and the last check run passed ${passed} of ${total}` (e.g. "the feature is done with 2 approved, 1 already done by earlier work (job abc), and the last check run passed 3 of 3"). The FR225 helped-answers rule (after finish, ~line 640) still turns a pass into a fail — leave it as is. noteJobDone(entry.id) is still called for each accepted job as today.
- AC4: NEW test file server/scripts/e2e-runner-already-done.test.ts, using a fake server in the same way as the existing runner tests (look at e.g. scripts/e2e-runner-warnings.test.ts / e2e-runner-failures.test.ts for how they build a fake server and call the runner; copy that pattern, do not import helpers that require editing existing files). Cases:
  (a) outcomes [approved, already_done, approved], latest check run 3 of 3 -> pass, reason names the already-done job id and "3 of 3", and report.md Summary line in the out-dir contains that reason;
  (b) the same feature with a failing latest check run (e.g. 2 of 3) -> fail;
  (c) an already_done entry whose job record has no already_done event -> fail, reason names that job;
  (d) a feature with only already_done entries -> fail;
  plus (e) an already_done entry whose job has a sign_off -> fail.
- No existing test file changes (git diff of existing test files is empty).

Relevant Files:
- server/scripts/e2e-runner.ts (finish(), the FR225 block, writeRunFolder Summary line ~679)
- server/scripts/e2e-runner-*.test.ts (patterns only; read-only)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-already-done.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Keep the change inside finish() (a small helper beside it is fine).

Tests:
cd server && bun test scripts/e2e-runner-already-done.test.ts
(then, regression, foreground, before returning:)
cd server && bun test scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-package.test.ts scripts/e2e-runner-package-answers.test.ts scripts/e2e-runner-stand-in.test.ts scripts/e2e-runner-warnings.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner-offlimits.test.ts
cd server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-job-questions.test.ts scripts/e2e-runner-job-question-text.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner-resume.test.ts scripts/e2e-runner-resume-holders.test.ts scripts/e2e-runner-features.test.ts
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts, exit status)
- Test result (PASS / FAIL / BLOCKED / CONTINUE)
- Red evidence (the new test failing before the change: which cases failed and why)
- Unresolved issues
