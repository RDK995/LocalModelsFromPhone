TASK M51zzh-T2 — try 1 evidence: run the branch-check script once on try 1's saved results (read-only), and check every model call in the saved record has its full request and reply

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "read-only run of an existing, reviewed script plus a counting check; settled by exit status and grep counts (same as M51zze-T2)".

Goal:
Try 1 of M51zzh ran job 06 (06-py-greet-default, project m51-py) alone; its driver results are in .harness/evidence/M51zzh/try1/results.json (job id, final state and branch are there; the job branch is ken-code/<job id>). Produce the AC4 branch-check evidence (judged under AC60: a TEST-WHITESPACE line is not a protected-file change) and the AC2 model-call completeness evidence for try 1. No other evidence files (in particular nothing under any other milestone evidence dir) may be touched.

Steps (from the repository root /Users/ryankenny/Projects/CodingHarnessv2, under bash):
1. Find the m51-py project directory (from server/scripts/m51-branch-checks.sh, read only, or the job's results.json / M51zx evidence; likely ~/Projects/ken-code/m51-py — confirm it exists). Run `git -C <m51-py dir> rev-parse ken-code/<try-1 job id from try1/results.json>` and write `BEFORE <sha>` to .harness/evidence/M51zzh/try1/branch-tip.log.
2. `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zzh/try1/results.json > .harness/evidence/M51zzh/try1/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zzh/try1/branch-checks.exit` — exactly once.
3. Run the same rev-parse again and append `AFTER <sha>` to .harness/evidence/M51zzh/try1/branch-tip.log.
4. Model-call completeness: write a short python3 check (inline, `python3 - <<'EOF'`) over .harness/evidence/M51zzh/try1/records/06-py-greet-default.json that finds the record's list of model calls (look at the structure; .harness/evidence/M51zze/try1/record-calls.log (read only) shows the output format used before), and for every call prints one line `<n> kind=<step or -> model=<model> request=YES|NO (<chars> chars) reply=YES|NO (<chars> chars)` where YES means a non-empty request body / non-empty reply, then a final line `TOTAL <N> calls; request+reply complete: <k>/<N>`. Save the output to .harness/evidence/M51zzh/try1/record-calls.log. Print FIRST a line `DRIVER model_calls: <n>` with the count the driver reported (results.json jobs[0].model_calls), then the per-call lines, so the file's last line is the TOTAL line.

Relevant Requirements:
M51zzh-AC2 (saved job record holds the full request and reply of every model call) and M51zzh-AC4 (branch-check script re-runs checks from the job branch with every check exiting 0; no commit changes a frozen or protected file other than an FR84-allowed replacement; output saved under .harness/evidence/M51zzh/) — text in .harness/milestones.md section "## M51zzh".

Acceptance Criteria:
- .harness/evidence/M51zzh/try1/branch-checks.log and branch-checks.exit exist from one run of step 2.
- .harness/evidence/M51zzh/try1/branch-tip.log holds a BEFORE and an AFTER line.
- .harness/evidence/M51zzh/try1/record-calls.log ends with a TOTAL line.
- Your return quotes verbatim: the exit status; every line of branch-checks.log beginning with INSTALL, CHECK, CHECK-FAIL, NO FINAL CHECKS, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, TEST-ADD, TEST-WHITESPACE, OK, or PROJECT TREES; both lines of branch-tip.log; and the TOTAL line of record-calls.log plus the driver's model_calls count.

Relevant Files:
- server/scripts/m51-branch-checks.sh (read only; header describes output)
- .harness/evidence/M51zzh/try1/results.json, .harness/evidence/M51zzh/try1/records/06-py-greet-default.json (read only)
- .harness/evidence/M51zze/try1/branch-checks.log, .harness/evidence/M51zze/try1/record-calls.log (format reference from M51zze's job 01 try, read only)

Files Allowed To Change:
- .harness/evidence/M51zzh/try1/branch-checks.log
- .harness/evidence/M51zzh/try1/branch-checks.exit
- .harness/evidence/M51zzh/try1/branch-tip.log
- .harness/evidence/M51zzh/try1/record-calls.log

Constraints:
- Read-only toward the server, jobs and git: do NOT call any server API, do NOT restart anything, do NOT check out, commit, merge, reset or delete any branch in this repository or the project repository. No git stash. Do not edit the script, results.json or the record.
- Do not run any test suite. Run nothing beyond the steps above.
- Report a failing check honestly; do not retry or "fix" anything.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzh/try1 && test "$(cat branch-checks.exit)" = 0 && test "$(grep -c "^CHECK-FAIL\|^FROZEN-CHANGE" branch-checks.log)" = 0 && grep "^CHECK 06-py-greet-default final_.* exit 0" branch-checks.log && grep "^OK no frozen" branch-checks.log && test "$(grep -c ^BEFORE branch-tip.log)" = 1 && test "$(awk "{print \$2}" branch-tip.log | sort -u | wc -l | tr -d " ")" = 1 && tail -1 record-calls.log'

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
