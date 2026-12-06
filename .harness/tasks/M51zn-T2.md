TASK M51zn-T2 — try 1 evidence: branch-check run from the job branch, and model-call completeness of the saved job record (read-only)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "read-only evidence collection with an existing script; settled by exit status and a counted check".

Goal:
Try 1 of M51zn ended: job bb70efff-cdb6-4f32-9eaf-804dd90de814 (02-ts-greet-title) reached ready_for_sign_off at 2026-10-19T06:27:10Z on branch ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814 (driver summary: 14 model calls; .harness/evidence/M51zn/try1/results.md). Produce two read-only evidence files:

1. Branch checks. From the repository root run, under bash:
   `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zn/try1/results.json > .harness/evidence/M51zn/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zn/branch-checks.exit`
   (The script reads the job record at .harness/evidence/M51zn/try1/records/02-ts-greet-title.json, scans the job branch's commits for frozen/protected changes, and re-runs the record's last final_unit and final_scenarios checks in a scratch clone checked out at the job branch — that is the "run from its branch" requirement.) Run it exactly once. Do not edit the script, results.json or the record.

2. Model-call completeness. Write a short read-only python3 check (inline `python3 - <<'EOF'` is fine; do not add a file to the repo) over .harness/evidence/M51zn/try1/records/02-ts-greet-title.json that finds the record's list of model calls (inspect the JSON to find the field; it holds per-call request and reply/response data), and for EVERY call prints one line: index, call purpose/kind if present, model, request present and non-empty (YES/NO, with the request's character length), reply present and non-empty (YES/NO, with length). End with a summary line `TOTAL <n> calls; request+reply complete: <k>/<n>`. Save the output to .harness/evidence/M51zn/try1/record-calls.log. Report whether n equals the driver's 14.

Relevant Requirements:
M51zn-AC2 (saved job record holds the full request and the reply of every model call), M51zn-AC4 (branch-check re-runs from the branch, every check exit 0, no frozen/protected change other than an FR84-allowed replacement; output saved under .harness/evidence/M51zn/). Text: .harness/milestones.md section "## M51zn".

Acceptance Criteria:
- .harness/evidence/M51zn/branch-checks.log and branch-checks.exit exist from one run of the command above.
- .harness/evidence/M51zn/try1/record-calls.log exists with one line per model call and the TOTAL line.
- Your return quotes verbatim: the exit status; every line of branch-checks.log beginning with CHECK, CHECK-FAIL, NO FINAL CHECKS, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, TEST-ADD or OK; and the TOTAL line.

Relevant Files:
- server/scripts/m51-branch-checks.sh (read header for output format)
- .harness/evidence/M51zn/try1/results.json
- .harness/evidence/M51zn/try1/records/02-ts-greet-title.json

Files Allowed To Change:
- .harness/evidence/M51zn/branch-checks.log
- .harness/evidence/M51zn/branch-checks.exit
- .harness/evidence/M51zn/try1/record-calls.log

Constraints:
- Read-only toward the server, jobs and git: do NOT call any server API that changes anything, do NOT restart anything, do NOT check out, commit, merge or delete any branch in the repository or the project. No git stash.
- Do not run the full test suite. Run nothing beyond the two steps above.
- Report a failing check honestly; do not retry or "fix" anything.

Tests:
`cat .harness/evidence/M51zn/branch-checks.exit` (expect 0) and `grep -c '^CHECK-FAIL\|FROZEN-CHANGE' .harness/evidence/M51zn/branch-checks.log` (expect 0), and `tail -1 .harness/evidence/M51zn/try1/record-calls.log`.

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
