TASK M51zzs-T1b — two coverage tests for the T1 unused-step refusal

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: two tests written from assertions this packet states, appended to a test file created in T1; no production change.

Goal:
Append two API tests to server/src/http/jobsLibraryStepPattern.test.ts (created by T1, commit 7918ad5), reusing that file's existing helpers and fake-Ollama `replies` queue:
1. Per-attempt reply cap still applies to unused-step refusals: queue more unused-step replacement requests in one attempt than MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT allows (read the constant in server/src/jobs/jobs.ts; import it if exported, otherwise use its literal value with a comment naming it), followed by a good step-files reply. Assert the attempt that exceeded the cap ends with a step_definitions_rejected event whose detail contains "attempt 1:" and the cap message text (LIBRARY_STEP_CAP_MESSAGE or the per-attempt cap message actually used at the `++requestReplies > MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT` branch; read jobs.ts to get the exact text), and that the good reply then passes in attempt 2 (red_gate detail "attempt 2: passed"). Do not hard-code behaviour you have not read in jobs.ts; assert what the code does.
2. A request for an approved-scenario step that is NOT defined in the project's step library (choose a sentence an approved scenario in the test's fixture uses that has no library definition — e.g. a new When step the scenarios use) still uses the attempt as an invalid reply: a step_definitions_rejected event whose detail contains "attempt 1:" and "is not defined in the project's step library", and the good reply passes in attempt 2; no library_step_requests entry.
If the fixture has no approved step without a library definition, use whatever the existing helpers allow to make one, and say what you did.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 834-849).
- M51zzs-AC2 (in .harness/milestones.md, "## M51zzs" section).

Acceptance Criteria:
- Both tests pass on the current tree; packet Tests exit 0.

Relevant Files:
- server/src/http/jobsLibraryStepPattern.test.ts (read whole)
- server/src/jobs/jobs.ts (search for MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT and requestReplies)
- server/src/jobs/libraryStepReplacement.ts (error texts)

Files Allowed To Change:
- server/src/http/jobsLibraryStepPattern.test.ts (append only; do not edit existing tests in it)
- .harness/evidence/M51zzs-T1b-worker.log

Constraints:
- No production changes; if a test shows a production defect, return FAIL describing it.
- Another worker is concurrently adding server/src/http/jobsLibraryStepPatternReplay05.test.ts: do not touch it.
- Never run the full server suite. Nothing in the background. Commit nothing; no stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLibraryStepPattern.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
