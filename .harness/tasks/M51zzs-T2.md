TASK M51zzs-T2 — replay M51zzi try 8 job 05's step-definition exchange: the pattern-form replacement request is accepted

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: new replay API test following the existing replay-test pattern; needs reading a recorded job and serving its replies in order to a real Python project.

Goal:
Add one new API test file server/src/http/jobsLibraryStepPatternReplay05.test.ts that replays M51zzi try 8 job 05-py-greet-shout's recorded model exchange through the server API with a scripted fake Ollama (no live Mac) and shows that the FR84 replacement request the model sent for `Then the greeting is "{expected}"` is now ACCEPTED: the job pauses *waiting for you* for the library step (waiting_for "library_step"), with a library_step_requested event and a library_step_requests entry whose `pattern` is the library pattern `the greeting is "{expected}"` (or as the code stores it) and whose `step` is a sentence an approved scenario uses. Then the test ends the job (cancel, or refuse and let the fake reply "{}"), and cleans up.

Background (why):
In try 8 (.harness/evidence/M51zzi/try8/diagnosis.md) the job's step-definition attempts 2 and 4 asked to replace that library step by its pattern form; the server refused it as "not a step the approved scenarios use" and used up FR67 attempts until stuck. Task M51zzs-T1 (already done in this tree; see server/src/jobs/libraryStepReplacement.ts and the step-definition loop in server/src/jobs/jobs.ts) now accepts the pattern form. This replay is the proof on the real recorded exchange.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 834-849).
- M51zzs-AC1: "... a replay of M51zzi try 8 job 05's step-definition exchange (.harness/evidence/M51zzi/try8/records/05-py-greet-shout.json) shows the request accepted."

Acceptance Criteria:
- The test reads the recorded job .harness/evidence/M51zzi/try8/records/05-py-greet-shout.json (read-only; resolve its path from the test file the way existing replay tests resolve evidence paths) and serves its recorded model replies in recorded order (model_calls: questions, proposal, scenario_review, step_definitions, step_definition_review, step_definitions [the invalid one = the replacement request], ...), answering the job's owner questions/approvals as the recorded job did (see the record's answers/proposals/decisions), on a real Python project created like the precedent tests do.
- It asserts: the job reaches waiting_for_you with waiting_for "library_step"; exactly one library_step_requested event; job.library_step_requests[0] has the library pattern and a non-empty old_code and where; no step_definitions_rejected event whose detail contains "is not a step the approved scenarios use".
- If the recorded attempt-1 step files are rejected for another reason first (e.g. a red-gate or review failure), that is the recorded behaviour; assert only what the record supports and say what you observed. If the replay cannot reach the request because the recorded replies are consumed differently by the current code, return FAIL describing exactly where it diverged (do not fake replies).
- The test passes on the current tree. Where practical, show it would fail on the baseline code: do NOT checkout/stash; instead state in your return which assertion would fail before T1 and why (the verifier checks this separately).

Relevant Files:
- Precedent replay tests: server/src/http/jobsLockedCheckReplay05.test.ts (whole file, 123 lines: same job family, try 7), server/src/http/jobsLockedCheckReplay02.test.ts, server/src/http/jobsMislabelReplay05.test.ts
- server/src/http/jobsLibraryStepRequest.test.ts (waitFor(..., "waiting_for_you", "library_step") helper style; refuse/allow endpoints /v1/jobs/:id/library-step/allow|refuse)
- .harness/evidence/M51zzi/try8/records/05-py-greet-shout.json (read-only)
- .harness/evidence/M51zzi/try8/diagnosis.md (background only)

Files Allowed To Change:
- server/src/http/jobsLibraryStepPatternReplay05.test.ts (new)
- .harness/evidence/M51zzs-T2-worker.log

Constraints:
- Do not change production code or any existing test. If the replay shows a production defect, return FAIL describing it.
- No new dependencies. Never run the full server suite (~16 min). Never run anything in the background. No live Mac job, no server restart. Do not modify anything under .harness/evidence/M51zzi/.
- Commit nothing; do not stash/reset/checkout. The orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLibraryStepPatternReplay05.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
