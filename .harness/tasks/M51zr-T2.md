TASK M51zr-T2 — try 1 evidence: run the branch-check script once on try 1's saved results (read-only), and check every model call in the saved record has its full request and reply

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "read-only run of an existing, reviewed script plus a counting check; settled by exit status and grep counts (same as M51zn-T2/T3)".

Goal:
Try 1 of M51zr ended with job 26136ab9-29f0-4936-9f40-8d03e2b65f81 (06-py-greet-default, project m51-py) at ready_for_sign_off on branch ken-code/26136ab9-29f0-4936-9f40-8d03e2b65f81 (.harness/evidence/M51zr/try1/results.json). Produce the AC4 branch-check evidence and the AC2 model-call completeness evidence.

Steps (from the repository root /Users/ryankenny/Projects/CodingHarnessv2, under bash):
1. Find the m51-py project directory (from server/scripts/m51-branch-checks.sh, read only, or the "project working tree status" header in .harness/evidence/M51zn/branch-checks-rerun.log). Run `git -C <m51-py dir> rev-parse ken-code/26136ab9-29f0-4936-9f40-8d03e2b65f81` and write `BEFORE <sha>` to .harness/evidence/M51zr/branch-tip.log.
2. `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zr/try1/results.json > .harness/evidence/M51zr/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zr/branch-checks.exit` — exactly once.
3. Run the same rev-parse again and append `AFTER <sha>` to .harness/evidence/M51zr/branch-tip.log.
4. Model-call completeness: write a short python3 check (inline, `python3 - <<'EOF'`) over .harness/evidence/M51zr/try1/records/06-py-greet-default.json that finds the record's list of model calls (look at the structure; .harness/evidence/M51zn/try1/record-calls.log shows the output format used for job 02), and for every call prints one line `<n> kind=<step or -> model=<model> request=YES|NO (<chars> chars) reply=YES|NO (<chars> chars)` where YES means a non-empty request body / non-empty reply, then a final line `TOTAL <N> calls; request+reply complete: <k>/<N>`. Save the output to .harness/evidence/M51zr/try1/record-calls.log. Also print the count the driver reported (results.json jobs[0].model_calls) for comparison.

Relevant Requirements:
M51zr-AC2 (saved job record holds the full request and reply of every model call) and M51zr-AC4 (branch-check script re-runs checks from the job branch with every check exiting 0; no commit changes a frozen or protected file other than an FR84-allowed replacement; output saved under .harness/evidence/M51zr/) — text in .harness/milestones.md section "## M51zr".

Acceptance Criteria:
- .harness/evidence/M51zr/branch-checks.log and branch-checks.exit exist from one run of step 2.
- .harness/evidence/M51zr/branch-tip.log holds a BEFORE and an AFTER line.
- .harness/evidence/M51zr/try1/record-calls.log ends with a TOTAL line.
- Your return quotes verbatim: the exit status; every line of branch-checks.log beginning with INSTALL, CHECK, CHECK-FAIL, NO FINAL CHECKS, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, TEST-ADD, TEST-CHANGE, OK, or PROJECT TREES; both lines of branch-tip.log; and the TOTAL line of record-calls.log plus the driver's model_calls count.

Relevant Files:
- server/scripts/m51-branch-checks.sh (read only; header describes output)
- .harness/evidence/M51zr/try1/results.json, .harness/evidence/M51zr/try1/records/06-py-greet-default.json (read only)
- .harness/evidence/M51zn/branch-checks-rerun.log, .harness/evidence/M51zn/try1/record-calls.log (format reference)

Files Allowed To Change:
- .harness/evidence/M51zr/branch-checks.log
- .harness/evidence/M51zr/branch-checks.exit
- .harness/evidence/M51zr/branch-tip.log
- .harness/evidence/M51zr/try1/record-calls.log

Constraints:
- Read-only toward the server, jobs and git: do NOT call any server API, do NOT restart anything, do NOT check out, commit, merge, reset or delete any branch in this repository or the project repository. No git stash. Do not edit the script, results.json or the record.
- Do not run any test suite. Run nothing beyond the steps above.
- Report a failing check honestly; do not retry or "fix" anything.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zr && test "$(cat branch-checks.exit)" = 0 && test "$(grep -c "^CHECK-FAIL\|^FROZEN-CHANGE" branch-checks.log)" = 0 && grep "^CHECK 06-py-greet-default final_.* exit 0" branch-checks.log && grep "^OK no frozen" branch-checks.log && test "$(grep -c ^BEFORE branch-tip.log)" = 1 && test "$(awk "{print \$2}" branch-tip.log | sort -u | wc -l | tr -d " ")" = 1 && tail -1 try1/record-calls.log'

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
