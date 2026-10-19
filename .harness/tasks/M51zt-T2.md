TASK  M51zt-T2  (Routing: tier=Cheap, model=haiku, reason_code=BOUNDED_LOW_RISK, detail="run the already-verified script once read-only on saved results and save its output")

Goal:
Run the updated server/scripts/m51-branch-checks.sh read-only against M51zr try 1's saved results and save its full output under .harness/evidence/M51zt/, for information only.

Relevant Requirements:
.harness/requirements.md lines 1136-1155 (AC60).

Acceptance Criteria:
- M51zt-AC5: Run read-only on the Mac against .harness/evidence/M51zr/try1/results.json (no server restart, no job run), the updated script's output is saved under .harness/evidence/M51zt/ and recorded for information only; it is not counted as a pass for AC58 or M51zr-AC4 (try 1 stays a recorded failure, not re-scored).

Relevant Files:
- server/scripts/m51-branch-checks.sh (already updated by M51zt-T1; do NOT edit it)
- .harness/evidence/M51zr/try1/results.json and .harness/evidence/M51zr/try1/records/ (read only; do NOT edit)

Steps (run each in the foreground; the script may take a few minutes because it re-runs job 06's final checks in a scratch clone under $TMPDIR):
1. mkdir -p /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zt
2. cd /Users/ryankenny/Projects/CodingHarnessv2 && bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zr/try1/results.json > .harness/evidence/M51zt/try1-rescan.txt 2>&1; echo "exit $?" > .harness/evidence/M51zt/try1-rescan.exit
3. Report from the saved file, verbatim: every line starting with TEST-WHITESPACE, TEST-ADD, FROZEN-CHANGE, FROZEN-LOCK, ALLOWED-REPLACEMENT, OK no frozen, CHECK, CHECK-FAIL, INSTALL, and PROJECT TREES; plus the exit status.

Files Allowed To Change:
- .harness/evidence/M51zt/try1-rescan.txt (new)
- .harness/evidence/M51zt/try1-rescan.exit (new)

Constraints:
- Do not restart the server, do not call the server API, do not start any job, do not touch ~/Projects/ken-code repos other than through the script itself (it only does git reads there and clones into $TMPDIR).
- Do not edit any other file. Never use git stash, git reset, or commit.
- This output is information only; do not describe it as a pass of anything.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zr/try1/results.json > .harness/evidence/M51zt/try1-rescan.txt 2>&1; echo "exit $?" | tee .harness/evidence/M51zt/try1-rescan.exit

Return:
- Summary
- Files changed
- Tests run (command, exit status, the verbatim lines listed in step 3)
- Test result (PASS = the script ran to completion and output was saved / FAIL / BLOCKED)
- Unresolved issues
