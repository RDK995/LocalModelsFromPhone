TASK M51zzs-T1 — library-step replacement: accept the pattern form; refuse an unused step truthfully without using an FR67 attempt

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: bounded change in two production files (validation + one branch of the step-definition attempt loop) with new API tests on the existing fake-Ollama pattern; counting rules must not disturb the other FR84 cases.

Goal:
In server/src/jobs/libraryStepReplacement.ts and server/src/jobs/jobs.ts (step-definition attempt loop, ~lines 1440-1512), make an FR84 replacement request (`{"replace_library_step":{"step","reason","code"}}`)
(1) accepted when its `step` names a library step by its PATTERN form (e.g. `Then the greeting is "{expected}"`) that matches a step an approved scenario uses, exactly as the sentence form is accepted today; and
(2) when its `step` names a step no approved scenario uses (in neither sentence nor pattern form): refused by code with a TRUE reason that shows the sentence form of the approved steps of the same kind; that refusal uses none of FR67's attempts (the worker continues within its current attempt, like an owner refusal does) and counts toward FR84's at most 2 requests per job.
Prove both through the server API with a scripted fake Ollama.

Background (why):
M51zzi try 8 (.harness/evidence/M51zzi/try8/diagnosis.md, CLASS-05): job 05-py-greet-shout's model asked twice to replace `Then the greeting is "{expected}"` (the library pattern), which all three approved scenarios use (as sentences like `Then the greeting is "Hello, Ada"`). libraryStepReplacement.ts:44-46 only matches `s.text === stepText`, so the request was refused as "not a step the approved scenarios use" (false) and each refusal set outcome "invalid" in jobs.ts, using up an FR67 attempt until the job was stuck.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 834-849), especially: "the worker may ask to replace the definition of a library step the approved scenarios use"; "**Refuse:** the worker is told and continues within its current attempt. Asking uses none of FR67's attempts; at most 2 replacement requests per job, a third is refused by code with the reason given to the worker."
- FR67 (lines 606-674): step-definition attempts.

Acceptance Criteria:
- M51zzs-AC1 (this task's part): through the server API with a scripted fake Ollama, a step-definition reply asking to replace a library step named by its pattern form (such as `Then the greeting is "{expected}"`) that matches a step an approved scenario uses is accepted as a replacement request exactly as the scenario-sentence form is: the job pauses *waiting for you* (library_step), a library_step_requested event and a library_step_requests entry exist with the right `where`, `pattern` and `old_code`. Cover Python (behave kit) at least; TypeScript too if the existing test helpers make it cheap. The stored/shown `step` should be the sentence form of the matched approved step (keep the request's keyword if it gave one, e.g. `Then the greeting is "Hello, Ada"`) so the phone shows a real sentence; `pattern` is the library pattern. For Python, keep the existing keyword rule (definition keyword must equal the used step's kind, or be @step).
- M51zzs-AC2: a request naming a step that no approved scenario uses (in sentence or pattern form) is refused by code with a reason that says so truthfully and lists the sentence form of the approved steps of the same kind (same keyword: Given/When/Then; if the request's keyword is And/But/* or absent, or the kind is unknown, list all approved steps, deduplicated). Keep the phrase `is not a step the approved scenarios use` in the reason. The refusal:
  * does NOT set outcome "invalid" and does NOT end the attempt: the worker is told the reason (as the next request's "previous" note, the way the cap refusal at jobs.ts ~1484-1497 does with askPrevious/askPreviousReply) and continues within the same attempt;
  * is recorded in job.library_step_requests as an entry with decision `{kind:"refused_by_code", reason:<the reason>}` (fields it cannot know — pattern, where, old_code — as empty strings; new_code is the request's code), with a `library_step_refused_by_code` event, and NO `library_step_requested` event and no pause;
  * counts toward FR84's at most 2 requests per job: after such refusals, the number of requests that can still be sent to the owner is reduced accordingly (e.g. 2 unused-step refusals, then a valid request -> refused by code with LIBRARY_STEP_CAP_MESSAGE). Do NOT change how the existing cases count (owner allow, owner refuse, apply-failure refused_by_code after an allow, cap refusals): the existing FR84 tests must pass unchanged except the one test below.
  * the per-attempt reply cap (MAX_LIBRARY_STEP_REPLIES_PER_ATTEMPT, `++requestReplies`) still applies, so a model cannot loop forever.
- Other validation failures (malformed request, "not defined in the project's step library") keep today's behaviour unchanged.
- New tests, written first and seen failing on HEAD (Red), then passing (Green): API tests in a new file server/src/http/jobsLibraryStepPattern.test.ts (pattern-form accepted -> waiting_for_you; unused step refused with the true reason listing same-kind sentences, red gate "attempt 1: passed", no step_definitions_rejected event; two unused-step refusals then a valid request is refused by code as the cap), plus unit tests appended to server/src/jobs/libraryStepReplacement.test.ts for the pattern match and the reason text.

Relevant Files:
- server/src/jobs/libraryStepReplacement.ts (whole file, 66 lines)
- server/src/jobs/jobs.ts lines ~1400-1520 (the step-definition attempt loop; refused_by_code count at ~1461; cap branch ~1484-1497)
- server/src/jobs/jobStore.ts:135-149 (LibraryStepRequest type; update its decision comment if refused_by_code gains a second meaning)
- server/src/jobs/scenarios.ts (patternRegex, PlainStep)
- server/src/http/jobsLibraryStepRequest.test.ts (helpers approved(), replaceReq(), waitFor(), waitForFrozen(), eventKinds(); the test at lines 211-218)
- server/src/jobs/libraryStepReplacement.test.ts
- Other FR84 tests that must stay green unchanged: server/src/http/jobsLibraryStepApprove.test.ts, server/src/http/jobsLibraryStepReplacement.test.ts, server/src/http/jobsSetupLimit.test.ts, server/src/http/jobsStepDefinitionReviewPython.test.ts, server/src/jobs/stepDefinitions.test.ts

Files Allowed To Change:
- server/src/jobs/libraryStepReplacement.ts
- server/src/jobs/jobs.ts
- server/src/jobs/jobStore.ts (comment on LibraryStepRequest.decision only)
- server/src/jobs/libraryStepReplacement.test.ts (append new tests only; do not edit existing ones)
- server/src/http/jobsLibraryStepPattern.test.ts (new)
- server/src/http/jobsLibraryStepRequest.test.ts (ONLY the one test at lines 211-218, see owner OK below)
- .harness/evidence/M51zzs-T1-worker.log

Constraints:
- Owner OK (2026-10-24, verbatim "Yes, update it (Recommended)"), covering exactly ONE existing test: in server/src/http/jobsLibraryStepRequest.test.ts the test "M51zk: a request for a step that is not a library step the scenarios use does not pause and is an invalid reply" (lines 211-218) may be updated to the new agreed behaviour: the refusal is recorded as a refused-by-code request counting toward the 2 (library_step_requests has one entry, decision.kind "refused_by_code"), still no library_step_requested event, no step_definitions_rejected event, red gate ["attempt 1: passed"]; KEEP its toContain check of `The step "When I never greet anyone" is not a step the approved scenarios use` (assert it on the entry's reason / the library_step_refused_by_code event). You may rename that test's title to describe the new behaviour. Nothing else in that file changes.
- No other existing test may be edited or weakened. If any other existing test fails, stop and return FAIL naming it (it needs a fresh owner OK).
- Follow existing patterns; no new dependencies; no mobile changes.
- Red -> Green -> Refactor (read /Users/ryankenny/Tools/AgenticCodingHarness/skills/implement/references/engineering-practices.md).
- Never run the full server suite (~16 min, over the shell cap). Never run anything in the background. No live Mac job, no server restart, do not touch .harness/evidence/M51zzi/.
- Commit nothing; do not stash/reset/checkout. The orchestrator commits.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsLibraryStepPattern.test.ts src/jobs/libraryStepReplacement.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLibraryStepApprove.test.ts src/http/jobsLibraryStepReplacement.test.ts src/http/jobsSetupLimit.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/jobs/stepDefinitions.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
