TASK — M51zzx T1

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — ordinary behaviour change in one script plus new tests against a fake HTTP server; clear oracle, bounded to two files.

Goal:
The six-job driver (server/scripts/m51-live-jobs.ts) answers a flagged proposal as a careful owner would: when the latest proposal shown for approval carries `review_objection`, it rejects it once per job with the objection's reasons as the note, and approves later proposals as usual.

Relevant Requirements:
- AC82 (.harness/requirements.md line ~1541): "The six-job driver answers a flagged proposal as a careful owner would: when the proposal shown for approval carries FR78(A)'s `review_objection`, the driver (`server/scripts/m51-live-jobs.ts`) rejects it once per job with the objection's reasons as the note (counting as one of FR66's owner rejections) and approves the next proposal as usual; proved with a fake server in the driver's tests."
- Shape of the field (server/src/jobs/jobStore.ts:93, on a proposal): `review_objection?: { reasons: Array<{ scenario: string; reason: string }> }`.

Acceptance Criteria:
- M51zzx-AC1: Through the driver run against a fake server in the driver's tests (server/scripts/m51-live-jobs.test.ts): when the proposal shown for approval carries FR78(A)'s `review_objection`, the driver rejects it with the objection's reasons as the note (counting as one of FR66's owner rejections) and approves the next proposal for that job as usual.
- M51zzx-AC2: The rejection happens at most once per job: a second flagged proposal for the same job is approved; a proposal with no `review_objection` is approved as before; the driver's existing tests pass.

Relevant Files:
- server/scripts/m51-live-jobs.ts — `runJob`, the `job.waiting_for === "approval"` branch (~line 248), `rejectionNote` (~line 137), header doc comment (lines 1-28; line 9 names when /reject is used).
- server/scripts/m51-live-jobs.test.ts — existing "a job still live at the driver's limit" describe (~line 367) shows the pattern for a pure fake server with `Bun.serve({ port: 0, fetch })` that counts requests per route; reuse that style. `runAll` / `runAllWithOutcome` are exported.
- server/src/jobs/jobStore.ts:93 (read only).

Files Allowed To Change:
- server/scripts/m51-live-jobs.ts
- server/scripts/m51-live-jobs.test.ts (ADD new tests only; do not edit or delete any existing test)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do NOT edit, reword or remove any existing test in m51-live-jobs.test.ts (owner rule: existing-test edits need owner OK). Add a new `describe` block (or new `it`s) only.
- Required behaviour in the approval branch, in this order:
  1. Existing placeholder check unchanged: if the latest proposal's quoted values include placeholders, reject with the existing placeholder note (exactly as today).
  2. Else, if the latest proposal has a `review_objection` with at least one reason AND this job has not yet had a successful (HTTP 200) objection rejection, POST /v1/jobs/{id}/reject with a note built from the objection's reasons (each reason with its scenario name, e.g. lines like `<scenario>: <reason>`, under a short lead-in sentence). Mark the per-job "objection already sent back" flag only when the reject returns 200. Log a line containing "sent back the flagged proposal" (or similar clear wording) with the job name.
  3. Else approve exactly as today (including a second flagged proposal in the same job).
  Non-200 handling keeps the existing approveTries pattern.
- Update the header doc comment so it says /reject is also used once per job for a proposal carrying review_objection.
- The existing test "never calls the sign-off, send-back, throw-away or delete routes" must still pass (do not introduce those route strings).
- No server code change (nothing under server/src).
- New tests, against a pure fake server (Bun.serve) that serves GET /v1/projects (both projects ready), POST /v1/jobs (201), GET /v1/jobs/{id} returning waiting_for "approval" with a scripted sequence of proposals, records the bodies of POST /reject and POST /approve, and moves to state "ready_for_sign_off" after an approve:
  a. flagged first proposal -> one reject whose note contains each reason text and its scenario name; next (unflagged) proposal approved; job ends ready_for_sign_off. (AC1)
  b. flagged first proposal, then flagged second proposal -> exactly one reject, then approve of the second. (AC2)
  c. unflagged proposal -> approved with no reject call. (AC2)
  Name the tests with "M51zzx-AC1"/"M51zzx-AC2" in their titles.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/m51-live-jobs.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
