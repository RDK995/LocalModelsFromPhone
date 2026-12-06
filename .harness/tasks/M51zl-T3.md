TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — API tests written from assertions this packet states, on top of behaviour already built (T1 applies the replacement into the library file; hashChecks freezes it; approveSignOff keeps the branch as it is; the per-task guard restores frozen files). A production change is expected to be unnecessary; if one is needed, stop and report it rather than making it.

Goal:
Prove through the server API, with a scripted fake Ollama, two remaining FR84 behaviours:
(1) the per-task frozen-file guard (FR69) still restores a library step file a task changes, including the library file holding an allowed replacement; and
(2) on approve at sign-off (FR72) the project's library step file on the approved (kept) job branch holds the replacement, and the starter kit files (FR64, repository folders kits/typescript and kits/python) are unchanged.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774), AC54 (1071-1078), FR69 (638-645), FR72 (663-671), FR64 (576-585).

Acceptance Criteria:
- M51zl-AC3 (per-task guard half): A change to a library step file without an allowed request still fails as a frozen-file change in the per-task frozen-file guard.
- M51zl-AC4: On approve at sign-off the project's library step file holds the replacement on the approved branch; the starter kit files are unchanged.
- M51zl-AC5: Focused server tests and `cd server && bun run typecheck` pass, with no test removed or weakened. NEVER run the full `bun test` suite; never run tests in the background.

What to write (new test file server/src/http/jobsLibraryStepApprove.test.ts):
Reuse the scripted-model setup of server/src/http/jobsLibraryStepReplacement.test.ts (the replacement request -> allow -> step files -> red gate path) and the run-to-sign-off and approve pattern of server/src/http/jobsSignOffApprove.test.ts, and the per-task guard pattern of server/src/http/jobsGuards.test.ts (how a scripted task reply changes a frozen file and the job event / message `Frozen check file <path> was changed; it was restored.` from server/src/jobs/taskGuards.ts:97).
Tests:
(a) M51zl-AC3 guard: after an allowed replacement has been frozen, a scripted task that writes to the library step file `where` (the file holding the replacement) has the change undone: the guard's event/message says `Frozen check file <where> was changed; it was restored.`, and the file's content on disk afterwards equals the frozen (replaced) content (sha256 equals the `frozen_checks` entry for `where`).
(b) M51zl-AC3 guard, no request: in a job with no replacement request, a scripted task that writes to a library step file gets the same restored message (if jobsGuards.test.ts already proves exactly this for a pre-job library step file, name that test in your return instead of duplicating it, and only add (a)).
(c) M51zl-AC4: a job with an allowed replacement run to ready_for_sign_off and then approved via `POST /v1/jobs/{id}/sign-off/approve`: `git show <job branch>:<where>` (run in the project folder) contains the replacement's new_code and does not contain the old_code; and every file under the repository's kits/typescript and kits/python is byte-identical before and after the test (hash them at test start and end) — and the project folder's copy is the one changed, not the kit.

Relevant Files:
- server/src/http/jobsLibraryStepReplacement.test.ts, server/src/http/jobsLibraryStepRequest.test.ts (scripted FR84 setups)
- server/src/http/jobsSignOffApprove.test.ts (approve pattern)
- server/src/http/jobsGuards.test.ts, server/src/jobs/taskGuards.ts (guard pattern and message)
- server/src/jobs/jobs.ts approveSignOff (~536) (read only)

Files Allowed To Change:
- server/src/http/jobsLibraryStepApprove.test.ts (new)

Constraints:
- Test-only task. Do not change production code. If a test cannot pass without a production change, stop and report exactly what fails and why.
- Do not weaken, skip or remove any test. Do not introduce dependencies.
- Never run the full `bun test` suite; never background a test run; never git stash; do not commit.

Tests (focused; run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsLibraryStepApprove.test.ts src/http/jobsSignOffApprove.test.ts src/http/jobsGuards.test.ts
then: bun run typecheck

Return:
- Summary
- Files changed
- Tests run (exact commands)
- Test result (exit status, pass/fail counts per command)
- Unresolved issues
