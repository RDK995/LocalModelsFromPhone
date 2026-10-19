TASK — M51zp T2

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run one read-only command and save its output and exit status; no code change".

Goal:
Re-run the fixed branch-check script read-only on the Mac against M51zn try 1's saved results and save the output as evidence.

Relevant Requirements:
- M51zp (.harness/milestones.md "## M51zp"); traces to AC56, AC52.

Acceptance Criteria:
- M51zp-AC3: Run read-only on the Mac against .harness/evidence/M51zn/try1/results.json (job 02, branch ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814), the fixed script prints both final checks with exit 0, output saved under .harness/evidence/M51zp/; no server restart and no job run.

Relevant Files:
- server/scripts/m51-branch-checks.sh (already fixed in T1; do not edit)
- .harness/evidence/M51zn/try1/results.json (input; do not edit)
- .harness/evidence/M51zn/branch-checks.log (the earlier failing run, for comparison only)

Files Allowed To Change:
- .harness/evidence/M51zp/branch-checks.log (new)
- .harness/evidence/M51zp/branch-checks.exit (new)

Constraints:
- Run exactly this one command from the repo root, in the foreground (it may take a minute or two):
  mkdir -p .harness/evidence/M51zp && bash server/scripts/m51-branch-checks.sh .harness/evidence/M51zn/try1/results.json > .harness/evidence/M51zp/branch-checks.log 2>&1; echo $? > .harness/evidence/M51zp/branch-checks.exit
- Do not edit any code. Do not touch the live server, restart anything, call any server API, start or change any job, or modify anything in /Users/ryankenny/Projects/ken-code (including job branch ken-code/bb70efff-cdb6-4f32-9eaf-804dd90de814 in m51-ts). The script itself only does git reads on the project and works in a scratch clone under $TMPDIR.
- Run nothing in the background. No `sleep`, and no command text containing the word "while".
- If the run shows a non-zero exit or a CHECK-FAIL line, do NOT try to fix anything: report Result FAIL with the relevant lines.
- No commits, no git stash.

Tests:
grep -E '^(CHECK|CHECK-FAIL|INSTALL|PROJECT TREES)' .harness/evidence/M51zp/branch-checks.log; cat .harness/evidence/M51zp/branch-checks.exit
Expected: `INSTALL 02-ts-greet-title exit 0: ...`, `CHECK 02-ts-greet-title final_unit exit 0: bun test`, `CHECK 02-ts-greet-title final_scenarios exit 0: bun run scenarios`, no CHECK-FAIL line, `PROJECT TREES IDENTICAL before and after`.

Return:
- Summary
- Files changed
- Tests run
- Test result (paste the grep output and the exit file contents verbatim)
- Unresolved issues
