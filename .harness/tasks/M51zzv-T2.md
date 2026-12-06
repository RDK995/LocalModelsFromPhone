TASK — M51zzv T2

Tier: Mid (model sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a change inside the step-definition writing loop in server/src/jobs/jobs.ts and the job record, with API tests; clear oracle, not structural.

Goal:
A library-step replacement request the server refuses by itself (the step is not one an approved scenario uses; or it has no library definition to replace) gets a true plain-words reason, uses no FR67 attempt, does not count toward FR84's 2 requests per job, and is recorded with its own kind (not as an owner request with empty fields). A request that reaches the owner (the job pauses waiting for you) still counts. The per-attempt reply cap's refusal names the per-attempt cap, not the per-job one.

Relevant Requirements:
- FR84 (amended 2026-10-24, audit finding 8): .harness/requirements.md lines 852-876. Key text: "Only a request that reaches the owner (the job pauses *waiting for you*) counts toward the 2 per job. A request the server refuses by itself — the step is not one an approved scenario uses, or it has no library definition to replace — is refused with a true plain-words reason (for an unused step, the sentence forms of the approved steps of the same kind), uses none of FR67's attempts and does not count toward the 2; the worker continues within its current attempt, bounded by the existing per-attempt reply cap, whose refusal names that per-attempt cap (not the per-job one). A request refused by code is recorded with its own kind, not as an owner request with empty fields."
- AC80 (d): .harness/requirements.md lines 1529-1536.
- Standing owner OK for existing-test edits: .harness/requirements.md line 2472 onwards ("Owner-approved edits to existing tests").

Acceptance Criteria:
- M51zzv-AC3: through the server API with a scripted fake Ollama: library-step requests refused by code (a step no approved scenario uses; a step with no library definition) get a true plain-words reason, use no FR67 attempt, do not count toward FR84's 2 requests per job and are recorded with their own kind (not as an owner request with empty fields); a request that reaches the owner (the job pauses *waiting for you*) does count; and the per-attempt reply cap's refusal names the per-attempt cap, not the per-job one.

What is there now (orchestrator-verified at 27e8b99; line numbers approximate after T1):
- server/src/jobs/jobs.ts:124-127 constants MAX_LIBRARY_STEP_REQUESTS_PER_JOB = 2, MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT = 3, and LIBRARY_STEP_CAP_MESSAGE (per-job wording). The per-attempt cap branch (~1485-1488) wrongly uses LIBRARY_STEP_CAP_MESSAGE.
- ~1490-1495: `validateLibraryStepRequest` returning `!asked.ok && !asked.unused` (the "not defined in the project's step library" case, server/src/jobs/libraryStepReplacement.ts:87) ends the attempt as `invalid` — this uses an FR67 attempt; it must instead continue within the attempt like the unused case. A malformed request (missing step/reason/code, libraryStepReplacement.ts ~50) is NOT a code refusal under FR84 and keeps its current behaviour.
- ~1500-1522: the unused-step refusal is pushed into `job.library_step_requests` as a LibraryStepRequest with empty pattern/where/old_code and decision refused_by_code, and is counted toward the 2 (~1525 `sent` filter: `r.decision?.kind !== "refused_by_code" || r.where === ""`).
- ~1527-1559: owner path (waitForLibraryStepAnswer) and the per-job cap refusal (a real request refused because 2 already reached the owner; recorded with full fields, decision refused_by_code) — keep the cap refusal as is.
- Note: when the owner allowed but the old definition could not then be found (~1533-1538), decision becomes refused_by_code — that request DID reach the owner and must count.
- Record types: server/src/jobs/jobStore.ts:134-148 LibraryStepRequest (its decision doc comment describes the old M51zzs counting — update it); job field `library_step_requests` at ~253, defaulted for old records at ~299. shared/api.ts:243 and ~309 for the phone-facing view type. The phone (mobile/src/ui/jobsScreen.ts:388) lists library_step_requests, so code refusals must no longer appear there as empty requests.

Required design:
- Code refusals (unused step; no library definition) go to a new job-record list `library_step_refusals` (default [] when loading old records, like library_step_requests), each entry `{ n, at, attempt, kind: "unused_step" | "no_library_definition", step, reason, refusal }` (reason = the model's stated reason, refusal = the server's plain-words reason sent to the model). Keep the existing event `library_step_refused_by_code`. They are not pushed into library_step_requests. Add the optional field to shared/api.ts's job view type only if the view is built by spreading the job record and typecheck requires it.
- Both code refusals continue within the current attempt (the model is told the reason and asked again, as the unused case does now), bounded by MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT.
- The per-job count = the requests that reached the owner (paused the job waiting for the owner), including one allowed-then-not-found. Per-job cap refusals and code refusals do not count.
- New per-attempt cap message naming the per-attempt cap, e.g. `At most ${MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT} library-step replacement requests may be sent in one step-definition attempt, and this attempt has used them. ...` — it must not contain the per-job wording "allowed in a job".

Relevant Files:
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts, server/src/jobs/libraryStepReplacement.ts (read; the no-library-definition error text may be made more plain-words if needed), shared/api.ts
- Existing tests: server/src/http/jobsLibraryStepPattern.test.ts (M51zzs-AC2 tests at ~165-241 pin the old counting, the old cap message and the no-library-definition-as-invalid behaviour), jobsLibraryStepRequest.test.ts, jobsLibraryStepReplacement.test.ts, jobsLibraryStepApprove.test.ts, jobsLibraryStepPatternReplay05.test.ts, server/src/jobs/libraryStepReplacement.test.ts.

Files Allowed To Change:
- server/src/jobs/jobs.ts (library-step request handling only)
- server/src/jobs/jobStore.ts
- server/src/jobs/libraryStepReplacement.ts
- shared/api.ts (optional field only)
- server/src/http/jobsLibraryStepRefusedByCode.test.ts (new: the AC3 API tests — both refusal kinds, no attempt used, not counted (two code refusals then two owner requests both still reach the owner), own record kind, an owner-answered request counts (a third owner-bound request after 2 is refused by the per-job cap), per-attempt cap message)
- Existing test files listed above, ONLY under the standing owner OK: an edit is allowed only where the test asserts behaviour that FR84 as amended on 2026-10-24 replaces (the old counting of unused-step refusals toward the 2, refused requests stored in library_step_requests, the per-job wording on the per-attempt cap, a no-library-definition request ending the attempt invalid). Edit the minimum (change the assertion to the new behaviour; do not delete tests). Any other existing-test change: stop and report it under Unresolved issues instead.

Constraints:
- Red first: write the new API tests, see them fail at baseline for the right reason, then fix.
- Follow existing patterns (copy the harness from jobsLibraryStepPattern.test.ts).
- Do not change unrelated behaviour; no new dependencies; do not weaken tests.
- Never run plain `bun test` with no files (the full suite takes ~16 min, over the 10-min shell cap); never run anything in the background.
- Do not touch reports/ or research_notes/. Do not commit; do not git stash.

Tests (from server/, foreground):
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLibraryStepRefusedByCode.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLibraryStepPatternReplay05.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepApprove.test.ts src/jobs/libraryStepReplacement.test.ts src/http/jobsLockedCheckLibraryStep.test.ts && bun run typecheck

Return:
- Summary (include the red-run evidence)
- Files changed
- For each existing test edited: file, test title, old assertion, new assertion, and which replaced FR84 behaviour it pinned
- Tests run
- Test result
- Unresolved issues
