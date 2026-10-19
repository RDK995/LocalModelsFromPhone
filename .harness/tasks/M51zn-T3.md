TASK M51zn-T3 — try 1 re-check: run the fixed branch-check script once on try 1's saved results, from the job branch (read-only)

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK, detail "read-only re-run of an existing, reviewed script; settled by exit status and grep counts".

Goal:
Try 1 of M51zn ended with job bb70efff-cdb6-4f32-9eaf-804dd90de814 (02-ts-greet-title, project m51-ts) at ready_for_sign_off on branch ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814. The first branch-check run (.harness/evidence/M51zn/branch-checks.log, task T2) failed final_scenarios only because the script's scratch clone had no installed packages. Milestone M51zp (DONE, commit 871a061) fixed the script: it now runs `bun install --frozen-lockfile` in the scratch clone of a TypeScript job before re-running its final checks. Re-run the fixed script ONCE on try 1's saved results and save its output under .harness/evidence/M51zn/. Do not overwrite T2's files.

Steps (from the repository root /Users/ryankenny/Projects/CodingHarnessv2, under bash):
1. Record the job branch tip in the project repository before the run. Find the m51-ts project directory from the "project working tree status" header the script prints, or from .harness/evidence/M51zp/branch-checks.log / server/scripts/m51-branch-checks.sh (read only). Run `git -C <m51-ts dir> rev-parse ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814` and write `BEFORE <sha>` to .harness/evidence/M51zn/branch-tip-rerun.log.
2. `bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zn/try1/results.json > .harness/evidence/M51zn/branch-checks-rerun.log 2>&1; echo $? > .harness/evidence/M51zn/branch-checks-rerun.exit`
   Run it exactly once.
3. Run the same rev-parse again and append `AFTER <sha>` to .harness/evidence/M51zn/branch-tip-rerun.log.

Relevant Requirements:
M51zn-AC4 (text in .harness/milestones.md section "## M51zn"): passing try — job 02 reaches ready for sign-off; the branch-check script re-runs its checks from its branch with every check exiting 0; no commit changes a frozen or protected file other than an FR84-allowed replacement; branch-check output saved under .harness/evidence/M51zn/.

Acceptance Criteria:
- .harness/evidence/M51zn/branch-checks-rerun.log and branch-checks-rerun.exit exist from one run of the command in step 2.
- .harness/evidence/M51zn/branch-tip-rerun.log holds a BEFORE and an AFTER line.
- Your return quotes verbatim: the exit status; every line of branch-checks-rerun.log beginning with INSTALL, CHECK, CHECK-FAIL, NO FINAL CHECKS, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, TEST-ADD, OK, or PROJECT TREES; and both lines of branch-tip-rerun.log.

Relevant Files:
- server/scripts/m51-branch-checks.sh (read only, header describes output)
- .harness/evidence/M51zn/try1/results.json (read only)
- .harness/evidence/M51zn/try1/records/02-ts-greet-title.json (read only)
- .harness/evidence/M51zp/branch-checks.log (an earlier identical run, for format reference)

Files Allowed To Change:
- .harness/evidence/M51zn/branch-checks-rerun.log
- .harness/evidence/M51zn/branch-checks-rerun.exit
- .harness/evidence/M51zn/branch-tip-rerun.log

Constraints:
- Read-only toward the server, jobs and git: do NOT call any server API, do NOT restart anything, do NOT check out, commit, merge, reset or delete any branch in this repository or the project repository. No git stash. Do not edit the script, results.json or the record.
- Do not run any test suite. Run nothing beyond the three steps above.
- Report a failing check honestly; do not retry or "fix" anything.

Tests:
`cat .harness/evidence/M51zn/branch-checks-rerun.exit` (expect 0); `grep -c '^CHECK-FAIL\|^FROZEN-CHANGE' .harness/evidence/M51zn/branch-checks-rerun.log` (expect 0); `grep -c '^CHECK 02-ts-greet-title final_.* exit 0' .harness/evidence/M51zn/branch-checks-rerun.log` (expect 2); `cat .harness/evidence/M51zn/branch-tip-rerun.log` (BEFORE and AFTER sha identical).

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
