TASK M51zzu-T1 — a locked-check send-back keeps an owner-allowed FR84 library-step replacement (AC80 (a))

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: extends the existing locked-check send-back path (jobs.ts sendBackLockedChecks / resumeRewrite / writeAndProveChecks) so an allowed replacement survives the reset; settled by API tests with the scripted fake Ollama.

Goal:
When FR67's locked-check send-back (M51zzq, server/src/jobs/jobs.ts `sendBackLockedChecks` ~2101-2157, and its restart path `resumeRewrite` ~2163-2190) resets the job branch and starts the step definitions over, any library-step replacement the owner ALLOWED earlier in the same job (FR84; `job.library_step_requests` entries whose decision is an owner allow) is re-applied in the reset branch. That replacement:
  - is NOT listed among the files to rewrite (the `replaced_files` / `replaced` list built at ~2122-2123, which today is every non-.feature path changed between the base and the frozen commit — the library file with the allowed replacement is among those);
  - is NOT refused as a frozen library file when the rewrite proves its checks (frozen-file check ~1589-1597 uses `allowedContent` built from a per-call `applied` list, which the rewrite currently starts empty);
  - does NOT count again toward FR84's 2 requests per job (count at ~1488) and does not ask the owner again;
  - is still hashed and frozen with the other step files once the rewrite passes (FR69), and is recorded in the job record (FR76) — e.g. an event saying it was re-applied.
This must hold both in the live send-back and after a restart mid-rewrite (resumeRewrite).

Relevant Requirements:
- .harness/requirements.md FR67 (606-684; the 2026-10-24 amendment at 675-684 is this task's rule), FR84 (852-876), FR69 (frozen files), FR76 (job record), AC80 (1529-1536, part (a)).

Acceptance Criteria:
- M51zzu-AC1: Through the server API with a scripted fake Ollama, run without the live Mac (AC80 (a)): in a job where the owner allowed an FR84 library-step replacement, a later locked-check send-back re-applies that replacement in the reset branch, does not list it among the files to rewrite, does not refuse writing it as a frozen library file, and does not count it again toward FR84's 2 requests per job.
- M51zzu-AC3 (regression part): a locked-check send-back with no allowed replacement still behaves as M51zzq proved; the existing locked-check send-back tests pass unedited.

Relevant Files:
- server/src/jobs/jobs.ts: sendBackLockedChecks (~2101), resumeRewrite (~2163), writeAndProveChecks (~1344; rewrite flag ~1237), library-step request handling (~1460-1530, count ~1488), frozen-file check (~1585-1600), applyLibraryReplacement (~2583), answerLibraryStep (~1021-1050)
- server/src/jobs/jobStore.ts (Job type; LibraryStepRequest ~135; library_step_requests ~245; locked_check_send_backs record type)
- server/src/jobs/stepDefinitions.ts (frozenStepFileChanges ~316), server/src/jobs/libraryStepReplacement.ts
- Test patterns to copy (scripted fake Ollama, createProject, approve flow): server/src/http/jobsLockedCheckSendBack.test.ts (locked-check send-back), server/src/http/jobsLockedCheckResume.test.ts (restart mid-rewrite), server/src/http/jobsLibraryStepApprove.test.ts / jobsLibraryStepReplacement.test.ts (owner allows a replacement)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts (only if a record field is needed; keep old records loadable)
- server/src/http/jobsLockedCheckLibraryStep.test.ts (new: the AC1 API tests, including a restart-mid-rewrite case)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Red -> Green -> Refactor: write the new tests first and see them fail for the right reason.
- Do NOT edit any existing test file. If an existing test fails because of your change, stop and return FAIL naming the test and why (the owner's standing OK only covers tests asserting behaviour that amended FR67/FR69/FR71/FR84 or FR88 replaces; the orchestrator decides).
- Leave the reset point (the job's starting commit) unchanged — fix-round reset is a separate task (M51zzu-T2).
- Never run the full server suite (it exceeds the 10-minute shell cap). Run only the commands below, each in the foreground; never background anything. No live Mac job, no server restart. Do not modify anything under .harness/.
- Commit nothing; do not stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLockedCheckLibraryStep.test.ts src/http/jobsLockedCheckSendBack.test.ts src/http/jobsLockedCheckResume.test.ts src/http/jobsLockedCheckReplay02.test.ts src/http/jobsLockedCheckReplay05.test.ts && bun run typecheck
Regression (separately, foreground): bun test src/http/jobsLibraryStepApprove.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepPattern.test.ts src/http/jobsLadder.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
