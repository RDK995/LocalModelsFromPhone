TASK  M51zh-T2 — run the branch-check script read-only on run 7's saved records and save its output as evidence

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run one read-only command and save its output; the expected lines are stated exactly; no code change".

Goal:
Run the (already updated, M51zh-T1) branch-check script on run 7's saved results and fixture projects, save the full output and exit status under .harness/evidence/M51zh/, and report whether the expected lines for job 05 appear. Change no code.

Steps:
1. mkdir -p /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zh
2. From /Users/ryankenny/Projects/CodingHarnessv2 run exactly (foreground, Bash timeout 600000):
   bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run7/results.json > .harness/evidence/M51zh/run7-branch-checks.log 2>&1; echo $? > .harness/evidence/M51zh/run7-branch-checks.exit
   (KEN_CODE_PROJECTS is left unset, so the script reads the fixture projects at ~/Projects/ken-code. The script only reads those repos and re-runs checks in a scratch clone under $TMPDIR; it calls no server and no model.)
3. Read the saved log and report verbatim the whole `### 05-py-greet-shout` block (through its CHECK lines), plus the final summary lines and the `PROJECT TREES IDENTICAL` / `PROJECT TREES DIFFER` line.

Relevant Requirements:
FR67, FR69 (.harness/requirements.md l.606-644); milestone M51zh in .harness/milestones.md.

Acceptance Criteria:
- M51zh-AC3: Run read-only on run 7's saved job records and fixture projects (no server call, no model call, no change to the fixture projects), the script reports job 05's commit 6b3fd18 change to tests/test_greet.py as an allowed test addition, prints the OK no-frozen/protected-change line for 05, and re-runs 05's checks with every exit status 0; the output is saved under `.harness/evidence/M51zh/`.

Expected in the log (PASS only if all hold):
- `TEST-ADD 05-py-greet-shout 6b3fd18 tests/test_greet.py (protected-test, status M, new tests only)`
- no line starting `FROZEN-CHANGE 05-py-greet-shout`
- `OK no frozen/protected change 05-py-greet-shout`
- `CHECK 05-py-greet-shout final_unit exit 0: uv run pytest` and `CHECK 05-py-greet-shout final_scenarios exit 0: uv run behave`, and no `CHECK-FAIL 05-py-greet-shout` line
- `PROJECT TREES IDENTICAL before and after`
- exit file contains 0

Relevant Files:
- server/scripts/m51-branch-checks.sh (read only)
- .harness/evidence/M51/run7/results.json, .harness/evidence/M51/run7/records/ (read only)

Files Allowed To Change:
- .harness/evidence/M51zh/run7-branch-checks.log (new)
- .harness/evidence/M51zh/run7-branch-checks.exit (new)

Constraints:
- Do not edit the script, its tests, or anything else. If an expected line is missing or a check fails, do NOT try to fix it: return FAIL with the verbatim lines and the indented output under any CHECK-FAIL line.
- Do not touch ~/Projects/ken-code or ~/.phone-models except through the one command above. No git stash, no commit.
- Run in the foreground only.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2 && bash server/scripts/m51-branch-checks.sh .harness/evidence/M51/run7/results.json > .harness/evidence/M51zh/run7-branch-checks.log 2>&1; echo $? > .harness/evidence/M51zh/run7-branch-checks.exit

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
