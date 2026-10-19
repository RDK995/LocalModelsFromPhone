TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new classification rule in an intricate bash scan (server/scripts/m51-branch-checks.sh) whose correctness depends on how the server commits an allowed replacement; needs reading the server's freeze code, not mechanical.

Concurrency note: two other workers are changing server/src/jobs/* (+ a new server/src/http test) and server/scripts/m51-live-jobs.ts(+test) and .harness/evidence/M51/jobs/02-ts-greet-title.json at the same time. Do not touch those files; ignore them in git status.

Goal:
The evidence branch-check script reports a library step-definition change that is an FR84-allowed replacement as allowed, and still reports any other change to a library step file as FROZEN-CHANGE.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774): "Any change to a library step file other than an allowed replacement is still a frozen-file change (FR69), and the evidence branch-check script reports an allowed replacement as allowed and any other library change as forbidden." AC54 (1071-1078), AC56 (1084-1099: passes when "no frozen or protected file changed other than an FR84-allowed replacement").

Acceptance Criteria:
- M51zm-AC3: In the branch-check script's tests on fixture repositories, a library step-definition change recorded as an FR84-allowed replacement is reported as allowed, and any other change to a library step file is reported as FROZEN-CHANGE.
- M51zm-AC4 (this task's part): focused tests pass, no test removed or weakened.

First, establish how an allowed replacement reaches the job branch (read only): in server/src/jobs/jobs.ts find applyLibraryReplacement and the freeze step that writes the "ken-code: checks frozen" commit and `frozen_checks` (grep `checks frozen`, `frozen_checks`, `hashChecks`). M51zl evidence says: the library file (e.g. features/steps/greet.steps.ts, which exists on main) is rewritten in place with new_code, and `frozen_checks.files` gets an entry for it whose sha256 equals the replaced content. Determine which commit on the job branch modifies the library file (expected: the lock commit with subject "ken-code: checks frozen", status M). If it is a different commit, design the rule around what the server actually does, and explain it in your return; if no sound rule is possible, return BLOCKED with the evidence.

Rule to implement (adjust only per the finding above):
A frozen file (is_frozen) with status M in commit <sha> is reported
  `ALLOWED-REPLACEMENT <job> <short sha> <path> (frozen, status M, FR84 request <n>)`
and does NOT count as a FROZEN-CHANGE (does not set `hit`, so "OK no frozen/protected change <job>" still prints) only when ALL hold:
  1. the job record (<dir of results.json>/records/<job>.json) has a `library_step_requests` entry with `decision.kind == "allow"` whose `where` equals <path>;
  2. <sha> is the lock commit: subject "ken-code: checks frozen" and sha starts with / equals the record's `frozen_checks.commit` (same test as the existing FROZEN-LOCK rule);
  3. the blob of <path> at <sha> has sha256 equal to <path>'s sha256 in `frozen_checks.files`.
Every other change to a library step file (no allowed request for that path; a refused / refused_by_code / unanswered request; not the lock commit; hash mismatch; any later commit modifying it again; delete/rename) stays `FROZEN-CHANGE`. Parse the record with python3 -I like lock_info does; a missing record or field means nothing is allowed. Update the script's header comment to describe the rule (alongside the Added-file rule and Test-addition rule).

Tests to write (Red first) in server/scripts/m51-branch-checks.test.ts — add a new describe block "m51-branch-checks.sh FR84 allowed replacement (M51zm)"; reuse the file's existing fixture helpers (commitFiles, sha256, the results.json/records fixture builder used by the FROZEN-LOCK tests at ~94-170). Fixture: a repo whose main has features/steps/<x>.steps.ts (a library step file); a job branch whose lock commit "ken-code: checks frozen" modifies that file; a record with frozen_checks {commit, files:[{path, sha256}]} and library_step_requests.
- allowed: decision allow, where = path, hash matches → output has `ALLOWED-REPLACEMENT` for that path, no `FROZEN-CHANGE` line for it, and the "OK no frozen/protected change" line.
- refused: same but decision.kind "refuse" → FROZEN-CHANGE for that path, no ALLOWED-REPLACEMENT.
- no request at all → FROZEN-CHANGE.
- request for a different `where` → FROZEN-CHANGE.
- allowed but recorded sha256 differs → FROZEN-CHANGE.
- allowed but the change is in a non-lock commit (other subject) → FROZEN-CHANGE.
- allowed replacement in the lock commit, then a later commit modifies the library file again → ALLOWED-REPLACEMENT for the lock commit and FROZEN-CHANGE for the later one.

Relevant Files:
- server/scripts/m51-branch-checks.sh (header 2-24, is_frozen 46, lock_info, classification ~192-223)
- server/scripts/m51-branch-checks.test.ts
- server/src/jobs/jobs.ts, server/src/jobs/jobStore.ts:107-121 (LibraryStepRequest) (read only)

Files Allowed To Change:
- server/scripts/m51-branch-checks.sh
- server/scripts/m51-branch-checks.test.ts

Constraints:
- Follow existing patterns in the script (read-only git commands on project repos; no server or model calls). Do not change unrelated behaviour (FROZEN-LOCK, TEST-ADD, check re-runs). No new dependencies. Do not weaken, skip or remove any test.
- NEVER run the full `bun test` suite; never run tests in the background; never git stash; do not commit.

Tests (focused; run in the foreground from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test scripts/m51-branch-checks.test.ts

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
