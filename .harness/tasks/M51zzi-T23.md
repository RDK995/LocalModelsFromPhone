TASK M51zzi-T23 — try 6 evidence: run the branch-check script once on try 6's saved six-job results (read-only), and check every model call in every saved record has its full request and reply

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "read-only run of an existing, reviewed script plus a counting check; settled by exit status and grep counts (same as M51zzf-T2, M51zzh-T2)".

Goal:
Try 6 of M51zzi ran the six prepared jobs together; the driver has exited and its results are in .harness/evidence/M51zzi/try6/results.json (per job: spec, job id, final state, branch ken-code/<job id>, model_calls). Produce the branch-check evidence (M51zzi-AC4/AC5, judged under AC60: a TEST-WHITESPACE line is not a protected-file change) and the model-call completeness evidence (M51zzi-AC2) for try 6. Nothing under any other milestone's evidence dir may be touched.

Steps (from the repository root /Users/ryankenny/Projects/CodingHarnessv2, under bash):
1. For every job in try6/results.json that has a branch in its project (m51-ts or m51-py; find the project dirs from server/scripts/m51-branch-checks.sh, read only — likely ~/Projects/ken-code/m51-ts and ~/Projects/ken-code/m51-py), run `git -C <project dir> rev-parse ken-code/<job id>` and write `BEFORE <spec> <sha>` (or `BEFORE <spec> NO-BRANCH`) lines to .harness/evidence/M51zzi/try6/branch-tip.log.
2. `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zzi/try6/results.json > .harness/evidence/M51zzi/try6/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zzi/try6/branch-checks.exit` — exactly once.
3. Repeat step 1's rev-parses, appending `AFTER <spec> <sha|NO-BRANCH>` lines to branch-tip.log.
4. Model-call completeness: an inline `python3 - <<'EOF'` check over every file in .harness/evidence/M51zzi/try6/records/*.json, in the format of .harness/evidence/M51zzi/try5/record-calls.log (read only; look at it first). For each record: a header line `RECORD <spec> DRIVER model_calls: <n from results.json>`, then one line per call `<n> kind=<step or -> model=<model> request=YES|NO (<chars> chars; count real characters of the JSON-serialised request, not its key count) reply=YES|NO (<chars> chars)`, then `SUBTOTAL <spec> <N> calls; request+reply complete: <k>/<N>`. Final line: `TOTAL <N> calls across <R> records; request+reply complete: <k>/<N>`. Save to .harness/evidence/M51zzi/try6/record-calls.log.

Relevant Requirements:
M51zzi-AC2 (records hold the full request and reply of every model call), M51zzi-AC4 (5 possible jobs ready for sign-off with branch checks all exit 0, impossible job stuck), M51zzi-AC5 (no frozen/protected change other than FR84-allowed replacement; output saved under .harness/evidence/M51zzi/) — text in .harness/milestones.md section "## M51zzi".

Acceptance Criteria:
- try6/branch-checks.log and branch-checks.exit exist from one run of step 2.
- try6/branch-tip.log holds one BEFORE and one AFTER line per job.
- try6/record-calls.log ends with a TOTAL line.
- Your return quotes verbatim: the exit status; every line of branch-checks.log beginning with INSTALL, CHECK, CHECK-FAIL, NO FINAL CHECKS, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, TEST-ADD, TEST-WHITESPACE, OK, SKIP, or PROJECT TREES; all lines of branch-tip.log; every SUBTOTAL line and the TOTAL line of record-calls.log.

Relevant Files:
- server/scripts/m51-branch-checks.sh (read only; header describes output)
- .harness/evidence/M51zzi/try6/results.json, .harness/evidence/M51zzi/try6/records/*.json (read only)
- .harness/evidence/M51zzi/try5/branch-checks.log, .harness/evidence/M51zzi/try5/record-calls.log (format reference from try 5, read only)

Files Allowed To Change:
- .harness/evidence/M51zzi/try6/branch-checks.log
- .harness/evidence/M51zzi/try6/branch-checks.exit
- .harness/evidence/M51zzi/try6/branch-tip.log
- .harness/evidence/M51zzi/try6/record-calls.log

Constraints:
- Read-only toward the server, jobs and git: do NOT call any server API, do NOT restart anything, do NOT check out, commit, merge, reset or delete any branch in this repository or a project repository. No git stash. Do not edit the script, results.json or any record.
- Do not run any test suite. Run nothing beyond the steps above.
- Report a failing check honestly; do not retry or "fix" anything.

Tests:
bash -c 'cd /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzi/try6 && test -s branch-checks.exit && test -s branch-checks.log && test "$(grep -c ^BEFORE branch-tip.log)" = "$(grep -c ^AFTER branch-tip.log)" && tail -1 record-calls.log | grep ^TOTAL && cat branch-checks.exit'

Return: the worker Return contract (Summary, Files Changed, Tests Run, Validation Artifact, Result, Current Commit, Handoff Artifact, Completed Work, Remaining Work, Unresolved Issues), plus the verbatim quotes listed above. Result PASS means the steps ran and the files exist; a non-zero branch-checks exit is reported, not hidden.
